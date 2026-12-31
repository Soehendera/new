import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ApprovalStatus,
  AttendanceComplaint,
  AttendanceRecord,
  AttendanceStatus,
  AuthSession,
  CompanySettings,
  Employee,
  HrisState,
  KasbonRequest,
  LeaveRequest,
  TaxReportRecord,
  UserRole,
} from '../types/hris';
import { createSeedState, DEFAULT_POSITION_WAGE_RATES } from '../data/seed';
import { getDatesBetween, isDateInPeriod } from '../utils/format';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase';

const STORAGE_KEY = 'ajp_hris_payroll_pro_v3';
const SESSION_KEY = 'ajp_hris_session_v3';

function loadState(): HrisState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as HrisState;
    if (!parsed || !Array.isArray(parsed.employees) || !parsed.settings) {
      return createSeedState();
    }
    const migratedKey = 'ajp_hris_pph21_emp_default_v1';
    let shouldSwitchToPotongGaji = false;
    try {
      if (!localStorage.getItem(migratedKey)) {
        shouldSwitchToPotongGaji = true;
        localStorage.setItem(migratedKey, '1');
      }
    } catch {
      // Ignore storage errors
    }

    return {
      ...parsed,
      taxReports: parsed.taxReports ?? {},
      lockedPeriods: parsed.lockedPeriods ?? {},
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
      attendanceComplaints: Array.isArray(parsed.attendanceComplaints)
        ? parsed.attendanceComplaints
        : [],
      customPeriods: Array.isArray(parsed.customPeriods) ? parsed.customPeriods : [],
      settings: {
        ...parsed.settings,
        companyNpwp: parsed.settings.companyNpwp ?? '0123456789012000',
        pph21Scheme: shouldSwitchToPotongGaji
          ? 'POTONG_GAJI'
          : (parsed.settings.pph21Scheme ?? 'POTONG_GAJI'),
        payrollCutoffEndDay: parsed.settings.payrollCutoffEndDay ?? 0,
        positionWageRates:
          Array.isArray(parsed.settings.positionWageRates) &&
          parsed.settings.positionWageRates.length > 0
            ? parsed.settings.positionWageRates
            : DEFAULT_POSITION_WAGE_RATES,
        bpjsDeductionEnabled: parsed.settings.bpjsDeductionEnabled ?? false,
        bpjsJhtRate: parsed.settings.bpjsJhtRate ?? 2,
        bpjsJpRate: parsed.settings.bpjsJpRate ?? 1,
        bpjsKesRate: parsed.settings.bpjsKesRate ?? 1,
        bpjsSalaryCapKes: parsed.settings.bpjsSalaryCapKes ?? 12000000,
        bpjsSalaryCapJp: parsed.settings.bpjsSalaryCapJp ?? 10547400,
      },
      employees: parsed.employees.map((e, i) => ({
        ...e,
        nikKaryawan: e.nikKaryawan || `202401${String(i + 1).padStart(3, '0')}`,
        nikKtp: e.nikKtp || '-',
        ptkpStatus: e.ptkpStatus || 'TK/0',
        wlkpReported: e.wlkpReported ?? false,
        bpjsReported: e.bpjsReported ?? false,
        bpjsTkNumber: e.bpjsTkNumber ?? '',
        bpjsKesNumber: e.bpjsKesNumber ?? '',
      })),
    };
  } catch {
    return createSeedState();
  }
}

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) {
      return {
        role: UserRole.ADMIN,
        username: 'admin',
        displayName: 'Rina Kusuma',
      };
    }
    return JSON.parse(raw) as AuthSession | null;
  } catch {
    return {
      role: UserRole.ADMIN,
      username: 'admin',
      displayName: 'Rina Kusuma',
    };
  }
}

