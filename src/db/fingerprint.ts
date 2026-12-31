import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  attendanceRecords,
  employees,
  fingerprintDevices,
  fingerprintLogs,
  hrisWorkspaces,
} from './schema.ts';
import {
  ApprovalStatus,
  AttendanceStatus,
  type AttendanceRecord,
  type CompanySettings,
  type Employee,
} from '../types/hris.ts';

const SN_REGEX = /^[A-Za-z0-9_-]{3,64}$/;
const PIN_REGEX = /^[A-Za-z0-9_-]{1,32}$/;
const PUNCH_TIME_REGEX = /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}):(\d{2})$/;

export interface ParsedAdmsPunch {
  pin: string;
  punchTime: string;
  punchDate: string;
  hhmm: string;
  statusCode: string;
  verifyMode: string;
}

export function normalizeSerialNumber(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!SN_REGEX.test(cleaned)) return null;
  return cleaned;
}

export function hashDeviceToken(token: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(token, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyDeviceToken(token: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(token, salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Parses ZKTeco / Solution X105 ADMS ATTLOG plain-text payloads.
 * Supports tab-separated or whitespace-separated lines:
 *   PIN<TAB>YYYY-MM-DD HH:mm:ss<TAB>Status<TAB>Verify<TAB>WorkCode...
 */
export function parseAdmsAttlogBody(rawText: string): ParsedAdmsPunch[] {
  const lines = rawText.split(/\r?\n/);
  const result: ParsedAdmsPunch[] = [];
  const maxLines = 2000;

  for (const rawLine of lines) {
    if (result.length >= maxLines) break;
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    let parts = line.split('\t').map((s) => s.trim());
    if (parts.length < 2) {
      // Fallback for space-separated firmware payloads: PIN YYYY-MM-DD HH:mm:ss Status Verify
      const spaceMatch = line.match(
        /^([A-Za-z0-9_-]{1,32})\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})(?:\s+(\S+))?(?:\s+(\S+))?/,
      );
      if (!spaceMatch) continue;
      parts = [
        spaceMatch[1],
        spaceMatch[2],
        spaceMatch[3] ?? '0',
        spaceMatch[4] ?? '0',
      ];
    }

    const pin = parts[0] ?? '';
    const punchTime = parts[1] ?? '';
    if (!PIN_REGEX.test(pin)) continue;

    const tm = punchTime.match(PUNCH_TIME_REGEX);
    if (!tm) continue;

    const punchDate = tm[1];
    const hhmm = tm[2];
    const statusCode = (parts[2] ?? '0').slice(0, 12);
    const verifyMode = (parts[3] ?? '0').slice(0, 12);

    result.push({
      pin,
      punchTime: `${punchDate} ${hhmm}:${tm[3]}`,
      punchDate,
      hhmm,
      statusCode,
      verifyMode,
    });
  }

  return result;
}

function getRequiredHours(dateStr: string, settings: CompanySettings): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const isFriday = dt.getDay() === 5;
  return isFriday ? settings.workHoursFriday || 9.5 : settings.workHoursRegular || 9;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function calcDurationHours(clockIn: string, clockOut: string): number {
  if (!clockIn || !clockOut) return 0;
  let diff = toMinutes(clockOut) - toMinutes(clockIn);
  if (diff < 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
}

function isAfterCutoff(clockIn: string, cutoff: string): boolean {
  if (!clockIn || !cutoff) return false;
  return toMinutes(clockIn) > toMinutes(cutoff);
}

async function getWorkspaceByOwnerUid(uid: string) {
  const [workspace] = await db
    .select()
    .from(hrisWorkspaces)
    .where(eq(hrisWorkspaces.ownerUid, uid));
  return workspace ?? null;
}

/**
 * Rebuilds attendance_records for specific (employeeKey, punchDate) pairs
 * strictly from stored fingerprint_logs for the given workspace.
 */
async function syncEmployeeDatesFromLogs(
  workspaceId: number,
  settings: CompanySettings,
  targets: Array<{ employeeKey: string; punchDate: string }>,
): Promise<number> {
  if (targets.length === 0) return 0;
  let syncedCount = 0;

  for (const target of targets) {
    const dayLogs = await db
      .select()
      .from(fingerprintLogs)
      .where(
        and(
          eq(fingerprintLogs.workspaceId, workspaceId),
          eq(fingerprintLogs.employeeKey, target.employeeKey),
          eq(fingerprintLogs.punchDate, target.punchDate),
        ),
      );

    if (dayLogs.length === 0) continue;

    const times = dayLogs
      .map((l) => l.punchTime.slice(11, 16))
      .filter((t) => /^\d{2}:\d{2}$/.test(t))
      .sort();

    if (times.length === 0) continue;

    const clockIn = times[0];
    const clockOut = times.length > 1 ? times[times.length - 1] : '';
    const workHours = calcDurationHours(clockIn, clockOut);
    const requiredHours = getRequiredHours(target.punchDate, settings);
    const toleranceHrs = (settings.shortHourToleranceMinutes ?? 10) / 60;

    let status: AttendanceStatus = AttendanceStatus.PRESENT;
    let overtimeHours = 0;

    if (clockOut) {
      if (workHours + toleranceHrs < requiredHours) {
        status = AttendanceStatus.UNDER_HOURS;
      } else {
        status = AttendanceStatus.PRESENT;
        const extraMins = Math.round((workHours - requiredHours) * 60);
        if (extraMins >= 30) {
          overtimeHours = Math.round((extraMins / 60) * 2) / 2;
        }
      }
    }

    const recordKey = `${target.employeeKey}::${target.punchDate}`;
    const [existing] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.workspaceId, workspaceId),
          eq(attendanceRecords.recordKey, recordKey),
        ),
      );

    const existingData = (existing?.data ?? null) as AttendanceRecord | null;
    const mealAuto = isAfterCutoff(clockIn, settings.mealCutoffTime || '12:00');

    const mergedRecord: AttendanceRecord = {
      id: recordKey,
      employeeId: target.employeeKey,
      date: target.punchDate,
      clockIn,
      clockOut,
      status,
      overtimeHours,
      overtimeStatus: existingData?.overtimeStatus ?? ApprovalStatus.PENDING,
      mealApproved: existingData?.mealApproved ?? mealAuto,
      note: existingData?.note || 'Tersinkron otomatis dari Cloud X105',
    };

    await db
      .insert(attendanceRecords)
      .values({
        workspaceId,
        recordKey,
        employeeKey: target.employeeKey,
        date: target.punchDate,
        status: mergedRecord.status,
        clockIn: mergedRecord.clockIn || null,
        clockOut: mergedRecord.clockOut || null,
        overtimeHours: mergedRecord.overtimeHours,
        overtimeStatus: mergedRecord.overtimeStatus ?? ApprovalStatus.PENDING,
        mealApproved: mergedRecord.mealApproved,
        data: mergedRecord,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [attendanceRecords.workspaceId, attendanceRecords.recordKey],
        set: {
          status: mergedRecord.status,
          clockIn: mergedRecord.clockIn || null,
          clockOut: mergedRecord.clockOut || null,
          overtimeHours: mergedRecord.overtimeHours,
          overtimeStatus: mergedRecord.overtimeStatus ?? ApprovalStatus.PENDING,
          mealApproved: mergedRecord.mealApproved,
          data: mergedRecord,
          updatedAt: new Date(),
        },
      });

    await db
      .update(fingerprintLogs)
      .set({ syncedToAttendance: true })
      .where(
        and(
          eq(fingerprintLogs.workspaceId, workspaceId),
          eq(fingerprintLogs.employeeKey, target.employeeKey),
          eq(fingerprintLogs.punchDate, target.punchDate),
        ),
      );

    syncedCount += 1;
  }

  return syncedCount;
}

