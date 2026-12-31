import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  attendanceComplaints,
  attendanceRecords,
  employees,
  hrisWorkspaces,
  kasbonRequests,
  leaveRequests,
  users,
} from './schema.ts';
import type {
  AttendanceComplaint,
  AttendanceRecord,
  CompanySettings,
  Employee,
  HrisState,
  KasbonRequest,
  LeaveRequest,
  TaxReportRecord,
} from '../types/hris.ts';

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, updatedAt: new Date() },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function loadWorkspaceState(uid: string): Promise<HrisState | null> {
  try {
    const [workspace] = await db
      .select()
      .from(hrisWorkspaces)
      .where(eq(hrisWorkspaces.ownerUid, uid));

    if (!workspace) return null;

    const [empRows, attRows, kasbonRows, leaveRows, compRows] = await Promise.all([
      db.select().from(employees).where(eq(employees.workspaceId, workspace.id)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.workspaceId, workspace.id)),
      db.select().from(kasbonRequests).where(eq(kasbonRequests.workspaceId, workspace.id)),
      db.select().from(leaveRequests).where(eq(leaveRequests.workspaceId, workspace.id)),
      db
        .select()
        .from(attendanceComplaints)
        .where(eq(attendanceComplaints.workspaceId, workspace.id)),
    ]);

    return {
      settings: workspace.settings as CompanySettings,
      employees: empRows.map((r) => r.data as Employee),
      attendance: attRows.map((r) => r.data as AttendanceRecord),
      kasbon: kasbonRows.map((r) => r.data as KasbonRequest),
      cateringOffDates: Array.isArray(workspace.cateringOffDates)
        ? (workspace.cateringOffDates as string[])
        : [],
      financeApprovals: (workspace.financeApprovals ?? {}) as Record<string, boolean>,
      taxReports: (workspace.taxReports ?? {}) as Record<string, TaxReportRecord>,
      lockedPeriods: (workspace.lockedPeriods ?? {}) as Record<string, boolean>,
      customPeriods: Array.isArray(workspace.customPeriods)
        ? (workspace.customPeriods as string[])
        : [],
      leaveRequests: leaveRows.map((r) => r.data as LeaveRequest),
      attendanceComplaints: compRows.map((r) => r.data as AttendanceComplaint),
    };
  } catch (error) {
    console.error('Database loadWorkspaceState failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveWorkspaceState(
  uid: string,
  email: string,
  state: HrisState,
  displayName = '',
): Promise<void> {
  try {
    await getOrCreateUser(uid, email, displayName);

    await db.transaction(async (tx) => {
      const [workspace] = await tx
        .insert(hrisWorkspaces)
        .values({
          ownerUid: uid,
          companyName: state.settings.companyName || 'PT Arva Jaya Perkasa',
          settings: state.settings,
          cateringOffDates: state.cateringOffDates ?? [],
          financeApprovals: state.financeApprovals ?? {},
          taxReports: state.taxReports ?? {},
          lockedPeriods: state.lockedPeriods ?? {},
          customPeriods: state.customPeriods ?? [],
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: hrisWorkspaces.ownerUid,
          set: {
            companyName: state.settings.companyName || 'PT Arva Jaya Perkasa',
            settings: state.settings,
            cateringOffDates: state.cateringOffDates ?? [],
            financeApprovals: state.financeApprovals ?? {},
            taxReports: state.taxReports ?? {},
            lockedPeriods: state.lockedPeriods ?? {},
            customPeriods: state.customPeriods ?? [],
            updatedAt: new Date(),
          },
        })
        .returning();

      const wsId = workspace.id;

      // Replace workspace child rows cleanly inside the transaction so deletions stay in sync
      await tx.delete(employees).where(eq(employees.workspaceId, wsId));
      await tx.delete(attendanceRecords).where(eq(attendanceRecords.workspaceId, wsId));
      await tx.delete(kasbonRequests).where(eq(kasbonRequests.workspaceId, wsId));
      await tx.delete(leaveRequests).where(eq(leaveRequests.workspaceId, wsId));
      await tx.delete(attendanceComplaints).where(eq(attendanceComplaints.workspaceId, wsId));

      if (state.employees.length > 0) {
        await tx.insert(employees).values(
          state.employees.map((e) => ({
            workspaceId: wsId,
            employeeKey: e.id,
            nikKaryawan: e.nikKaryawan ?? '',
            name: e.name ?? '',
            department: e.department ?? '',
            position: e.position ?? '',
            dailyWage: Math.round(Number(e.dailyWage) || 0),
            active: e.active !== false,
            data: e,
            updatedAt: new Date(),
          })),
        );
      }

      if (state.attendance.length > 0) {
        const chunkSize = 250;
        for (let i = 0; i < state.attendance.length; i += chunkSize) {
          const chunk = state.attendance.slice(i, i + chunkSize);
          await tx.insert(attendanceRecords).values(
            chunk.map((a) => ({
              workspaceId: wsId,
              recordKey: a.id,
              employeeKey: a.employeeId,
              date: a.date,
              status: a.status,
              clockIn: a.clockIn ?? null,
              clockOut: a.clockOut ?? null,
              overtimeHours: Number(a.overtimeHours) || 0,
              overtimeStatus: a.overtimeStatus ?? null,
              mealApproved: Boolean(a.mealApproved),
              data: a,
              updatedAt: new Date(),
            })),
          );
        }
      }

      if (state.kasbon.length > 0) {
        await tx.insert(kasbonRequests).values(
          state.kasbon.map((k) => ({
            workspaceId: wsId,
            kasbonKey: k.id,
            employeeKey: k.employeeId,
            period: k.period,
            amount: Math.round(Number(k.amount) || 0),
            status: k.status,
            data: k,
            updatedAt: new Date(),
          })),
        );
      }

      const leaves = state.leaveRequests ?? [];
      if (leaves.length > 0) {
        await tx.insert(leaveRequests).values(
          leaves.map((l) => ({
            workspaceId: wsId,
            leaveKey: l.id,
            employeeKey: l.employeeId,
            type: l.type,
            startDate: l.startDate,
            endDate: l.endDate,
            status: l.status,
            data: l,
            updatedAt: new Date(),
          })),
        );
      }

      const complaints = state.attendanceComplaints ?? [];
      if (complaints.length > 0) {
        await tx.insert(attendanceComplaints).values(
          complaints.map((c) => ({
            workspaceId: wsId,
            complaintKey: c.id,
            employeeKey: c.employeeId,
            date: c.date,
            category: c.category,
            status: c.status,
            data: c,
            updatedAt: new Date(),
          })),
        );
      }
    });
  } catch (error) {
    console.error('Database saveWorkspaceState failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