function normalizeLoadedState(parsed: HrisState): HrisState {
  return {
    ...parsed,
    taxReports: parsed.taxReports ?? {},
    lockedPeriods: parsed.lockedPeriods ?? {},
    leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
    attendanceComplaints: Array.isArray(parsed.attendanceComplaints)
      ? parsed.attendanceComplaints
      : [],
    customPeriods: Array.isArray(parsed.customPeriods) ? parsed.customPeriods : [],
    settings: {
      ...parsed.settings,
      companyNpwp: parsed.settings.companyNpwp ?? '0123456789012000',
      pph21Scheme: parsed.settings.pph21Scheme ?? 'POTONG_GAJI',
      payrollCutoffEndDay: parsed.settings.payrollCutoffEndDay ?? 0,
      positionWageRates:
        Array.isArray(parsed.settings.positionWageRates) &&
        parsed.settings.positionWageRates.length > 0
          ? parsed.settings.positionWageRates
          : DEFAULT_POSITION_WAGE_RATES,
      bpjsDeductionEnabled: parsed.settings.bpjsDeductionEnabled ?? false,
      bpjsJhtRate: parsed.settings.bpjsJhtRate ?? 2,
      bpjsJpRate: parsed.settings.bpjsJpRate ?? 1,
      bpjsKesRate: parsed.settings.bpjsKesRate ?? 1,
      bpjsSalaryCapKes: parsed.settings.bpjsSalaryCapKes ?? 12000000,
      bpjsSalaryCapJp: parsed.settings.bpjsSalaryCapJp ?? 10547400,
      appFont: parsed.settings.appFont ?? 'inter',
      appTheme: parsed.settings.appTheme ?? 'teal',
    },
    employees: (parsed.employees ?? []).map((e, i) => ({
      ...e,
      nikKaryawan: e.nikKaryawan || `202401${String(i + 1).padStart(3, '0')}`,
      nikKtp: e.nikKtp || '-',
      ptkpStatus: e.ptkpStatus || 'TK/0',
      wlkpReported: e.wlkpReported ?? false,
      bpjsReported: e.bpjsReported ?? false,
      bpjsTkNumber: e.bpjsTkNumber ?? '',
      bpjsKesNumber: e.bpjsKesNumber ?? '',
    })),
  };
}