export async function authorizeDevice(
  rawSn: unknown,
  providedToken: string | undefined,
): Promise<
  | { ok: true; device: typeof fingerprintDevices.$inferSelect }
  | { ok: false; status: number; message: string }
> {
  const sn = normalizeSerialNumber(rawSn);
  if (!sn) {
    return { ok: false, status: 400, message: 'INVALID_SN' };
  }

  const [device] = await db
    .select()
    .from(fingerprintDevices)
    .where(eq(fingerprintDevices.serialNumber, sn));

  if (!device || !device.active) {
    return { ok: false, status: 403, message: 'DEVICE_NOT_REGISTERED' };
  }

  if (device.tokenHash) {
    if (!providedToken || !verifyDeviceToken(providedToken, device.tokenHash)) {
      return { ok: false, status: 401, message: 'INVALID_DEVICE_TOKEN' };
    }
  }

  return { ok: true, device };
}

export async function recordAdmsHeartbeat(deviceId: number, ip: string): Promise<void> {
  await db
    .update(fingerprintDevices)
    .set({
      lastSeenAt: new Date(),
      lastIp: ip.slice(0, 64),
      updatedAt: new Date(),
    })
    .where(eq(fingerprintDevices.id, deviceId));
}

export async function ingestAdmsPunches(
  device: typeof fingerprintDevices.$inferSelect,
  ip: string,
  punches: ParsedAdmsPunch[],
): Promise<{ received: number; inserted: number; matched: number; syncedDays: number }> {
  if (punches.length === 0) {
    await recordAdmsHeartbeat(device.id, ip);
    return { received: 0, inserted: 0, matched: 0, syncedDays: 0 };
  }

  const [workspace] = await db
    .select()
    .from(hrisWorkspaces)
    .where(eq(hrisWorkspaces.id, device.workspaceId));

  if (!workspace) {
    return { received: punches.length, inserted: 0, matched: 0, syncedDays: 0 };
  }

  const empRows = await db
    .select()
    .from(employees)
    .where(eq(employees.workspaceId, workspace.id));

  const pinToEmployee = new Map<string, Employee>();
  empRows.forEach((row) => {
    const emp = row.data as Employee;
    if (emp.fingerprintPin) {
      pinToEmployee.set(emp.fingerprintPin.trim(), emp);
      // Also match numeric normalized form (e.g. "001" vs "1")
      const numeric = emp.fingerprintPin.trim().replace(/^0+/, '');
      if (numeric) pinToEmployee.set(numeric, emp);
    }
  });

  const affectedMap = new Map<string, { employeeKey: string; punchDate: string }>();
  let inserted = 0;
  let matched = 0;

  for (const p of punches) {
    const numericPin = p.pin.replace(/^0+/, '');
    const emp = pinToEmployee.get(p.pin) ?? (numericPin ? pinToEmployee.get(numericPin) : undefined);

    const insertedRows = await db
      .insert(fingerprintLogs)
      .values({
        workspaceId: workspace.id,
        deviceId: device.id,
        serialNumber: device.serialNumber,
        pin: p.pin,
        employeeKey: emp?.id ?? null,
        employeeName: emp?.name ?? null,
        punchTime: p.punchTime,
        punchDate: p.punchDate,
        verifyMode: p.verifyMode,
        statusCode: p.statusCode,
        syncedToAttendance: false,
      })
      .onConflictDoNothing({
        target: [fingerprintLogs.deviceId, fingerprintLogs.pin, fingerprintLogs.punchTime],
      })
      .returning({ id: fingerprintLogs.id });

    if (insertedRows.length > 0) inserted += 1;
    if (emp) {
      matched += 1;
      affectedMap.set(`${emp.id}::${p.punchDate}`, {
        employeeKey: emp.id,
        punchDate: p.punchDate,
      });
    }
  }

  const syncedDays = await syncEmployeeDatesFromLogs(
    workspace.id,
    workspace.settings as CompanySettings,
    Array.from(affectedMap.values()),
  );

  await db
    .update(fingerprintDevices)
    .set({
      lastSeenAt: new Date(),
      lastIp: ip.slice(0, 64),
      lastPushCount: punches.length,
      updatedAt: new Date(),
    })
    .where(eq(fingerprintDevices.id, device.id));

  return { received: punches.length, inserted, matched, syncedDays };
}

