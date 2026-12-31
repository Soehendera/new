import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  ApprovalStatus,
  AttendanceComplaint,
  AttendanceRecord,
  CompanySettings,
  ComputedAttendanceRow,
  Employee,
  KasbonRequest,
  LeaveRequest,
  PayrollRow,
} from '../../types/hris';
import {
  formatDateId,
  formatPeriodLabel,
  formatPeriodRangeLabel,
  formatRupiah,
  getComplaintCategoryLabel,
  isDateInPeriod,
} from '../../utils/format';
import { computePayrollRows } from '../../utils/payroll';
import { AdminTab } from '../Sidebar';

interface AdminDashboardProps {
  period: string;
  availablePeriods?: string[];
  employees: Employee[];
  attendanceRows: ComputedAttendanceRow[];
  allAttendance?: AttendanceRecord[];
  payrollRows: PayrollRow[];
  kasbon: KasbonRequest[];
  leaveRequests?: LeaveRequest[];
  attendanceComplaints?: AttendanceComplaint[];
  cateringOffDates: string[];
  financeApprovals?: Record<string, boolean>;
  pendingTaxCount?: number;
  isPeriodLocked?: boolean;
  settings: CompanySettings;
  onSelectPeriod?: (period: string) => void;
  onNavigate: (tab: AdminTab) => void;
  onOpenAttendanceFocus?: (
    subView: 'summary' | 'daily' | 'overtime' | 'requests',
    requestTab?: 'complaints' | 'leaves',
  ) => void;
  onOpenPayslip: (payroll: PayrollRow) => void;
  onApproveKasbon: (id: string, status: ApprovalStatus) => void;
}

type ChartMode = 'attendance' | 'payroll';
type ActionFilter = 'all' | 'kasbon' | 'requests' | 'overtime';
type SortKey = 'name' | 'present' | 'overtime' | 'netPay';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const formatShortDate = (isoDate: string): string => {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
};

const formatShortPeriod = (periodKey: string): string => {
  const parts = periodKey.split('-');
  if (parts.length !== 2) return periodKey;
  const idx = Number(parts[1]) - 1;
  return `${SHORT_MONTHS[idx] ?? parts[1]} ${parts[0].slice(2)}`;
};

