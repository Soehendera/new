/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Menu, Unlock, X } from 'lucide-react';
import {
  ApprovalStatus,
  AttendanceComplaint,
  LeaveRequest,
  PayrollRow,
  UserRole,
} from './types/hris';
import { AVAILABLE_PERIODS, DEFAULT_PERIOD } from './data/seed';
import { useHrisStore } from './store/useHrisStore';
import { computeAttendanceRows, computePayrollRows } from './utils/payroll';
import {
  formatPeriodLabel,
  formatPeriodRangeLabel,
  formatRupiah,
  getComplaintCategoryLabel,
} from './utils/format';
import { LoginView } from './components/LoginView';
import { AdminTab, EmployeeTab, Sidebar } from './components/Sidebar';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AttendanceView } from './components/admin/AttendanceView';
import { MealAllowanceView } from './components/admin/MealAllowanceView';
import { PayrollBankView } from './components/admin/PayrollBankView';
import { TaxReportView } from './components/admin/TaxReportView';
import { KasbonView } from './components/admin/KasbonView';
import { EmployeesView } from './components/admin/EmployeesView';
import { SettingsView } from './components/admin/SettingsView';
import { EmployeePortal } from './components/employee/EmployeePortal';
import { PayslipModal } from './components/shared/PayslipModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/shared/OfflineIndicator';
import { AiAssistantWidget } from './components/shared/AiAssistantWidget';
import { AppNotificationItem, NotificationBell } from './components/shared/NotificationBell';
import { getEmployeeMandatoryIssues } from './utils/tax';

const ADMIN_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Ringkasan Dashboard',
    subtitle: 'Pantau kehadiran fingerprint, uang makan, kasbon, dan total transfer gaji.',
  },
  attendance: {
    title: 'Rekap Absensi & X105',
    subtitle: 'Target 9 jam (Sen–Min) & 9,5 jam (Jumat), log fingerprint, dan impor file X105.',
  },
  meals: {
    title: 'Pengaturan Uang Makan',
    subtitle: 'Aturan otomatis masuk > 12.00 dan checklist catering libur masuk pagi.',
  },
  payroll: {
    title: 'Gaji & Laporan Bank',
    subtitle: 'Rekap payroll transparan, PPh 21 otomatis, dan ekspor transfer bank.',
  },
  tax: {
    title: 'PPh 21 & Wajib Lapor',
    subtitle: 'Perhitungan TER PPh 21 (PP 58/2023), checklist WLKP/BPJS setiap karyawan, dan ekspor Coretax.',
  },
  kasbon: {
    title: 'Kasbon & Potongan',
    subtitle: 'Persetujuan pengajuan kasbon karyawan yang otomatis memotong slip gaji.',
  },
  employees: {
    title: 'Data Karyawan & Akun',
    subtitle: 'Kelola akun login, PIN X105, rekening bank, reset password, dan OFF bergilir.',
  },
  settings: {
    title: 'Pengaturan Perusahaan',
    subtitle: 'Profil PT, target jam kerja harian, tarif lembur, dan keamanan akun Admin.',
  },
};

const EMPLOYEE_TITLES: Record<EmployeeTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Beranda Karyawan',
    subtitle: 'Ringkasan kehadiran, uang makan, dan estimasi gaji pribadi Anda.',
  },
  attendance: {
    title: 'Absensi & Kalender OFF',
    subtitle: 'Pantau target 9 jam (Jumat 9,5 jam), jam fingerprint masuk/pulang, dan jadwal OFF.',
  },
  requests: {
    title: 'Izin & Komplain Absen',
    subtitle: 'Ajukan koreksi jam fingerprint, lembur, izin, sakit, atau cuti langsung ke Admin.',
  },
  payslip: {
    title: 'Slip Gaji PDF',
    subtitle: 'Rincian penghasilan lengkap dan unduh PDF resmi periode terpilih.',
  },
  kasbon: {
    title: 'Pengajuan Kasbon',
    subtitle: 'Ajukan kasbon baru dan cek status persetujuan Admin HR.',
  },
  profile: {
    title: 'Profil & Keamanan',
    subtitle: 'Data pribadi karyawan dan pengaturan ganti password akun.',
  },
};