export async function getFingerprintStatusForAdmin(uid: string) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) {
    return { devices: [], logs: [], syncedRecords: [] as AttendanceRecord[] };
  }

  const [deviceRows, logRows, attRows] = await Promise.all([
    db
      .select({
        id: fingerprintDevices.id,
        serialNumber: fingerprintDevices.serialNumber,
        name: fingerprintDevices.name,
        location: fingerprintDevices.location,
        active: fingerprintDevices.active,
        hasToken: fingerprintDevices.tokenHash,
        lastSeenAt: fingerprintDevices.lastSeenAt,
        lastIp: fingerprintDevices.lastIp,
        lastPushCount: fingerprintDevices.lastPushCount,
        createdAt: fingerprintDevices.createdAt,
      })
      .from(fingerprintDevices)
      .where(eq(fingerprintDevices.workspaceId, workspace.id))
      .orderBy(desc(fingerprintDevices.id)),
    db
      .select()
      .from(fingerprintLogs)
      .where(eq(fingerprintLogs.workspaceId, workspace.id))
      .orderBy(desc(fingerprintLogs.punchTime))
      .limit(80),
    db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.workspaceId, workspace.id)),
  ]);

  const devices = deviceRows.map((d) => ({
    id: d.id,
    serialNumber: d.serialNumber,
    name: d.name,
    location: d.location,
    active: d.active,
    hasToken: Boolean(d.hasToken),
    lastSeenAt: d.lastSeenAt ? d.lastSeenAt.toISOString() : null,
    lastIp: d.lastIp ?? null,
    lastPushCount: d.lastPushCount,
  }));

  const logs = logRows.map((l) => ({
    id: l.id,
    serialNumber: l.serialNumber,
    pin: l.pin,
    employeeKey: l.employeeKey,
    employeeName: l.employeeName,
    punchTime: l.punchTime,
    punchDate: l.punchDate,
    verifyMode: l.verifyMode,
    statusCode: l.statusCode,
    syncedToAttendance: l.syncedToAttendance,
  }));

  return {
    devices,
    logs,
    syncedRecords: attRows.map((r) => r.data as AttendanceRecord),
  };
}