export function useHrisStore() {
  const [state, setState] = useState<HrisState>(loadState);
  const [session, setSession] = useState<AuthSession | null>(loadSession);
  const [cloudUserUid, setCloudUserUid] = useState<string | null>(null);
  const cloudHydratedRef = useRef(false);
  const skipNextCloudSaveRef = useRef(false);
  const latestStateRef = useRef<HrisState>(state);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    latestStateRef.current = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.setItem(SESSION_KEY, JSON.stringify(null));
      }
    } catch {
      // Ignore storage errors
    }
  }, [session]);

  // Listen to Firebase Auth and hydrate workspace from Cloud SQL PostgreSQL
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setCloudUserUid(null);
        cloudHydratedRef.current = false;
        return;
      }

      setCloudUserUid(user.uid);
      try {
        const res = await authFetch('/api/hris/state');
        if (!res.ok) {
          console.error('Failed to load workspace from database:', res.status);
          return;
        }
        const json = (await res.json()) as { state: HrisState | null };
        if (json.state && Array.isArray(json.state.employees) && json.state.settings) {
          skipNextCloudSaveRef.current = true;
          setState(normalizeLoadedState(json.state));
        } else {
          // First-time sign-in: seed current workspace into PostgreSQL
          await authFetch('/api/hris/state', {
            method: 'PUT',
            body: JSON.stringify({ state: latestStateRef.current }),
          });
        }
        cloudHydratedRef.current = true;
      } catch (err) {
        console.error('Cloud SQL hydration error:', err);
      }
    });

    return () => unsubscribe();
  }, []);

  // Debounced auto-save to Cloud SQL PostgreSQL whenever state changes for an authenticated user
  useEffect(() => {
    if (!cloudUserUid || !cloudHydratedRef.current) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await authFetch('/api/hris/state', {
          method: 'PUT',
          body: JSON.stringify({ state }),
        });
        if (!res.ok) {
          console.error('Failed to persist workspace to database:', res.status);
        }
      } catch (err) {
        console.error('Cloud SQL auto-save error:', err);
      }
    }, 800);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state, cloudUserUid]);

  const login = useCallback(
    (username: string, password: string): { ok: boolean; error?: string } => {
      const cleanUser = username.trim().toLowerCase();
      if (!cleanUser || !password) {
        return { ok: false, error: 'NIK Karyawan / username dan password wajib diisi.' };
      }

      if (
        cleanUser === state.settings.adminUsername.toLowerCase() &&
        password === state.settings.adminPassword
      ) {
        setSession({
          role: UserRole.ADMIN,
          username: state.settings.adminUsername,
          displayName: state.settings.hrManagerName,
        });
        return { ok: true };
      }

      const emp = state.employees.find(
        (e) =>
          e.active &&
          (e.username.toLowerCase() === cleanUser ||
            e.id.toLowerCase() === cleanUser ||
            e.nikKaryawan.toLowerCase() === cleanUser) &&
          e.password === password,
      );
      if (emp) {
        setSession({
          role: UserRole.EMPLOYEE,
          employeeId: emp.id,
          username: emp.username,
          displayName: emp.name,
        });
        return { ok: true };
      }

      return { ok: false, error: 'NIK Karyawan / username atau password tidak sesuai.' };
    },
    [state.employees, state.settings],
  );

  const loginAsAdminQuick = useCallback(() => {
    setSession({
      role: UserRole.ADMIN,
      username: state.settings.adminUsername,
      displayName: state.settings.hrManagerName,
    });
  }, [state.settings]);

  const loginAsEmployeeQuick = useCallback(
    (employeeId: string) => {
      const emp = state.employees.find((e) => e.id === employeeId);
      if (!emp) return;
      setSession({
        role: UserRole.EMPLOYEE,
        employeeId: emp.id,
        username: emp.username,
        displayName: emp.name,
      });
    },
    [state.employees],
  );

  const loginWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const cred = await signInWithGoogle();
      setSession({
        role: UserRole.ADMIN,
        username: cred.user.email || 'admin',
        displayName: cred.user.displayName || cred.user.email || state.settings.hrManagerName,
      });
      return { ok: true };
    } catch (err: unknown) {
      console.error('Google Sign-In failed:', err);
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        return { ok: false, error: 'Jendela masuk Google ditutup sebelum selesai.' };
      }
      return { ok: false, error: 'Gagal masuk dengan Google. Silakan coba lagi.' };
    }
  }, [state.settings.hrManagerName]);

  const logout = useCallback(() => {
    setSession(null);
    if (auth.currentUser) {
      logOut().catch((err) => console.error('Sign out error:', err));
    }
  }, []);

  const addEmployee = useCallback((emp: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: [...prev.employees, emp],
    }));
  }, []);

  const updateEmployee = useCallback((updated: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === updated.id ? updated : e)),
    }));
  }, []);

  const resetEmployeePassword = useCallback((employeeId: string, newPassword: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, password: newPassword } : e,
      ),
    }));
  }, []);

  const upsertAttendance = useCallback((records: AttendanceRecord[]) => {
    setState((prev) => {
      const map = new Map<string, AttendanceRecord>();
      prev.attendance.forEach((a) => map.set(`${a.employeeId}::${a.date}`, a));
      records.forEach((a) => map.set(`${a.employeeId}::${a.date}`, a));
      return {
        ...prev,
        attendance: Array.from(map.values()),
      };
    });
  }, []);

  const toggleMealApproval = useCallback((recordId: string) => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) =>
        a.id === recordId ? { ...a, mealApproved: !a.mealApproved } : a,
      ),
    }));
  }, []);

  const approveAllMealsForPeriod = useCallback(
    (period: string, approved: boolean, cutoffEndDay?: number) => {
      setState((prev) => {
        const effectiveCutoff = cutoffEndDay ?? prev.settings.payrollCutoffEndDay;
        return {
          ...prev,
          attendance: prev.attendance.map((a) =>
            isDateInPeriod(a.date, period, effectiveCutoff) ? { ...a, mealApproved: approved } : a,
          ),
        };
      });
    },
    [],
  );

  const updateOvertimeStatus = useCallback((recordId: string, status: ApprovalStatus) => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) =>
        a.id === recordId ? { ...a, overtimeStatus: status } : a,
      ),
    }));
  }, []);

  const approveAllOvertimeForPeriod = useCallback(
    (period: string, status: ApprovalStatus, cutoffEndDay?: number, recordIds?: string[]) => {
      const idSet = recordIds ? new Set(recordIds) : null;
      setState((prev) => {
        const effectiveCutoff = cutoffEndDay ?? prev.settings.payrollCutoffEndDay;
        return {
          ...prev,
          attendance: prev.attendance.map((a) => {
            if (!isDateInPeriod(a.date, period, effectiveCutoff)) return a;
            if (idSet && !idSet.has(a.id)) return a;
            if ((a.overtimeStatus ?? ApprovalStatus.PENDING) !== ApprovalStatus.PENDING) return a;
            return { ...a, overtimeStatus: status };
          }),
        };
      });
    },
    [],
  );

  const toggleCateringOffDate = useCallback((dateStr: string) => {
    setState((prev) => {
      const exists = prev.cateringOffDates.includes(dateStr);
      return {
        ...prev,
        cateringOffDates: exists
          ? prev.cateringOffDates.filter((d) => d !== dateStr)
          : [...prev.cateringOffDates, dateStr].sort(),
      };
    });
  }, []);

  const addKasbon = useCallback((request: KasbonRequest) => {
    setState((prev) => ({
      ...prev,
      kasbon: [request, ...prev.kasbon],
    }));
  }, []);

  const updateKasbonStatus = useCallback((id: string, status: ApprovalStatus, note?: string) => {
    setState((prev) => ({
      ...prev,
      kasbon: prev.kasbon.map((k) =>
        k.id === id ? { ...k, status, note: note ?? k.note } : k,
      ),
    }));
  }, []);

  const toggleFinanceApproval = useCallback((period: string, employeeId: string) => {
    const key = `${period}::${employeeId}`;
    setState((prev) => ({
      ...prev,
      financeApprovals: {
        ...prev.financeApprovals,
        [key]: !prev.financeApprovals[key],
      },
    }));
  }, []);

  const approveAllFinanceForPeriod = useCallback((period: string, approved: boolean) => {
    setState((prev) => {
      const next = { ...prev.financeApprovals };
      prev.employees.forEach((emp) => {
        next[`${period}::${emp.id}`] = approved;
      });
      return {
        ...prev,
        financeApprovals: next,
      };
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<CompanySettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const toggleLockPeriod = useCallback((period: string) => {
    setState((prev) => {
      const currentLocked = prev.lockedPeriods ?? {};
      return {
        ...prev,
        lockedPeriods: {
          ...currentLocked,
          [period]: !currentLocked[period],
        },
      };
    });
  }, []);

  const applyPositionWageToEmployees = useCallback(
    (positionKeyword: string, dailyWage: number, fixedAllowance: number): number => {
      const needle = positionKeyword.trim().toLowerCase();
      if (!needle) return 0;
      let count = 0;
      setState((prev) => {
        const nextEmployees = prev.employees.map((e) => {
          if (e.position.toLowerCase().includes(needle)) {
            count += 1;
            return { ...e, dailyWage, fixedAllowance };
          }
          return e;
        });
        return { ...prev, employees: nextEmployees };
      });
      return count;
    },
    [],
  );

  const updateTaxReport = useCallback(
    (period: string, employeeId: string, partial: Partial<TaxReportRecord>) => {
      const key = `${period}::${employeeId}`;
      setState((prev) => {
        const current = prev.taxReports?.[key] ?? { status: 'BELUM_LAPOR' as const };
        return {
          ...prev,
          taxReports: {
            ...(prev.taxReports ?? {}),
            [key]: {
              ...current,
              ...partial,
            },
          },
        };
      });
    },
    [],
  );

  const markAllTaxReported = useCallback((period: string, reported: boolean) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const next = { ...(prev.taxReports ?? {}) };
      prev.employees
        .filter((e) => e.active)
        .forEach((emp, idx) => {
          const key = `${period}::${emp.id}`;
          const prevRec = next[key];
          if (reported) {
            next[key] = {
              status: 'SUDAH_LAPOR',
              buktiPotongNo:
                prevRec?.buktiPotongNo ||
                `21-${period.replace('-', '')}-${String(idx + 1).padStart(4, '0')}`,
              reportedDate: prevRec?.reportedDate || today,
              note: prevRec?.note,
            };
          } else {
            next[key] = {
              ...prevRec,
              status: 'BELUM_LAPOR',
            };
          }
        });
      return {
        ...prev,
        taxReports: next,
      };
    });
  }, []);

  const toggleEmployeeWlkp = useCallback((employeeId: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, wlkpReported: !e.wlkpReported } : e,
      ),
    }));
  }, []);

  const toggleEmployeeBpjs = useCallback((employeeId: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, bpjsReported: !e.bpjsReported } : e,
      ),
    }));
  }, []);

  const updateEmployeeA1 = useCallback(
    (
      employeeId: string,
      partial: Partial<
        Pick<
          Employee,
          | 'a1Reported'
          | 'a1Number'
          | 'a1ReportedDate'
          | 'ytdPriorGross'
          | 'ytdPriorTax'
          | 'resignDate'
          | 'resignReason'
        >
      >,
    ) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId ? { ...e, ...partial } : e,
        ),
      }));
    },
    [],
  );

  const addPeriod = useCallback((period: string): boolean => {
    if (!/^\d{4}-\d{2}$/.test(period)) return false;
    setState((prev) => {
      const existing = prev.customPeriods ?? [];
      if (existing.includes(period)) return prev;
      return {
        ...prev,
        customPeriods: [...existing, period].sort().reverse(),
      };
    });
    return true;
  }, []);

  const importBackupState = useCallback((incoming: HrisState) => {
    setState({
      ...incoming,
      taxReports: incoming.taxReports ?? {},
      lockedPeriods: incoming.lockedPeriods ?? {},
      leaveRequests: Array.isArray(incoming.leaveRequests) ? incoming.leaveRequests : [],
      attendanceComplaints: Array.isArray(incoming.attendanceComplaints)
        ? incoming.attendanceComplaints
        : [],
      customPeriods: Array.isArray(incoming.customPeriods) ? incoming.customPeriods : [],
      settings: {
        ...incoming.settings,
        bpjsDeductionEnabled: incoming.settings.bpjsDeductionEnabled ?? false,
        bpjsJhtRate: incoming.settings.bpjsJhtRate ?? 2,
        bpjsJpRate: incoming.settings.bpjsJpRate ?? 1,
        bpjsKesRate: incoming.settings.bpjsKesRate ?? 1,
        bpjsSalaryCapKes: incoming.settings.bpjsSalaryCapKes ?? 12000000,
        bpjsSalaryCapJp: incoming.settings.bpjsSalaryCapJp ?? 10547400,
        positionWageRates:
          Array.isArray(incoming.settings.positionWageRates) &&
          incoming.settings.positionWageRates.length > 0
            ? incoming.settings.positionWageRates
            : DEFAULT_POSITION_WAGE_RATES,
      },
    });
  }, []);

  const addLeaveRequest = useCallback((request: LeaveRequest) => {
    setState((prev) => ({
      ...prev,
      leaveRequests: [request, ...(prev.leaveRequests ?? [])],
    }));
  }, []);

  const updateLeaveRequestStatus = useCallback(
    (id: string, status: ApprovalStatus, adminNote?: string) => {
      setState((prev) => {
        const list = prev.leaveRequests ?? [];
        const target = list.find((r) => r.id === id);
        if (!target) return prev;

        const nextLeaves = list.map((r) =>
          r.id === id ? { ...r, status, adminNote: adminNote ?? r.adminNote } : r,
        );

        let nextAttendance = prev.attendance;
        if (status === ApprovalStatus.APPROVED) {
          const map = new Map<string, AttendanceRecord>();
          prev.attendance.forEach((a) => map.set(`${a.employeeId}::${a.date}`, a));
          const targetStatus =
            target.type === 'SAKIT'
              ? AttendanceStatus.SICK
              : target.type === 'CUTI'
              ? AttendanceStatus.LEAVE
              : AttendanceStatus.PERMIT;

          const dates = getDatesBetween(target.startDate, target.endDate);
          dates.forEach((date) => {
            const key = `${target.employeeId}::${date}`;
            const existing = map.get(key);
            map.set(key, {
              id: existing?.id ?? `ATT-${target.employeeId}-${date}`,
              employeeId: target.employeeId,
              date,
              clockIn: '',
              clockOut: '',
              status: targetStatus,
              overtimeHours: 0,
              overtimeStatus: undefined,
              mealApproved: false,
              note: `${target.type}: ${target.reason}`,
            });
          });
          nextAttendance = Array.from(map.values());
        }

        return {
          ...prev,
          leaveRequests: nextLeaves,
          attendance: nextAttendance,
        };
      });
    },
    [],
  );

  const addAttendanceComplaint = useCallback((complaint: AttendanceComplaint) => {
    setState((prev) => ({
      ...prev,
      attendanceComplaints: [complaint, ...(prev.attendanceComplaints ?? [])],
    }));
  }, []);

  const updateAttendanceComplaintStatus = useCallback(
    (id: string, status: ApprovalStatus, adminNote?: string) => {
      setState((prev) => {
        const list = prev.attendanceComplaints ?? [];
        const target = list.find((c) => c.id === id);
        if (!target) return prev;

        const nextComplaints = list.map((c) =>
          c.id === id ? { ...c, status, adminNote: adminNote ?? c.adminNote } : c,
        );

        let nextAttendance = prev.attendance;
        if (status === ApprovalStatus.APPROVED) {
          const map = new Map<string, AttendanceRecord>();
          prev.attendance.forEach((a) => map.set(`${a.employeeId}::${a.date}`, a));
          const key = `${target.employeeId}::${target.date}`;
          const existing = map.get(key);

          const nextClockIn = target.requestedClockIn || existing?.clockIn || '';
          const nextClockOut = target.requestedClockOut || existing?.clockOut || '';
          const hasOtReq =
            typeof target.requestedOvertimeHours === 'number' && target.requestedOvertimeHours > 0;
          const nextOvertimeHours = hasOtReq
            ? Math.max(existing?.overtimeHours ?? 0, target.requestedOvertimeHours!)
            : (existing?.overtimeHours ?? 0);

          const wasNonWorking =
            !existing ||
            existing.status === AttendanceStatus.ABSENT ||
            existing.status === AttendanceStatus.OFF;
          const nextStatus =
            nextClockIn || nextClockOut || hasOtReq
              ? wasNonWorking
                ? AttendanceStatus.PRESENT
                : existing.status
              : (existing?.status ?? AttendanceStatus.PRESENT);

          map.set(key, {
            id: existing?.id ?? `ATT-${target.employeeId}-${target.date}`,
            employeeId: target.employeeId,
            date: target.date,
            clockIn: nextClockIn,
            clockOut: nextClockOut,
            status: nextStatus,
            overtimeHours: nextOvertimeHours,
            overtimeStatus: hasOtReq ? ApprovalStatus.APPROVED : existing?.overtimeStatus,
            mealApproved: existing?.mealApproved ?? false,
            note: `Koreksi disetujui: ${target.reason}`,
          });
          nextAttendance = Array.from(map.values());
        }

        return {
          ...prev,
          attendanceComplaints: nextComplaints,
          attendance: nextAttendance,
        };
      });
    },
    [],
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    setSession({
      role: UserRole.ADMIN,
      username: fresh.settings.adminUsername,
      displayName: fresh.settings.hrManagerName,
    });
  }, []);

  return {
    state,
    session,
    login,
    loginWithGoogle,
    loginAsAdminQuick,
    loginAsEmployeeQuick,
    logout,
    addEmployee,
    updateEmployee,
    resetEmployeePassword,
    upsertAttendance,
    toggleMealApproval,
    approveAllMealsForPeriod,
    updateOvertimeStatus,
    approveAllOvertimeForPeriod,
    toggleCateringOffDate,
    addKasbon,
    updateKasbonStatus,
    toggleFinanceApproval,
    approveAllFinanceForPeriod,
    updateSettings,
    toggleLockPeriod,
    applyPositionWageToEmployees,
    updateTaxReport,
    markAllTaxReported,
    toggleEmployeeWlkp,
    toggleEmployeeBpjs,
    updateEmployeeA1,
    addPeriod,
    importBackupState,
    addLeaveRequest,
    updateLeaveRequestStatus,
    addAttendanceComplaint,
    updateAttendanceComplaintStatus,
    resetDemoData,
  };
}