export default function App() {
  const {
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
  } = useHrisStore();

  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [employeeTab, setEmployeeTab] = useState<EmployeeTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePayslip, setActivePayslip] = useState<PayrollRow | null>(null);

  const [adminPreviewingEmployee, setAdminPreviewingEmployee] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.font = state.settings.appFont ?? 'inter';
  }, [state.settings.appFont]);

  useEffect(() => {
    const theme = state.settings.appTheme ?? 'teal';
    document.documentElement.dataset.theme = theme;
    const themeColors: Record<string, string> = {
      teal: '#0F5C56',
      blue: '#1E437D',
      emerald: '#125E3F',
      indigo: '#373E83',
      purple: '#5C3B80',
      maroon: '#722634',
    };
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColors[theme] ?? '#0F5C56');
  }, [state.settings.appTheme]);
  const [attendanceFocus, setAttendanceFocus] = useState<{
    subView: 'summary' | 'daily' | 'overtime' | 'requests' | 'cloud';
    requestTab?: 'complaints' | 'leaves';
    ts: number;
  } | null>(null);
  const [employeeRequestFocus, setEmployeeRequestFocus] = useState<{
    subTab: 'complaint' | 'leave';
    ts: number;
  } | null>(null);
  const [toastNotif, setToastNotif] = useState<{ title: string; body: string } | null>(null);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ajp_hris_browser_notif_v1') === '1';
    } catch {
      return false;
    }
  });

  const pushAlert = useCallback(
    (title: string, body: string) => {
      setToastNotif({ title, body });
      window.setTimeout(() => {
        setToastNotif((prev) => (prev?.title === title && prev?.body === body ? null : prev));
      }, 4500);

      if (
        browserNotifEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(title, { body });
        } catch {
          // ignore if blocked by iframe sandbox
        }
      }
    },
    [browserNotifEnabled],
  );

  const handleToggleBrowserNotif = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (browserNotifEnabled && window.Notification.permission === 'granted') {
      setBrowserNotifEnabled(false);
      try {
        localStorage.setItem('ajp_hris_browser_notif_v1', '0');
      } catch {
        // ignore
      }
      return;
    }
    const permission = await window.Notification.requestPermission();
    const granted = permission === 'granted';
    setBrowserNotifEnabled(granted);
    try {
      localStorage.setItem('ajp_hris_browser_notif_v1', granted ? '1' : '0');
    } catch {
      // ignore
    }
    if (granted) {
      pushAlert('Notifikasi Perangkat Aktif', 'Anda akan menerima notifikasi saat ada komplain atau izin baru.');
    }
  }, [browserNotifEnabled, pushAlert]);

  const handleSubmitComplaint = useCallback(
    (complaint: AttendanceComplaint) => {
      addAttendanceComplaint(complaint);
      const empName = state.employees.find((e) => e.id === complaint.employeeId)?.name ?? 'Karyawan';
      pushAlert(
        `Komplain Baru: ${empName}`,
        `${getComplaintCategoryLabel(complaint.category)} (${complaint.date}) dikirim ke Admin HR.`,
      );
    },
    [addAttendanceComplaint, state.employees, pushAlert],
  );

  const handleSubmitLeaveRequest = useCallback(
    (request: LeaveRequest) => {
      addLeaveRequest(request);
      const empName = state.employees.find((e) => e.id === request.employeeId)?.name ?? 'Karyawan';
      pushAlert(
        `Pengajuan ${request.type}: ${empName}`,
        `Tanggal ${request.startDate} telah masuk ke notifikasi Admin HR.`,
      );
    },
    [addLeaveRequest, state.employees, pushAlert],
  );

  const handleUpdateComplaintStatus = useCallback(
    (id: string, status: ApprovalStatus, adminNote?: string) => {
      updateAttendanceComplaintStatus(id, status, adminNote);
      const target = (state.attendanceComplaints ?? []).find((c) => c.id === id);
      const empName = target
        ? state.employees.find((e) => e.id === target.employeeId)?.name ?? 'Karyawan'
        : 'Karyawan';
      const label = status === ApprovalStatus.APPROVED ? 'Disetujui' : 'Ditolak';
      pushAlert(
        `Komplain ${label}`,
        `Komplain ${empName}${target ? ` (${target.date})` : ''} telah ${label.toLowerCase()}.`,
      );
    },
    [updateAttendanceComplaintStatus, state.attendanceComplaints, state.employees, pushAlert],
  );

  const handleUpdateLeaveRequestStatus = useCallback(
    (id: string, status: ApprovalStatus, adminNote?: string) => {
      updateLeaveRequestStatus(id, status, adminNote);
      const target = (state.leaveRequests ?? []).find((l) => l.id === id);
      const empName = target
        ? state.employees.find((e) => e.id === target.employeeId)?.name ?? 'Karyawan'
        : 'Karyawan';
      const label = status === ApprovalStatus.APPROVED ? 'Disetujui' : 'Ditolak';
      pushAlert(
        `Pengajuan Izin ${label}`,
        `Pengajuan ${empName}${target ? ` (${target.startDate})` : ''} telah ${label.toLowerCase()}.`,
      );
    },
    [updateLeaveRequestStatus, state.leaveRequests, state.employees, pushAlert],
  );

  const computedAttendance = useMemo(
    () =>
      computeAttendanceRows(
        state.attendance,
        state.employees,
        state.cateringOffDates,
        state.settings,
        period,
      ),
    [state.attendance, state.employees, state.cateringOffDates, state.settings, period],
  );

  const payrollRows = useMemo(
    () =>
      computePayrollRows(
        period,
        state.employees,
        state.attendance,
        state.kasbon,
        state.cateringOffDates,
        state.financeApprovals,
        state.settings,
      ),
    [
      period,
      state.employees,
      state.attendance,
      state.kasbon,
      state.cateringOffDates,
      state.financeApprovals,
      state.settings,
    ],
  );

  const availablePeriods = useMemo(() => {
    const merged = Array.from(new Set([...AVAILABLE_PERIODS, ...(state.customPeriods ?? [])]));
    return merged.sort().reverse();
  }, [state.customPeriods]);

  const pendingKasbonCount = useMemo(
    () => state.kasbon.filter((k) => k.status === ApprovalStatus.PENDING).length,
    [state.kasbon],
  );

  const pendingAttendanceCount = useMemo(() => {
    const pendingOt = computedAttendance.filter(
      (r) => r.overtimeHours > 0 && r.overtimeStatus === ApprovalStatus.PENDING,
    ).length;
    const pendingLeaves = (state.leaveRequests ?? []).filter(
      (l) => l.status === ApprovalStatus.PENDING,
    ).length;
    const pendingComplaints = (state.attendanceComplaints ?? []).filter(
      (c) => c.status === ApprovalStatus.PENDING,
    ).length;
    return pendingOt + pendingLeaves + pendingComplaints;
  }, [computedAttendance, state.leaveRequests, state.attendanceComplaints]);

  const taxReports = state.taxReports ?? {};
  const pendingTaxCount = useMemo(
    () =>
      payrollRows.filter(
        (r) => getEmployeeMandatoryIssues(r.employee, taxReports[`${period}::${r.employee.id}`]).length > 0,
      ).length,
    [payrollRows, taxReports, period],
  );

  const yearlyPayrollByEmployee = useMemo(() => {
    const map: Record<string, { period: string; grossPay: number; pph21Amount: number }[]> = {};
    const yearPrefix = period.slice(0, 4);
    availablePeriods.filter((p) => p.startsWith(yearPrefix)).forEach((p) => {
      const rows = computePayrollRows(
        p,
        state.employees,
        state.attendance,
        state.kasbon,
        state.cateringOffDates,
        state.financeApprovals,
        state.settings,
      );
      rows.forEach((r) => {
        if (!map[r.employee.id]) map[r.employee.id] = [];
        map[r.employee.id].push({
          period: p,
          grossPay: r.grossPay,
          pph21Amount: r.pph21Amount,
        });
      });
    });
    return map;
  }, [
    period,
    availablePeriods,
    state.employees,
    state.attendance,
    state.kasbon,
    state.cateringOffDates,
    state.financeApprovals,
    state.settings,
  ]);

  // Sync active payslip modal if underlying state changes (e.g. Finance approval or meal rate update)
  const livePayslip = useMemo(() => {
    if (!activePayslip) return null;
    return payrollRows.find((r) => r.employee.id === activePayslip.employee.id) ?? activePayslip;
  }, [activePayslip, payrollRows]);

  // If logged out, show real split Login View
  if (!session) {
    return (
      <>
        <LoginView
          companyName={state.settings.companyName}
          employees={state.employees}
          onLogin={login}
          onGoogleLogin={loginWithGoogle}
          onQuickAdmin={() => {
            setAdminPreviewingEmployee(false);
            loginAsAdminQuick();
            setAdminTab('dashboard');
          }}
          onQuickEmployee={(empId) => {
            setAdminPreviewingEmployee(false);
            loginAsEmployeeQuick(empId);
            setEmployeeTab('overview');
          }}
        />
        <OfflineIndicator />
        <AiAssistantWidget
          companyName={state.settings.companyName}
          userRole="GUEST"
          activeView="Halaman Login"
        />
      </>
    );
  }

  const isAdmin = session.role === UserRole.ADMIN;
  const currentEmployee = !isAdmin
    ? state.employees.find((e) => e.id === session.employeeId) ?? state.employees[0]
    : null;

  // Strictly scoped employee data — no other employee rows ever enter EmployeePortal
  const scopedAttendance = currentEmployee
    ? computedAttendance.filter((r) => r.employeeId === currentEmployee.id)
    : [];
  const scopedPayroll = currentEmployee
    ? payrollRows.find((r) => r.employee.id === currentEmployee.id) ?? payrollRows[0]
    : null;
  const scopedKasbon = currentEmployee
    ? state.kasbon.filter((k) => k.employeeId === currentEmployee.id)
    : [];
  const scopedLeaves = currentEmployee
    ? (state.leaveRequests ?? []).filter((l) => l.employeeId === currentEmployee.id)
    : [];
  const scopedComplaints = currentEmployee
    ? (state.attendanceComplaints ?? []).filter((c) => c.employeeId === currentEmployee.id)
    : [];
  const pendingRequestsCount =
    scopedLeaves.filter((l) => l.status === ApprovalStatus.PENDING).length +
    scopedComplaints.filter((c) => c.status === ApprovalStatus.PENDING).length;

  const isPeriodLocked = Boolean(state.lockedPeriods?.[period]);
  const periodRangeLabel = formatPeriodRangeLabel(period, state.settings.payrollCutoffEndDay);
  const headerMeta = isAdmin ? ADMIN_TITLES[adminTab] : EMPLOYEE_TITLES[employeeTab];

  const empNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.employees.forEach((e) => map.set(e.id, e.name));
    return map;
  }, [state.employees]);

  const notifications = useMemo<AppNotificationItem[]>(() => {
    if (isAdmin) {
      const list: AppNotificationItem[] = [];
      (state.attendanceComplaints ?? [])
        .filter((c) => c.status === ApprovalStatus.PENDING)
        .forEach((c) => {
          list.push({
            id: `adm-comp-${c.id}-${c.status}`,
            kind: 'complaint',
            title: `Komplain Absen: ${empNameMap.get(c.employeeId) ?? c.employeeId}`,
            subtitle: `${getComplaintCategoryLabel(c.category)} — ${c.reason}`,
            dateLabel: c.date,
            tone: 'amber',
            statusLabel: 'Menunggu Verifikasi Admin',
            targetTab: 'attendance',
            targetSubTab: 'requests:complaints',
          });
        });

      (state.leaveRequests ?? [])
        .filter((l) => l.status === ApprovalStatus.PENDING)
        .forEach((l) => {
          const typeText =
            l.type === 'SAKIT' ? 'Sakit' : l.type === 'CUTI' ? 'Cuti' : 'Izin';
          list.push({
            id: `adm-leave-${l.id}-${l.status}`,
            kind: 'leave',
            title: `Pengajuan ${typeText}: ${empNameMap.get(l.employeeId) ?? l.employeeId}`,
            subtitle: l.reason,
            dateLabel: l.startDate,
            tone: 'amber',
            statusLabel: 'Menunggu Verifikasi Admin',
            targetTab: 'attendance',
            targetSubTab: 'requests:leaves',
          });
        });

      const pendingOtCount = computedAttendance.filter(
        (r) => r.overtimeHours > 0 && r.overtimeStatus === ApprovalStatus.PENDING,
      ).length;
      if (pendingOtCount > 0) {
        list.push({
          id: `adm-ot-summary-${period}-${pendingOtCount}`,
          kind: 'overtime',
          title: `${pendingOtCount} Lembur Menunggu ACC`,
          subtitle: `Periode ${formatPeriodLabel(period)} — cek & setujui per tanggal.`,
          tone: 'teal',
          statusLabel: 'Perlu Persetujuan Admin',
          targetTab: 'attendance',
          targetSubTab: 'overtime',
        });
      }

      if (pendingKasbonCount > 0) {
        list.push({
          id: `adm-kasbon-summary-${pendingKasbonCount}`,
          kind: 'kasbon',
          title: `${pendingKasbonCount} Kasbon Menunggu Persetujuan`,
          subtitle: 'Buka menu Kasbon & Potongan untuk meninjau.',
          tone: 'teal',
          statusLabel: 'Menunggu Persetujuan',
          targetTab: 'kasbon',
        });
      }
      return list;
    }

    // Employee notifications (reviewed complaints, leaves, kasbon)
    const list: AppNotificationItem[] = [];
    scopedComplaints.forEach((c) => {
      if (c.status === ApprovalStatus.PENDING) return;
      const approved = c.status === ApprovalStatus.APPROVED;
      list.push({
        id: `emp-comp-${c.id}-${c.status}`,
        kind: 'complaint',
        title: `Komplain Absen ${approved ? 'Disetujui' : 'Ditolak'}`,
        subtitle: `${getComplaintCategoryLabel(c.category)} — ${c.reason}`,
        note: c.adminNote,
        dateLabel: c.date,
        tone: approved ? 'emerald' : 'rose',
        statusLabel: approved ? 'Disetujui Admin' : 'Ditolak Admin',
        targetTab: 'requests',
        targetSubTab: 'complaint',
      });
    });

    scopedLeaves.forEach((l) => {
      if (l.status === ApprovalStatus.PENDING) return;
      const approved = l.status === ApprovalStatus.APPROVED;
      const typeText = l.type === 'SAKIT' ? 'Sakit' : l.type === 'CUTI' ? 'Cuti' : 'Izin';
      list.push({
        id: `emp-leave-${l.id}-${l.status}`,
        kind: 'leave',
        title: `Pengajuan ${typeText} ${approved ? 'Disetujui' : 'Ditolak'}`,
        subtitle: l.reason,
        note: l.adminNote,
        dateLabel: l.startDate,
        tone: approved ? 'emerald' : 'rose',
        statusLabel: approved ? 'Disetujui Admin' : 'Ditolak Admin',
        targetTab: 'requests',
        targetSubTab: 'leave',
      });
    });

    scopedKasbon.forEach((k) => {
      if (k.status === ApprovalStatus.PENDING) return;
      const approved = k.status === ApprovalStatus.APPROVED;
      list.push({
        id: `emp-kasbon-${k.id}-${k.status}`,
        kind: 'kasbon',
        title: `Kasbon ${formatRupiah(k.amount)} ${approved ? 'Disetujui' : 'Ditolak'}`,
        subtitle: k.reason,
        dateLabel: k.requestDate,
        tone: approved ? 'emerald' : 'rose',
        statusLabel: approved ? 'Disetujui Admin' : 'Ditolak Admin',
        targetTab: 'kasbon',
      });
    });

    return list;
  }, [
    isAdmin,
    state.attendanceComplaints,
    state.leaveRequests,
    empNameMap,
    computedAttendance,
    period,
    pendingKasbonCount,
    scopedComplaints,
    scopedLeaves,
    scopedKasbon,
  ]);

  const handleSelectNotification = (item: AppNotificationItem) => {
    if (isAdmin) {
      if (item.targetTab === 'attendance') {
        setAdminTab('attendance');
        if (item.targetSubTab === 'requests:complaints') {
          setAttendanceFocus({ subView: 'requests', requestTab: 'complaints', ts: Date.now() });
        } else if (item.targetSubTab === 'requests:leaves') {
          setAttendanceFocus({ subView: 'requests', requestTab: 'leaves', ts: Date.now() });
        } else if (item.targetSubTab === 'overtime') {
          setAttendanceFocus({ subView: 'overtime', ts: Date.now() });
        }
      } else {
        setAdminTab(item.targetTab as AdminTab);
      }
      return;
    }

    if (item.targetTab === 'requests') {
      setEmployeeTab('requests');
      if (item.targetSubTab === 'complaint' || item.targetSubTab === 'leave') {
        setEmployeeRequestFocus({ subTab: item.targetSubTab, ts: Date.now() });
      }
    } else {
      setEmployeeTab(item.targetTab as EmployeeTab);
    }
  };

  const handleSwitchRolePreview = () => {
    if (isAdmin) {
      const target = state.employees[0];
      if (target) {
        setAdminPreviewingEmployee(true);
        loginAsEmployeeQuick(target.id);
        setEmployeeTab('overview');
      }
    } else if (adminPreviewingEmployee) {
      setAdminPreviewingEmployee(false);
      loginAsAdminQuick();
      setAdminTab('dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] flex transition-colors duration-200">
      <Sidebar
        companyName={state.settings.companyName}
        session={session}
        activeTab={isAdmin ? adminTab : employeeTab}
        onSelectTab={(tab) => {
          if (isAdmin) setAdminTab(tab as AdminTab);
          else setEmployeeTab(tab as EmployeeTab);
        }}
        onLogout={() => {
          setAdminPreviewingEmployee(false);
          setActivePayslip(null);
          logout();
        }}
        onSwitchRolePreview={handleSwitchRolePreview}
        canSwitchRole={isAdmin || adminPreviewingEmployee}
        pendingKasbonCount={pendingKasbonCount}
        pendingTaxCount={pendingTaxCount}
        pendingAttendanceCount={pendingAttendanceCount}
        pendingRequestsCount={pendingRequestsCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-semibold text-slate-900 text-[15px] tracking-tight truncate">
              {headerMeta.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Pilih periode penggajian"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="h-9 px-2.5 sm:px-3 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700"
            >
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLabel(p)}
                  {state.lockedPeriods?.[p] ? ' (Terkunci)' : ''}
                </option>
              ))}
            </select>

            {isAdmin && (
              <button
                type="button"
                onClick={() => toggleLockPeriod(period)}
                aria-label={isPeriodLocked ? 'Buka kunci periode' : 'Tutup buku periode'}
                className={`hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-lg border transition-colors ${
                  isPeriodLocked
                    ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={
                  isPeriodLocked
                    ? 'Buka kunci agar periode ini dapat diubah kembali'
                    : 'Tutup buku agar data absensi, uang makan, dan kasbon terkunci'
                }
              >
                {isPeriodLocked ? (
                  <Unlock className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
              </button>
            )}

            <NotificationBell
              storageKey={
                isAdmin
                  ? 'ajp_hris_seen_notif_admin_v1'
                  : `ajp_hris_seen_notif_emp_${currentEmployee?.id ?? 'guest'}_v1`
              }
              items={notifications}
              onSelectNotification={handleSelectNotification}
              browserNotifEnabled={browserNotifEnabled}
              onToggleBrowserNotif={handleToggleBrowserNotif}
            />
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 max-w-[1400px] w-full mx-auto">
          {isAdmin && isPeriodLocked && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Periode <strong>{formatPeriodLabel(period)}</strong> ({periodRangeLabel}) sudah{' '}
                  <strong>ditutup buku / terkunci</strong> — data absensi, uang makan, dan kasbon bersifat hanya baca.
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleLockPeriod(period)}
                className="text-xs font-semibold text-amber-900 underline hover:text-amber-700 whitespace-nowrap"
              >
                Buka Kunci
              </button>
            </div>
          )}

          {isAdmin ? (
            <>
              {adminTab === 'dashboard' && (
                <AdminDashboard
                  period={period}
                  availablePeriods={availablePeriods}
                  employees={state.employees}
                  attendanceRows={computedAttendance}
                  allAttendance={state.attendance}
                  payrollRows={payrollRows}
                  kasbon={state.kasbon}
                  leaveRequests={state.leaveRequests ?? []}
                  attendanceComplaints={state.attendanceComplaints ?? []}
                  cateringOffDates={state.cateringOffDates}
                  financeApprovals={state.financeApprovals}
                  pendingTaxCount={pendingTaxCount}
                  isPeriodLocked={isPeriodLocked}
                  settings={state.settings}
                  onSelectPeriod={setPeriod}
                  onNavigate={setAdminTab}
                  onOpenAttendanceFocus={(subView, requestTab) => {
                    setAdminTab('attendance');
                    setAttendanceFocus({ subView, requestTab, ts: Date.now() });
                  }}
                  onOpenPayslip={setActivePayslip}
                  onApproveKasbon={updateKasbonStatus}
                />
              )}
              {adminTab === 'attendance' && (
                <AttendanceView
                  period={period}
                  employees={state.employees}
                  attendanceRows={computedAttendance}
                  payrollRows={payrollRows}
                  leaveRequests={state.leaveRequests ?? []}
                  attendanceComplaints={state.attendanceComplaints ?? []}
                  settings={state.settings}
                  isPeriodLocked={isPeriodLocked}
                  onUpsertAttendance={upsertAttendance}
                  onUpdateOvertimeStatus={updateOvertimeStatus}
                  onApproveAllOvertime={approveAllOvertimeForPeriod}
                  onUpdateLeaveRequestStatus={handleUpdateLeaveRequestStatus}
                  onUpdateComplaintStatus={handleUpdateComplaintStatus}
                  focusRequest={attendanceFocus}
                />
              )}
              {adminTab === 'meals' && (
                <MealAllowanceView
                  period={period}
                  payrollRows={payrollRows}
                  attendanceRows={computedAttendance}
                  cateringOffDates={state.cateringOffDates}
                  settings={state.settings}
                  isPeriodLocked={isPeriodLocked}
                  onUpdateSettings={updateSettings}
                  onToggleCateringOff={toggleCateringOffDate}
                  onToggleMealApproval={toggleMealApproval}
                  onApproveAllMeals={approveAllMealsForPeriod}
                />
              )}
              {adminTab === 'payroll' && (
                <PayrollBankView
                  period={period}
                  payrollRows={payrollRows}
                  employees={state.employees}
                  attendance={state.attendance}
                  kasbon={state.kasbon}
                  cateringOffDates={state.cateringOffDates}
                  financeApprovals={state.financeApprovals}
                  lockedPeriods={state.lockedPeriods}
                  availablePeriods={availablePeriods}
                  settings={state.settings}
                  onSelectPeriod={setPeriod}
                  onOpenPayslip={setActivePayslip}
                />
              )}
              {adminTab === 'tax' && (
                <TaxReportView
                  period={period}
                  allEmployees={state.employees}
                  payrollRows={payrollRows}
                  yearlyPayrollByEmployee={yearlyPayrollByEmployee}
                  taxReports={taxReports}
                  settings={state.settings}
                  onUpdateSettings={updateSettings}
                  onUpdateTaxReport={updateTaxReport}
                  onMarkAllTaxReported={markAllTaxReported}
                  onToggleEmployeeWlkp={toggleEmployeeWlkp}
                  onToggleEmployeeBpjs={toggleEmployeeBpjs}
                  onUpdateEmployeeA1={updateEmployeeA1}
                />
              )}
              {adminTab === 'kasbon' && (
                <KasbonView
                  period={period}
                  employees={state.employees}
                  kasbon={state.kasbon}
                  isPeriodLocked={isPeriodLocked}
                  onAddKasbon={addKasbon}
                  onUpdateKasbonStatus={updateKasbonStatus}
                />
              )}
              {adminTab === 'employees' && (
                <EmployeesView
                  employees={state.employees}
                  positionWageRates={state.settings.positionWageRates}
                  onAddEmployee={addEmployee}
                  onUpdateEmployee={updateEmployee}
                  onResetPassword={resetEmployeePassword}
                  onPreviewPortal={(empId) => {
                    setAdminPreviewingEmployee(true);
                    loginAsEmployeeQuick(empId);
                    setEmployeeTab('overview');
                  }}
                />
              )}
              {adminTab === 'settings' && (
                <SettingsView
                  settings={state.settings}
                  fullState={state}
                  employees={state.employees}
                  availablePeriods={availablePeriods}
                  currentPeriod={period}
                  lockedPeriods={state.lockedPeriods}
                  onToggleLockPeriod={toggleLockPeriod}
                  onAddPeriod={addPeriod}
                  onImportBackup={importBackupState}
                  onApplyPositionWage={applyPositionWageToEmployees}
                  onUpdateSettings={updateSettings}
                  onResetDemoData={resetDemoData}
                />
              )}
            </>
          ) : (
            currentEmployee &&
            scopedPayroll && (
              <EmployeePortal
                activeTab={employeeTab}
                period={period}
                employee={currentEmployee}
                attendanceRows={scopedAttendance}
                payroll={scopedPayroll}
                kasbonItems={scopedKasbon}
                leaveRequests={scopedLeaves}
                attendanceComplaints={scopedComplaints}
                settings={state.settings}
                onSelectTab={setEmployeeTab}
                onSubmitKasbon={addKasbon}
                onSubmitLeaveRequest={handleSubmitLeaveRequest}
                onSubmitComplaint={handleSubmitComplaint}
                onChangePassword={(newPass) => resetEmployeePassword(currentEmployee.id, newPass)}
                focusRequestTab={employeeRequestFocus}
              />
            )
          )}
        </main>
      </div>

      {livePayslip && (
        <PayslipModal
          payroll={livePayslip}
          settings={state.settings}
          onClose={() => setActivePayslip(null)}
        />
      )}

      <MobileBottomNav
        isAdmin={isAdmin}
        activeTab={isAdmin ? adminTab : employeeTab}
        pendingKasbonCount={pendingKasbonCount}
        onSelectTab={(tab) => {
          if (isAdmin) setAdminTab(tab as AdminTab);
          else setEmployeeTab(tab as EmployeeTab);
        }}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      <OfflineIndicator />

      {toastNotif && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 right-4 sm:right-6 z-50 max-w-sm bg-[var(--brand-dark)] text-white rounded-xl border border-white/15 shadow-xl px-4 py-3 flex items-start gap-3 no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold leading-snug">{toastNotif.title}</p>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{toastNotif.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setToastNotif(null)}
            aria-label="Tutup pemberitahuan"
            className="p-0.5 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <AiAssistantWidget
        companyName={state.settings.companyName}
        userRole={isAdmin ? 'ADMIN' : 'EMPLOYEE'}
        activeView={headerMeta.title}
      />
    </div>
  );
}