export async function registerFingerprintDevice(
  uid: string,
  input: { serialNumber: string; name: string; location?: string; token?: string },
) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) {
    throw new Error('Workspace belum tersedia. Simpan data perusahaan terlebih dahulu.');
  }

  const sn = normalizeSerialNumber(input.serialNumber);
  if (!sn) {
    throw new Error('Serial Number tidak valid (gunakan 3–64 huruf, angka, -, atau _).');
  }

  const cleanName = input.name.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama mesin wajib diisi.');
  }

  const [existing] = await db
    .select()
    .from(fingerprintDevices)
    .where(eq(fingerprintDevices.serialNumber, sn));

  if (existing && existing.workspaceId !== workspace.id) {
    throw new Error('Serial Number mesin ini sudah terdaftar di akun perusahaan lain.');
  }

  const cleanLocation = (input.location ?? '').trim().slice(0, 120);
  const tokenHash =
    input.token && input.token.trim().length > 0 ? hashDeviceToken(input.token.trim()) : null;

  if (existing) {
    const [updated] = await db
      .update(fingerprintDevices)
      .set({
        name: cleanName,
        location: cleanLocation,
        active: true,
        ...(tokenHash !== null ? { tokenHash } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(fingerprintDevices.id, existing.id), eq(fingerprintDevices.workspaceId, workspace.id)))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(fingerprintDevices)
    .values({
      workspaceId: workspace.id,
      serialNumber: sn,
      name: cleanName,
      location: cleanLocation,
      active: true,
      tokenHash,
    })
    .returning();

  return created;
}

export async function updateFingerprintDeviceActive(
  uid: string,
  deviceId: number,
  active: boolean,
) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) return null;

  const [updated] = await db
    .update(fingerprintDevices)
    .set({ active, updatedAt: new Date() })
    .where(and(eq(fingerprintDevices.id, deviceId), eq(fingerprintDevices.workspaceId, workspace.id)))
    .returning();

  return updated ?? null;
}