const formatCompactRp = (value: number): string => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return `${Math.round(value)}`;
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  period,
  availablePeriods = [],
  employees,
  attendanceRows,
  allAttendance = [],
  payrollRows,
  kasbon,
  leaveRequests = [],
  attendanceComplaints = [],
  cateringOffDates,
  financeApprovals = {},
  pendingTaxCount = 0,
  isPeriodLocked = false,
  settings,
  onSelectPeriod,
  onNavigate,
  onOpenAttendanceFocus,
  onOpenPayslip,
  onApproveKasbon,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('attendance');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [hoveredPeriod, setHoveredPeriod] = useState<string | null>(null);
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('netPay');
  const [sortAsc, setSortAsc] = useState(false);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.active),
    [employees],
  );

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  // Core KPI metrics
  const totalPresent = payrollRows.reduce(
    (s, r) => s + r.totalDaysPresent + r.totalDaysUnderHours,
    0,
  );
  const totalUnderHours = payrollRows.reduce((s, r) => s + r.totalDaysUnderHours, 0);
  const totalAbsent = payrollRows.reduce((s, r) => s + r.totalDaysAbsent, 0);
  const attendanceTotalScheduled = Math.max(totalPresent + totalAbsent, 1);
  const attendanceRate = Math.round((totalPresent / attendanceTotalScheduled) * 1000) / 10;

  const totalBaseWage = payrollRows.reduce((s, r) => s + r.baseDailyWageTotal, 0);
  const totalMealAllowance = payrollRows.reduce((s, r) => s + r.mealAllowanceTotal, 0);
  const totalFixedAllowance = payrollRows.reduce((s, r) => s + r.fixedAllowance, 0);
  const totalOvertimePay = payrollRows.reduce((s, r) => s + r.overtimePayTotal, 0);
  const totalOvertimeHours = Math.round(
    payrollRows.reduce((s, r) => s + r.totalOvertimeHours, 0) * 10,
  ) / 10;
  const totalPendingOvertimeHours = Math.round(
    payrollRows.reduce((s, r) => s + r.pendingOvertimeHours, 0) * 10,
  ) / 10;
  const totalDeduction = payrollRows.reduce((s, r) => s + r.totalDeduction, 0);
  const totalGrossPayroll =
    totalBaseWage + totalMealAllowance + totalFixedAllowance + totalOvertimePay;
  const totalMealDays = payrollRows.reduce((s, r) => s + r.totalMealDays, 0);
  const totalNetPayroll = payrollRows.reduce((s, r) => s + r.netPay, 0);
  const totalPph21 = payrollRows.reduce((s, r) => s + r.pph21Amount, 0);

  const periodCateringOff = useMemo(
    () => cateringOffDates.filter((d) => isDateInPeriod(d, period, settings.payrollCutoffEndDay)),
    [cateringOffDates, period, settings.payrollCutoffEndDay],
  );

  // Department breakdown
  const departmentSummary = useMemo(() => {
    const map = new Map<
      string,
      { department: string; count: number; workHours: number; overtimeHours: number; netPay: number }
    >();
    payrollRows.forEach((row) => {
      const key = row.employee.department || 'Umum';
      const cur = map.get(key) ?? {
        department: key,
        count: 0,
        workHours: 0,
        overtimeHours: 0,
        netPay: 0,
      };
      cur.count += 1;
      cur.workHours += row.totalWorkHours;
      cur.overtimeHours += row.totalOvertimeHours;
      cur.netPay += row.netPay;
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.netPay - a.netPay);
  }, [payrollRows]);

  const maxDeptPay = Math.max(...departmentSummary.map((d) => d.netPay), 1);

  // Multi-period payroll trend (up to 6 most recent periods ending cleanly in chronological order)
  const payrollTrend = useMemo(() => {
    if (availablePeriods.length === 0 || allAttendance.length === 0) return [];
    const sortedDesc = [...availablePeriods].sort().reverse();
    const curIdx = sortedDesc.indexOf(period);
    const windowPeriods =
      curIdx >= 0
        ? sortedDesc.slice(curIdx, curIdx + 6).reverse()
        : sortedDesc.slice(0, 6).reverse();

    return windowPeriods.map((p) => {
      if (p === period) {
        return {
          period: p,
          grossPay: totalGrossPayroll,
          deduction: totalDeduction,
          netPay: totalNetPayroll,
          pph21: totalPph21,
        };
      }
      const rows = computePayrollRows(
        p,
        employees,
        allAttendance,
        kasbon,
        cateringOffDates,
        financeApprovals,
        settings,
      );
      return {
        period: p,
        grossPay: rows.reduce((s, r) => s + r.grossPay, 0),
        deduction: rows.reduce((s, r) => s + r.totalDeduction, 0),
        netPay: rows.reduce((s, r) => s + r.netPay, 0),
        pph21: rows.reduce((s, r) => s + r.pph21Amount, 0),
      };
    });
  }, [
    availablePeriods,
    allAttendance,
    period,
    totalGrossPayroll,
    totalDeduction,
    totalNetPayroll,
    totalPph21,
    employees,
    kasbon,
    cateringOffDates,
    financeApprovals,
    settings,
  ]);

  // Month-over-month payroll delta (real previous period comparison)
  const payrollDeltaPct = useMemo(() => {
    const idx = payrollTrend.findIndex((item) => item.period === period);
    if (idx <= 0) return null;
    const prev = payrollTrend[idx - 1];
    if (!prev || prev.netPay <= 0) return null;
    return Math.round(((totalNetPayroll - prev.netPay) / prev.netPay) * 1000) / 10;
  }, [payrollTrend, period, totalNetPayroll]);

  // Daily attendance trend (last 10 recorded days in period)
  const dailyTrend = useMemo(() => {
    const dateMap = new Map<
      string,
      { date: string; present: number; underHours: number; absent: number; off: number }
    >();
    attendanceRows.forEach((r) => {
      const entry = dateMap.get(r.date) ?? {
        date: r.date,
        present: 0,
        underHours: 0,
        absent: 0,
        off: 0,
      };
      if (r.status === 'HADIR') entry.present += 1;
      else if (r.status === 'KURANG_JAM') entry.underHours += 1;
      else if (r.status === 'TIDAK_HADIR') entry.absent += 1;
      else entry.off += 1;
      dateMap.set(r.date, entry);
    });
    return Array.from(dateMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10);
  }, [attendanceRows]);

  const maxBar = useMemo(() => {
    const maxObserved = dailyTrend.reduce(
      (max, d) => Math.max(max, d.present + d.underHours + d.absent),
      activeEmployees.length,
    );
    const raw = Math.max(maxObserved, 2);
    return raw % 2 === 0 ? raw : raw + 1;
  }, [dailyTrend, activeEmployees.length]);

  const avgPresentPerDay = useMemo(() => {
    const activeDays = dailyTrend.filter((d) => d.present + d.underHours + d.absent > 0);
    if (activeDays.length === 0) return 0;
    const sum = activeDays.reduce((s, d) => s + d.present + d.underHours, 0);
    return Math.round((sum / activeDays.length) * 10) / 10;
  }, [dailyTrend]);

  const maxTrendGross = useMemo(() => {
    const maxVal = Math.max(...payrollTrend.map((d) => d.netPay + d.deduction), 1);
    // Clean rounded ceiling in millions
    const millions = Math.ceil(maxVal / 1_000_000);
    const rounded = millions % 2 === 0 ? millions : millions + 1;
    return Math.max(rounded, 2) * 1_000_000;
  }, [payrollTrend]);

  // Donut composition slices (harmonized executive tokens reactive to active theme)
  const costComposition = useMemo(
    () => [
      {
        key: 'base',
        label: 'Upah Harian',
        value: totalBaseWage,
        color: 'var(--chart-1)',
      },
      {
        key: 'fixed',
        label: 'Tunjangan Tetap',
        value: totalFixedAllowance,
        color: 'var(--chart-2)',
      },
      {
        key: 'meal',
        label: 'Uang Makan',
        value: totalMealAllowance,
        color: 'var(--chart-3)',
      },
      {
        key: 'overtime',
        label: 'Upah Lembur',
        value: totalOvertimePay,
        color: 'var(--chart-4)',
      },
    ],
    [totalBaseWage, totalFixedAllowance, totalMealAllowance, totalOvertimePay],
  );

  // Build SVG donut geometry
  const donutRadius = 50;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    if (totalGrossPayroll <= 0) return [];
    let cumulative = 0;
    return costComposition
      .filter((s) => s.value > 0)
      .map((s) => {
        const fraction = s.value / totalGrossPayroll;
        const dash = fraction * donutCircumference;
        const offset = -cumulative * donutCircumference;
        cumulative += fraction;
        return {
          ...s,
          pct: fraction * 100,
          dashArray: `${dash} ${donutCircumference - dash}`,
          dashOffset: offset,
        };
      });
  }, [costComposition, totalGrossPayroll, donutCircumference]);

  const activeSlice = hoveredSlice
    ? donutSegments.find((s) => s.key === hoveredSlice) ?? null
    : null;

  // Action queues
  const pendingKasbon = useMemo(
    () => kasbon.filter((k) => k.status === ApprovalStatus.PENDING),
    [kasbon],
  );
  const pendingLeaves = useMemo(
    () => leaveRequests.filter((l) => l.status === ApprovalStatus.PENDING),
    [leaveRequests],
  );
  const pendingComplaints = useMemo(
    () => attendanceComplaints.filter((c) => c.status === ApprovalStatus.PENDING),
    [attendanceComplaints],
  );
  const pendingOvertime = useMemo(
    () =>
      attendanceRows
        .filter((r) => r.overtimeHours > 0 && r.overtimeStatus === ApprovalStatus.PENDING)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendanceRows],
  );

  const pendingRequestsCount = pendingLeaves.length + pendingComplaints.length;
  const totalPendingActions =
    pendingKasbon.length + pendingRequestsCount + pendingOvertime.length;

  type UnifiedActionItem =
    | { id: string; kind: 'kasbon'; item: KasbonRequest }
    | { id: string; kind: 'complaint'; item: AttendanceComplaint }
    | { id: string; kind: 'leave'; item: LeaveRequest }
    | { id: string; kind: 'overtime'; item: ComputedAttendanceRow };

  const visibleActions = useMemo<UnifiedActionItem[]>(() => {
    const list: UnifiedActionItem[] = [];
    if (actionFilter === 'all' || actionFilter === 'kasbon') {
      pendingKasbon.forEach((item) => list.push({ id: `k-${item.id}`, kind: 'kasbon', item }));
    }
    if (actionFilter === 'all' || actionFilter === 'requests') {
      pendingComplaints.forEach((item) =>
        list.push({ id: `c-${item.id}`, kind: 'complaint', item }),
      );
      pendingLeaves.forEach((item) => list.push({ id: `l-${item.id}`, kind: 'leave', item }));
    }
    if (actionFilter === 'all' || actionFilter === 'overtime') {
      pendingOvertime.forEach((item) =>
        list.push({ id: `o-${item.id}`, kind: 'overtime', item }),
      );
    }
    return list;
  }, [actionFilter, pendingKasbon, pendingComplaints, pendingLeaves, pendingOvertime]);

  // Payroll table filter & sort
  const filteredPayroll = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = payrollRows.filter((r) => {
      if (deptFilter !== 'ALL' && (r.employee.department || 'Umum') !== deptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.employee.name.toLowerCase().includes(q) ||
        r.employee.nikKaryawan.toLowerCase().includes(q) ||
        r.employee.department.toLowerCase().includes(q)
      );
    });

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.employee.name.localeCompare(b.employee.name);
      else if (sortKey === 'present') {
        cmp =
          a.totalDaysPresent +
          a.totalDaysUnderHours -
          (b.totalDaysPresent + b.totalDaysUnderHours);
      } else if (sortKey === 'overtime') cmp = a.totalOvertimeHours - b.totalOvertimeHours;
      else cmp = a.netPay - b.netPay;
      return sortAsc ? cmp : -cmp;
    });
    return sorted;
  }, [payrollRows, deptFilter, searchQuery, sortKey, sortAsc]);

  const filteredTotals = useMemo(
    () => ({
      meal: filteredPayroll.reduce((s, r) => s + r.mealAllowanceTotal, 0),
      deduction: filteredPayroll.reduce((s, r) => s + r.totalDeduction, 0),
      net: filteredPayroll.reduce((s, r) => s + r.netPay, 0),
    }),
    [filteredPayroll],
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  };

  const activeHoverDay = hoveredDate
    ? dailyTrend.find((d) => d.date === hoveredDate) ?? null
    : null;
  const activeHoverPeriod = hoveredPeriod
    ? payrollTrend.find((p) => p.period === hoveredPeriod) ?? null
    : null;

  const jumpToAttendance = (
    subView: 'summary' | 'daily' | 'overtime' | 'requests',
    requestTab?: 'complaints' | 'leaves',
  ) => {
    if (onOpenAttendanceFocus) onOpenAttendanceFocus(subView, requestTab);
    else onNavigate('attendance');
  };

  return (
    <div className="space-y-6">
      {/* Executive Command Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Ringkasan — {formatPeriodLabel(period)}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{formatPeriodRangeLabel(period, settings.payrollCutoffEndDay)}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{activeEmployees.length} karyawan aktif</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className={isPeriodLocked ? 'text-amber-700 font-medium inline-flex items-center gap-1' : 'text-slate-500'}>
              {isPeriodLocked && <Lock className="w-3 h-3" />}
              {isPeriodLocked ? 'Tutup Buku' : 'Periode Aktif'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <Upload className="w-3.5 h-3.5" />
            Impor X105
          </button>
          <button
            type="button"
            onClick={() => onNavigate('payroll')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Laporan Bank
          </button>
        </div>
      </section>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('payroll')}
          className="text-left bg-gradient-to-br from-teal-50/90 via-white to-white border border-teal-200/80 hover:border-teal-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[112px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-teal-900/75 truncate">Total Transfer Gaji</span>
            {payrollDeltaPct !== null && (
              <span
                className={`text-[11px] font-semibold tabular-nums inline-flex items-center shrink-0 ${
                  payrollDeltaPct >= 0 ? 'text-teal-700' : 'text-rose-700'
                }`}
                title="Perbandingan terhadap periode sebelumnya"
              >
                {payrollDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                )}
                {Math.abs(payrollDeltaPct).toFixed(1)}%
              </span>
            )}
          </div>
          <p className="mt-2 text-base sm:text-xl xl:text-[22px] font-semibold tabular-nums tracking-tight text-teal-800 leading-tight truncate">
            {formatRupiah(totalNetPayroll)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 truncate tabular-nums">
            PPh 21 {formatRupiah(totalPph21)} · Pot. {formatCompactRp(totalDeduction)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-left bg-white border border-slate-200/80 hover:border-teal-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[112px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Tingkat Kehadiran</span>
            {totalPendingOvertimeHours > 0 && (
              <span className="text-[11px] font-medium text-amber-700 tabular-nums shrink-0">
                {totalPendingOvertimeHours}j ACC
              </span>
            )}
          </div>
          <div className="mt-2 space-y-1.5">
            <p className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-900 leading-none">
              {attendanceRate.toFixed(1)}%
            </p>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.max(0, attendanceRate))}%` }}
                className="h-full bg-teal-600 rounded-full transition-all"
              />
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400 truncate tabular-nums">
            {totalPresent} hadir · {totalUnderHours} kurang · {totalAbsent} alpa
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('meals')}
          className="text-left bg-white border border-slate-200/80 hover:border-teal-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[112px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Uang Makan</span>
            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
              {totalMealDays} hari
            </span>
          </div>
          <p className="mt-2 text-base sm:text-xl xl:text-[22px] font-semibold tabular-nums tracking-tight text-slate-900 leading-tight truncate">
            {formatRupiah(totalMealAllowance)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400 truncate tabular-nums">
            {periodCateringOff.length} hari libur catering · {formatRupiah(settings.mealAllowanceRate)}/hr
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(pendingTaxCount > 0 ? 'tax' : 'employees')}
          className="text-left bg-white border border-slate-200/80 hover:border-teal-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[112px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Karyawan Aktif</span>
            <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
              {departmentSummary.length} dept
            </span>
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-900 leading-none">
            {activeEmployees.length}
          </p>
          <p
            className={`mt-1.5 text-[11px] truncate ${
              pendingTaxCount > 0 ? 'text-amber-700 font-medium' : 'text-emerald-700'
            }`}
          >
            {pendingTaxCount > 0
              ? `${pendingTaxCount} perlu lengkapi Pajak/BPJS`
              : 'Data Pajak & BPJS lengkap'}
          </p>
        </button>
      </div>

      {/* Primary Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Dual-Mode Chart: Daily Attendance / Multi-Period Payroll */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-slate-900">
                {chartMode === 'attendance' ? 'Tren Kehadiran Harian' : 'Tren Penggajian Bulanan'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {chartMode === 'attendance'
                  ? activeHoverDay
                    ? `${formatDateId(activeHoverDay.date)} · ${activeHoverDay.present} cukup jam, ${activeHoverDay.underHours} kurang, ${activeHoverDay.absent} alpa`
                    : '10 hari kerja terakhir berdasarkan hasil scan X105'
                  : activeHoverPeriod
                    ? `${formatPeriodLabel(activeHoverPeriod.period)} · Bersih ${formatRupiah(activeHoverPeriod.netPay)} · Pot. ${formatRupiah(activeHoverPeriod.deduction)}`
                    : 'Klik batang bulan untuk membuka periode tersebut'}
              </p>
            </div>

            {payrollTrend.length > 1 && (
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setChartMode('attendance')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    chartMode === 'attendance'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kehadiran
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('payroll')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    chartMode === 'payroll'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tren Gaji
                </button>
              </div>
            )}
          </div>

          {chartMode === 'attendance' ? (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 mt-3.5">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-teal-700" />
                  Cukup Jam
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px]"
                    style={{ backgroundColor: 'var(--status-warn)' }}
                  />
                  Kurang Jam
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px]"
                    style={{ backgroundColor: 'var(--status-danger)' }}
                  />
                  Alpa
                </span>
              </div>

              {dailyTrend.length === 0 ? (
                <div className="flex-1 min-h-[224px] flex flex-col items-center justify-center text-center py-8">
                  <CalendarClock className="w-7 h-7 text-slate-300 mb-2.5" />
                  <p className="text-sm font-medium text-slate-700">
                    Belum ada log kehadiran periode ini
                  </p>
                  <p className="text-xs text-slate-400 mt-1 mb-4">
                    Impor file absensi dari mesin fingerprint X105 untuk menampilkan grafik.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('attendance')}
                    className="px-3.5 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                  >
                    Impor Data X105
                  </button>
                </div>
              ) : (
                <div className="mt-5 flex-1 flex flex-col justify-end">
                  <div className="flex gap-3">
                    <div className="h-[192px] w-7 shrink-0 flex flex-col justify-between text-[11px] tabular-nums text-slate-400 text-right leading-none select-none">
                      <span className="-translate-y-1">{maxBar}</span>
                      <span>{maxBar / 2}</span>
                      <span className="translate-y-1">0</span>
                    </div>

                    <div className="relative h-[192px] flex-1">
                      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                        <div className="border-t border-dashed border-slate-200 w-full" />
                        <div className="border-t border-dashed border-slate-200 w-full" />
                        <div className="border-t border-slate-300/90 w-full" />
                      </div>

                      <div className="relative z-10 h-full flex items-end justify-between gap-1.5 sm:gap-2.5 px-1">
                        {dailyTrend.map((d) => {
                          const pctPresent = Math.min(100, (d.present / maxBar) * 100);
                          const pctUnder = Math.min(100 - pctPresent, (d.underHours / maxBar) * 100);
                          const pctAbsent = Math.min(
                            100 - pctPresent - pctUnder,
                            (d.absent / maxBar) * 100,
                          );
                          const isHovered = hoveredDate === d.date;
                          const totalRecorded = d.present + d.underHours + d.absent;

                          return (
                            <div
                              key={d.date}
                              onMouseEnter={() => setHoveredDate(d.date)}
                              onMouseLeave={() => setHoveredDate(null)}
                              className="relative flex-1 h-full flex flex-col justify-end items-center cursor-default"
                              aria-label={`${formatDateId(d.date)}: ${d.present} cukup jam, ${d.underHours} kurang jam, ${d.absent} alpa`}
                            >
                              {isHovered && totalRecorded > 0 && (
                                <span
                                  style={{
                                    bottom: `calc(${pctPresent + pctUnder + pctAbsent}% + 6px)`,
                                  }}
                                  className="absolute text-[10px] font-semibold tabular-nums text-slate-800 bg-white px-1.5 py-0.5 rounded shadow-sm border border-slate-200 pointer-events-none whitespace-nowrap z-20"
                                >
                                  {d.present + d.underHours}/{totalRecorded}
                                </span>
                              )}

                              <div
                                className={`w-full max-w-[28px] h-full flex flex-col-reverse overflow-hidden transition-opacity ${
                                  hoveredDate && !isHovered ? 'opacity-40' : 'opacity-100'
                                }`}
                              >
                                {pctPresent > 0 && (
                                  <div
                                    style={{ height: `${pctPresent}%` }}
                                    className={`w-full bg-teal-700 ${
                                      pctUnder === 0 && pctAbsent === 0 ? 'rounded-t-[4px]' : ''
                                    }`}
                                  />
                                )}
                                {pctUnder > 0 && (
                                  <div
                                    style={{
                                      height: `${pctUnder}%`,
                                      backgroundColor: 'var(--status-warn)',
                                    }}
                                    className={`w-full ${
                                      pctAbsent === 0 ? 'rounded-t-[4px]' : ''
                                    }`}
                                  />
                                )}
                                {pctAbsent > 0 && (
                                  <div
                                    style={{
                                      height: `${pctAbsent}%`,
                                      backgroundColor: 'var(--status-danger)',
                                    }}
                                    className="w-full rounded-t-[4px]"
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-2.5">
                    <div className="w-7 shrink-0" aria-hidden="true" />
                    <div className="flex-1 flex items-center justify-between gap-1.5 sm:gap-2.5 px-1">
                      {dailyTrend.map((d) => (
                        <span
                          key={d.date}
                          className={`flex-1 text-center text-[10px] sm:text-[11px] tabular-nums transition-colors ${
                            hoveredDate === d.date ? 'text-slate-900 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {formatShortDate(d.date)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                <span>
                  Rata-rata hadir:{' '}
                  <strong className="font-semibold text-slate-800">{avgPresentPerDay} org/hari</strong>
                </span>
                <span>
                  Lembur ACC:{' '}
                  <strong className="font-semibold text-slate-800">{totalOvertimeHours} jam</strong>
                  {totalPendingOvertimeHours > 0 && (
                    <span className="text-amber-700 font-medium">
                      {' '}
                      · {totalPendingOvertimeHours} jam menunggu
                    </span>
                  )}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 mt-3.5">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-teal-700" />
                  Gaji Bersih
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-slate-300" />
                  Potongan &amp; Kasbon
                </span>
              </div>

              <div className="mt-5 flex-1 flex flex-col justify-end">
                <div className="flex gap-3">
                  <div className="h-[192px] w-11 shrink-0 flex flex-col justify-between text-[11px] tabular-nums text-slate-400 text-right leading-none select-none">
                    <span className="-translate-y-1">{formatCompactRp(maxTrendGross)}</span>
                    <span>{formatCompactRp(maxTrendGross / 2)}</span>
                    <span className="translate-y-1">0</span>
                  </div>

                  <div className="relative h-[192px] flex-1">
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                      <div className="border-t border-dashed border-slate-200 w-full" />
                      <div className="border-t border-dashed border-slate-200 w-full" />
                      <div className="border-t border-slate-300/90 w-full" />
                    </div>

                    <div className="relative z-10 h-full flex items-end justify-around gap-2 sm:gap-4 px-2">
                      {payrollTrend.map((p) => {
                        const pctNet = Math.min(100, (p.netPay / maxTrendGross) * 100);
                        const pctDed = Math.min(100 - pctNet, (p.deduction / maxTrendGross) * 100);
                        const isActive = p.period === period;
                        const isHovered = hoveredPeriod === p.period;

                        return (
                          <button
                            key={p.period}
                            type="button"
                            onClick={() => onSelectPeriod?.(p.period)}
                            onMouseEnter={() => setHoveredPeriod(p.period)}
                            onMouseLeave={() => setHoveredPeriod(null)}
                            className="relative flex-1 h-full flex flex-col justify-end items-center focus-visible:outline-none"
                            aria-label={`Pilih periode ${formatPeriodLabel(p.period)}: Gaji bersih ${formatRupiah(p.netPay)}`}
                          >
                            {(isHovered || isActive) && (
                              <span
                                style={{ bottom: `calc(${pctNet + pctDed}% + 6px)` }}
                                className={`absolute text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap z-20 ${
                                  isActive
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-white text-slate-800 border border-slate-200 shadow-sm'
                                }`}
                              >
                                {formatCompactRp(p.netPay)}
                              </span>
                            )}
                            <div
                              className={`w-full max-w-[44px] h-full flex flex-col-reverse overflow-hidden transition-opacity ${
                                hoveredPeriod && !isHovered && !isActive
                                  ? 'opacity-45'
                                  : isActive
                                    ? 'opacity-100'
                                    : 'opacity-75 hover:opacity-100'
                              }`}
                            >
                              {pctNet > 0 && (
                                <div
                                  style={{ height: `${pctNet}%` }}
                                  className={`w-full ${
                                    isActive ? 'bg-teal-700' : 'bg-teal-500'
                                  } ${pctDed === 0 ? 'rounded-t-[4px]' : ''}`}
                                />
                              )}
                              {pctDed > 0 && (
                                <div
                                  style={{ height: `${pctDed}%` }}
                                  className="w-full bg-slate-300 rounded-t-[4px]"
                                />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-2.5">
                  <div className="w-11 shrink-0" aria-hidden="true" />
                  <div className="flex-1 flex items-center justify-around gap-2 sm:gap-4 px-2">
                    {payrollTrend.map((p) => (
                      <span
                        key={p.period}
                        className={`flex-1 text-center text-[10px] sm:text-[11px] tabular-nums whitespace-nowrap ${
                          p.period === period
                            ? 'text-teal-800 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatShortPeriod(p.period)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                <span>
                  Periode terpilih:{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatPeriodLabel(period)}
                  </strong>
                </span>
                <span>
                  Transfer bersih:{' '}
                  <strong className="font-semibold text-teal-800">
                    {formatRupiah(totalNetPayroll)}
                  </strong>
                </span>
              </div>
            </>
          )}
        </section>

        {/* SVG Donut Ring Card: Cost Composition */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900">
                  Komposisi Penggajian
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Proporsi bruto periode ini
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('payroll')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
              >
                Detail <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Centered Donut + Dynamic Hover Readout */}
            <div className="mt-5 flex items-center justify-center">
              <div className="relative w-[156px] h-[156px]">
                <svg
                  viewBox="0 0 128 128"
                  className="w-full h-full -rotate-90"
                  role="img"
                  aria-label="Diagram donat komposisi biaya penggajian"
                >
                  <circle
                    cx="64"
                    cy="64"
                    r={donutRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    className="text-slate-100"
                  />
                  {donutSegments.map((seg) => {
                    const isActive = hoveredSlice === seg.key;
                    const dimmed = hoveredSlice !== null && !isActive;
                    return (
                      <circle
                        key={seg.key}
                        cx="64"
                        cy="64"
                        r={donutRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={isActive ? 17 : 14}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        style={{ color: seg.color }}
                        className={`transition-all duration-150 cursor-pointer ${
                          dimmed ? 'opacity-35' : 'opacity-100'
                        }`}
                        onMouseEnter={() => setHoveredSlice(seg.key)}
                        onMouseLeave={() => setHoveredSlice(null)}
                      />
                    );
                  })}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                  <span className="text-[10px] font-medium text-slate-400 leading-tight truncate max-w-full">
                    {activeSlice ? activeSlice.label : 'Total Bruto'}
                  </span>
                  <span className="mt-0.5 text-[15px] font-semibold tabular-nums text-slate-900 leading-tight">
                    {activeSlice
                      ? `${activeSlice.pct.toFixed(0)}%`
                      : `Rp ${formatCompactRp(totalGrossPayroll)}`}
                  </span>
                  <span className="mt-0.5 text-[10px] tabular-nums text-slate-500">
                    {activeSlice
                      ? formatCompactRp(activeSlice.value)
                      : `${payrollRows.length} karyawan`}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Breakdown Rows */}
            <dl className="mt-4 divide-y divide-slate-100 text-[13px]">
              {costComposition.map((c) => {
                const pct = totalGrossPayroll > 0 ? (c.value / totalGrossPayroll) * 100 : 0;
                const isActive = hoveredSlice === c.key;
                return (
                  <div
                    key={c.key}
                    onMouseEnter={() => setHoveredSlice(c.key)}
                    onMouseLeave={() => setHoveredSlice(null)}
                    className={`py-2 px-1.5 -mx-1.5 rounded-md flex items-center justify-between gap-3 transition-colors cursor-default ${
                      isActive ? 'bg-slate-50' : ''
                    }`}
                  >
                    <dt className="flex items-center gap-2.5 text-slate-700 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <span className="truncate">{c.label}</span>
                    </dt>
                    <dd className="flex items-center gap-2.5 tabular-nums shrink-0">
                      <span className="text-xs text-slate-400 w-9 text-right">
                        {pct.toFixed(0)}%
                      </span>
                      <span className="font-medium text-slate-900 min-w-[100px] text-right whitespace-nowrap">
                        {formatRupiah(c.value)}
                      </span>
                    </dd>
                  </div>
                );
              })}
              <div className="py-2 flex items-center justify-between gap-3">
                <dt className="text-slate-500 truncate">Potongan &amp; Kasbon</dt>
                <dd className="tabular-nums font-medium text-rose-700 whitespace-nowrap shrink-0">
                  - {formatRupiah(totalDeduction)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200/90 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">Total Gaji Bersih</span>
            <span className="text-base font-semibold tabular-nums text-teal-800 whitespace-nowrap">
              {formatRupiah(totalNetPayroll)}
            </span>
          </div>
        </section>
      </div>

      {/* Middle Executive Split: Action Queue + Department Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Unified Approval Center */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">
                Perlu Tindakan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {totalPendingActions > 0
                  ? `${totalPendingActions} item menunggu verifikasi Admin`
                  : 'Seluruh persetujuan sudah selesai'}
              </p>
            </div>
          </div>

          {totalPendingActions > 0 && (
            <div className="flex items-center gap-1 mt-3 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: `Semua (${totalPendingActions})` },
                  { id: 'kasbon', label: `Kasbon (${pendingKasbon.length})` },
                  { id: 'requests', label: `Izin (${pendingRequestsCount})` },
                  { id: 'overtime', label: `Lembur (${pendingOvertime.length})` },
                ] as { id: ActionFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActionFilter(tab.id)}
                  className={`flex-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    actionFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {visibleActions.length === 0 ? (
            <div className="flex-1 py-8 flex flex-col items-center justify-center text-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mb-2" />
              <p className="text-sm font-medium text-slate-800">Semua antrian sudah tuntas</p>
              <p className="text-xs text-slate-400 mt-1">
                Tidak ada kasbon, izin, komplain, atau lembur tertunda.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-teal-700">
                <button
                  type="button"
                  onClick={() => onNavigate('kasbon')}
                  className="hover:underline"
                >
                  Riwayat Kasbon
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => jumpToAttendance('overtime')}
                  className="hover:underline"
                >
                  Data Lembur
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-2 flex-1">
              {visibleActions.slice(0, 4).map((entry) => {
                if (entry.kind === 'kasbon') {
                  const k = entry.item;
                  const emp = employeeMap.get(k.employeeId);
                  return (
                    <div key={entry.id} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-slate-900 truncate">
                            {emp?.name || k.employeeId}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Kasbon · {formatDateId(k.requestDate)}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{k.reason}</p>
                        </div>
                        <span className="tabular-nums text-[13px] font-semibold text-slate-900 whitespace-nowrap shrink-0">
                          {formatRupiah(k.amount)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onApproveKasbon(k.id, ApprovalStatus.APPROVED)}
                          className="px-2.5 py-1 text-[11px] font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveKasbon(k.id, ApprovalStatus.REJECTED)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  );
                }

                if (entry.kind === 'complaint') {
                  const c = entry.item;
                  const emp = employeeMap.get(c.employeeId);
                  return (
                    <div key={entry.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {emp?.name || c.employeeId}
                        </p>
                        <p className="text-[11px] text-amber-700">
                          Komplain {getComplaintCategoryLabel(c.category)} · {formatDateId(c.date)}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{c.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => jumpToAttendance('requests', 'complaints')}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 mt-0.5"
                      >
                        Tinjau <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                if (entry.kind === 'leave') {
                  const l = entry.item;
                  const emp = employeeMap.get(l.employeeId);
                  const typeLabel =
                    l.type === 'SAKIT' ? 'Sakit' : l.type === 'CUTI' ? 'Cuti' : 'Izin';
                  return (
                    <div key={entry.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {emp?.name || l.employeeId}
                        </p>
                        <p className="text-[11px] text-amber-700">
                          Pengajuan {typeLabel} · {formatDateId(l.startDate)}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{l.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => jumpToAttendance('requests', 'leaves')}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 mt-0.5"
                      >
                        Tinjau <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                const ot = entry.item;
                return (
                  <div key={entry.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 truncate">
                        {ot.employeeName}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Lembur {ot.overtimeHours} jam · {formatDateId(ot.date)}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        Scan {ot.clockIn || '-'} – {ot.clockOut || '-'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => jumpToAttendance('overtime')}
                      className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 mt-0.5"
                    >
                      ACC <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {visibleActions.length > 4 && (
            <div className="pt-2.5 mt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (actionFilter === 'kasbon') onNavigate('kasbon');
                  else if (actionFilter === 'overtime') jumpToAttendance('overtime');
                  else if (actionFilter === 'requests') jumpToAttendance('requests', 'complaints');
                  else if (pendingKasbon.length > 0) onNavigate('kasbon');
                  else jumpToAttendance('overtime');
                }}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1"
              >
                Lihat {visibleActions.length - 4} item lainnya
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Department Payroll Allocation */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">
                Beban Gaji per Departemen
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik departemen untuk memfilter daftar slip gaji di bawah
              </p>
            </div>
            {deptFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setDeptFilter('ALL')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            )}
          </div>

          {departmentSummary.length === 0 ? (
            <div className="flex-1 py-10 flex items-center justify-center text-xs text-slate-400">
              Belum ada departemen pada periode ini.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 flex-1">
              {departmentSummary.map((dept) => {
                const widthPct = (dept.netPay / maxDeptPay) * 100;
                const sharePct = totalNetPayroll > 0 ? (dept.netPay / totalNetPayroll) * 100 : 0;
                const isSelected = deptFilter === dept.department;
                return (
                  <button
                    key={dept.department}
                    type="button"
                    onClick={() =>
                      setDeptFilter((prev) =>
                        prev === dept.department ? 'ALL' : dept.department,
                      )
                    }
                    className={`w-full text-left py-3 px-2 -mx-2 rounded-lg transition-colors ${
                      isSelected ? 'bg-teal-50/80' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <span
                          className={`text-[13px] font-medium ${
                            isSelected ? 'text-teal-800' : 'text-slate-900'
                          }`}
                        >
                          {dept.department}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400 tabular-nums">
                          {dept.count} org · {Math.round(dept.workHours)} jam
                          {dept.overtimeHours > 0 ? ` · ${dept.overtimeHours}j lembur` : ''}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2.5 shrink-0 tabular-nums">
                        <span className="text-[11px] text-slate-400">
                          {sharePct.toFixed(0)}%
                        </span>
                        <span className="text-[13px] font-semibold text-slate-900 whitespace-nowrap">
                          {formatRupiah(dept.netPay)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(widthPct, 2)}%` }}
                        className={`h-full rounded-full transition-all ${
                          isSelected ? 'bg-teal-700' : 'bg-teal-600/80'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Interactive Payroll Snapshot Table */}
      <section className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900">
              Daftar Slip Gaji Karyawan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Menampilkan {filteredPayroll.length} dari {payrollRows.length} karyawan
              {deptFilter !== 'ALL' ? ` · Departemen ${deptFilter}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / NIK..."
                aria-label="Cari karyawan"
                className="h-8 pl-8 pr-3 w-44 sm:w-52 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600 transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payroll')}
              className="h-8 px-3 text-xs font-medium text-teal-700 hover:text-teal-900 bg-teal-50/70 hover:bg-teal-50 rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              Laporan Bank <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {filteredPayroll.length === 0 ? (
          <div className="py-12 px-5 text-center">
            <p className="text-sm font-medium text-slate-700">
              {payrollRows.length === 0
                ? 'Belum ada data penggajian'
                : 'Tidak ada karyawan yang cocok dengan pencarian'}
            </p>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              {payrollRows.length === 0
                ? 'Tambahkan karyawan aktif untuk mulai menghitung payroll.'
                : 'Ubah kata kunci pencarian atau reset filter departemen.'}
            </p>
            {payrollRows.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('employees')}
                className="px-3.5 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
              >
                Kelola Karyawan
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDeptFilter('ALL');
                }}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {filteredPayroll.map((row) => (
                <div key={row.employee.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-slate-900 truncate">
                      {row.employee.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                      {row.employee.department} · {row.totalDaysPresent + row.totalDaysUnderHours} hr
                      {row.totalOvertimeHours > 0 ? ` · ${row.totalOvertimeHours}j lembur` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="tabular-nums text-sm font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.netPay)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenPayslip(row)}
                      className="text-[11px] font-medium text-teal-700 hover:underline mt-0.5"
                    >
                      Slip PDF
                    </button>
                  </div>
                </div>
              ))}
              <div className="px-4 py-3 bg-slate-50/80 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">
                  Total ({filteredPayroll.length})
                </span>
                <span className="font-semibold tabular-nums text-teal-800">
                  {formatRupiah(filteredTotals.net)}
                </span>
              </div>
            </div>

            {/* Desktop data grid */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-5">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Karyawan <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Departemen</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('present')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                      >
                        Hadir <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">Uang Makan</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('overtime')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                      >
                        Lembur <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">Potongan</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('netPay')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                      >
                        Gaji Bersih <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-5 text-right">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredPayroll.map((row) => (
                    <tr key={row.employee.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900 whitespace-nowrap">
                          {row.employee.name}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                          {row.employee.nikKaryawan} · {row.employee.position}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {row.employee.department}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        {row.totalDaysPresent + row.totalDaysUnderHours} hr
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600 whitespace-nowrap">
                        {formatRupiah(row.mealAllowanceTotal)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                        {row.totalOvertimeHours > 0 ? (
                          <span className="font-medium text-teal-700">
                            {row.totalOvertimeHours} jam
                          </span>
                        ) : row.pendingOvertimeHours > 0 ? (
                          <span className="text-xs font-medium text-amber-700">
                            {row.pendingOvertimeHours}j ACC
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                        {row.totalDeduction > 0 ? (
                          <span className="text-rose-700">
                            - {formatRupiah(row.totalDeduction)}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(row.netPay)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenPayslip(row)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50/70 text-[12px] font-semibold">
                    <td colSpan={3} className="py-3 px-5 text-slate-600">
                      Total ({filteredPayroll.length} karyawan)
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-800 whitespace-nowrap">
                      {formatRupiah(filteredTotals.meal)}
                    </td>
                    <td className="py-3 px-3" />
                    <td className="py-3 px-3 text-right tabular-nums text-rose-700 whitespace-nowrap">
                      {filteredTotals.deduction > 0
                        ? `- ${formatRupiah(filteredTotals.deduction)}`
                        : '-'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-teal-800 whitespace-nowrap">
                      {formatRupiah(filteredTotals.net)}
                    </td>
                    <td className="py-3 px-5" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