export async function deleteFingerprintDevice(uid: string, deviceId: number) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) return false;

  const deleted = await db
    .delete(fingerprintDevices)
    .where(and(eq(fingerprintDevices.id, deviceId), eq(fingerprintDevices.workspaceId, workspace.id)))
    .returning({ id: fingerprintDevices.id });

  return deleted.length > 0;
}

export async function resyncWorkspaceFingerprintLogs(uid: string) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) return { matched: 0, syncedDays: 0 };

  const [empRows, logRows] = await Promise.all([
    db.select().from(employees).where(eq(employees.workspaceId, workspace.id)),
    db.select().from(fingerprintLogs).where(eq(fingerprintLogs.workspaceId, workspace.id)),
  ]);

  const pinToEmployee = new Map<string, Employee>();
  empRows.forEach((row) => {
    const emp = row.data as Employee;
    if (emp.fingerprintPin) {
      pinToEmployee.set(emp.fingerprintPin.trim(), emp);
      const numeric = emp.fingerprintPin.trim().replace(/^0+/, '');
      if (numeric) pinToEmployee.set(numeric, emp);
    }
  });

  const affectedMap = new Map<string, { employeeKey: string; punchDate: string }>();
  let matched = 0;

  for (const log of logRows) {
    const numericPin = log.pin.replace(/^0+/, '');
    const emp = pinToEmployee.get(log.pin) ?? (numericPin ? pinToEmployee.get(numericPin) : undefined);
    if (!emp) continue;

    if (log.employeeKey !== emp.id || log.employeeName !== emp.name) {
      await db
        .update(fingerprintLogs)
        .set({ employeeKey: emp.id, employeeName: emp.name })
        .where(eq(fingerprintLogs.id, log.id));
    }

    matched += 1;
    affectedMap.set(`${emp.id}::${log.punchDate}`, {
      employeeKey: emp.id,
      punchDate: log.punchDate,
    });
  }

  const syncedDays = await syncEmployeeDatesFromLogs(
    workspace.id,
    workspace.settings as CompanySettings,
    Array.from(affectedMap.values()),
  );

  return { matched, syncedDays };
}

export async function simulateTestPunchForAdmin(
  uid: string,
  input: { serialNumber: string; pin: string; punchTime: string },
) {
  const workspace = await getWorkspaceByOwnerUid(uid);
  if (!workspace) {
    throw new Error('Workspace belum tersedia.');
  }

  const sn = normalizeSerialNumber(input.serialNumber);
  if (!sn) throw new Error('Pilih mesin fingerprint yang valid.');

  const [device] = await db
    .select()
    .from(fingerprintDevices)
    .where(and(eq(fingerprintDevices.serialNumber, sn), eq(fingerprintDevices.workspaceId, workspace.id)));

  if (!device) {
    throw new Error('Mesin tidak ditemukan di akun Anda.');
  }

  const parsed = parseAdmsAttlogBody(`${input.pin.trim()}\t${input.punchTime.trim()}\t0\t1`);
  if (parsed.length === 0) {
    throw new Error('Format PIN atau waktu scan tidak valid (gunakan YYYY-MM-DD HH:mm:ss).');
  }

  return ingestAdmsPunches(device, 'SIMULATOR', parsed);
}
