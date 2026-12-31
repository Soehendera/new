import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Printer,
  CalendarDays,
  Wallet,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Clock,
  MessageSquareWarning,
  CalendarOff,
} from 'lucide-react';
import {
  ApprovalStatus,
  AttendanceComplaint,
  AttendanceStatus,
  CompanySettings,
  ComplaintCategory,
  ComputedAttendanceRow,
  Employee,
  KasbonRequest,
  LeaveRequest,
  LeaveType,
  MealReason,
  PayrollRow,
} from '../../types/hris';
import {
  DAY_NAMES_ID,
  MONTH_NAMES_ID,
  formatDateId,
  formatDateWithDayId,
  formatPeriodLabel,
  formatRupiah,
  getComplaintCategoryLabel,
  getDatesInPeriodRange,
  getMealReasonLabel,
  getStatusLabel,
  isDateInPeriod,
} from '../../utils/format';
import { EmployeeTab } from '../Sidebar';
import { PayslipDocument } from '../shared/PayslipModal';
import { RupiahInput } from '../shared/RupiahInput';

interface EmployeePortalProps {
  activeTab: EmployeeTab;
  period: string;
  employee: Employee;
  attendanceRows: ComputedAttendanceRow[];
  payroll: PayrollRow;
  kasbonItems: KasbonRequest[];
  leaveRequests: LeaveRequest[];
  attendanceComplaints: AttendanceComplaint[];
  settings: CompanySettings;
  onSelectTab: (tab: EmployeeTab) => void;
  onSubmitKasbon: (request: KasbonRequest) => void;
  onSubmitLeaveRequest: (request: LeaveRequest) => void;
  onSubmitComplaint: (complaint: AttendanceComplaint) => void;
  onChangePassword: (newPassword: string) => void;
  focusRequestTab?: {
    subTab: 'complaint' | 'leave';
    ts: number;
  } | null;
}

export const EmployeePortal: React.FC<EmployeePortalProps> = ({
  activeTab,
  period,
  employee,
  attendanceRows,
  payroll,
  kasbonItems,
  leaveRequests,
  attendanceComplaints,
  settings,
  onSelectTab,
  onSubmitKasbon,
  onSubmitLeaveRequest,
  onSubmitComplaint,
  onChangePassword,
  focusRequestTab,
}) => {
  const [attMode, setAttMode] = useState<'calendar' | 'table'>('calendar');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [kasbonAmount, setKasbonAmount] = useState('250000');
  const [kasbonReason, setKasbonReason] = useState('');
  const [kasbonNotice, setKasbonNotice] = useState('');

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMessage, setPassMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [requestSubTab, setRequestSubTab] = useState<'complaint' | 'leave'>('complaint');

  useEffect(() => {
    if (!focusRequestTab) return;
    setRequestSubTab(focusRequestTab.subTab);
  }, [focusRequestTab]);
  const [compDate, setCompDate] = useState(`${period}-20`);
  const [compCategory, setCompCategory] = useState<ComplaintCategory>('LUPA_PULANG');
  const [compClockIn, setCompClockIn] = useState('');
  const [compClockOut, setCompClockOut] = useState('');
  const [compOtHours, setCompOtHours] = useState('1');
  const [compReason, setCompReason] = useState('');
  const [compNotice, setCompNotice] = useState('');

  const [leaveType, setLeaveType] = useState<LeaveType>('SAKIT');
  const [leaveStart, setLeaveStart] = useState(`${period}-28`);
  const [leaveEnd, setLeaveEnd] = useState(`${period}-28`);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState('');

  const totalWorkedDays = payroll.totalDaysPresent + payroll.totalDaysUnderHours;

  const isCrossMonth = Boolean(settings.payrollCutoffEndDay && settings.payrollCutoffEndDay > 0);
  const calendarDays = useMemo(() => {
    const days = getDatesInPeriodRange(period, settings.payrollCutoffEndDay);
    const byDate = new Map<string, ComputedAttendanceRow>();
    attendanceRows.forEach((r) => byDate.set(r.date, r));
    return {
      firstWeekday: days.length
        ? new Date(
            Number(days[0].slice(0, 4)),
            Number(days[0].slice(5, 7)) - 1,
            Number(days[0].slice(8, 10)),
          ).getDay()
        : 0,
      items: days.map((date) => ({
        date,
        dayNum: Number(date.slice(8, 10)),
        monthShort: MONTH_NAMES_ID[Number(date.slice(5, 7)) - 1]?.slice(0, 3) ?? '',
        record: byDate.get(date) ?? null,
      })),
    };
  }, [period, attendanceRows, settings.payrollCutoffEndDay]);

  const activeDate = useMemo(() => {
    if (selectedDate && isDateInPeriod(selectedDate, period, settings.payrollCutoffEndDay)) {
      return selectedDate;
    }
    const latestWithClock = attendanceRows.find((r) => Boolean(r.clockIn));
    return latestWithClock?.date ?? attendanceRows[0]?.date ?? `${period}-01`;
  }, [selectedDate, period, attendanceRows, settings.payrollCutoffEndDay]);

  const selectedRecord = useMemo(
    () => attendanceRows.find((r) => r.date === activeDate) ?? null,
    [attendanceRows, activeDate],
  );

  const statusTextClass = (status: AttendanceStatus) => {
    switch (status) {
      case AttendanceStatus.PRESENT:
        return 'text-emerald-700';
      case AttendanceStatus.UNDER_HOURS:
        return 'text-amber-700';
      case AttendanceStatus.PERMIT:
        return 'text-sky-700';
      case AttendanceStatus.SICK:
        return 'text-violet-700';
      case AttendanceStatus.LEAVE:
        return 'text-teal-700';
      case AttendanceStatus.ABSENT:
        return 'text-rose-700';
      case AttendanceStatus.OFF:
        return 'text-slate-500';
    }
  };

  const openComplaintForDate = (dateStr: string) => {
    setCompDate(dateStr);
    const existing = attendanceRows.find((r) => r.date === dateStr);
    if (existing) {
      setCompClockIn(existing.clockIn || '');
      setCompClockOut(existing.clockOut || '');
      setCompCategory(!existing.clockOut && existing.clockIn ? 'LUPA_PULANG' : 'SALAH_JAM');
    } else {
      setCompClockIn('');
      setCompClockOut('');
      setCompCategory('LUPA_MASUK');
    }
    setRequestSubTab('complaint');
    onSelectTab('requests');
  };

  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compDate || !compReason.trim()) return;
    onSubmitComplaint({
      id: `KMP-${Date.now().toString().slice(-6)}`,
      employeeId: employee.id,
      date: compDate,
      category: compCategory,
      requestedClockIn:
        compCategory === 'LUPA_MASUK' || compCategory === 'SALAH_JAM'
          ? compClockIn.trim() || undefined
          : undefined,
      requestedClockOut:
        compCategory === 'LUPA_PULANG' || compCategory === 'SALAH_JAM'
          ? compClockOut.trim() || undefined
          : undefined,
      requestedOvertimeHours:
        compCategory === 'LEMBUR' ? Math.max(0.5, Number(compOtHours) || 0) : undefined,
      reason: compReason.trim(),
      status: ApprovalStatus.PENDING,
      requestDate: new Date().toISOString().slice(0, 10),
    });
    setCompReason('');
    setCompClockIn('');
    setCompClockOut('');
    setCompOtHours('1');
    setCompNotice('Komplain absen berhasil dikirim ke Admin HR untuk diverifikasi.');
    setTimeout(() => setCompNotice(''), 4500);
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason.trim()) return;
    const end = leaveEnd < leaveStart ? leaveStart : leaveEnd;
    onSubmitLeaveRequest({
      id: `IZN-${Date.now().toString().slice(-6)}`,
      employeeId: employee.id,
      type: leaveType,
      startDate: leaveStart,
      endDate: end,
      reason: leaveReason.trim(),
      status: ApprovalStatus.PENDING,
      requestDate: new Date().toISOString().slice(0, 10),
    });
    setLeaveReason('');
    setLeaveNotice(`Pengajuan ${leaveType} berhasil dikirim ke Admin HR.`);
    setTimeout(() => setLeaveNotice(''), 4500);
  };

  const handleKasbonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Number(kasbonAmount.replace(/[^\d]/g, '')) || 0);
    if (numeric <= 0 || !kasbonReason.trim()) return;
    onSubmitKasbon({
      id: `KSB-${Date.now().toString().slice(-6)}`,
      employeeId: employee.id,
      period,
      requestDate: new Date().toISOString().slice(0, 10),
      amount: numeric,
      reason: kasbonReason.trim(),
      type: 'KASBON',
      status: ApprovalStatus.PENDING,
    });
    setKasbonReason('');
    setKasbonAmount('250000');
    setKasbonNotice('Pengajuan kasbon berhasil dikirim ke Admin HR.');
    setTimeout(() => setKasbonNotice(''), 4000);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (oldPass !== employee.password) {
      setPassMessage({ ok: false, text: 'Password lama tidak sesuai.' });
      return;
    }
    if (newPass.trim().length < 4) {
      setPassMessage({ ok: false, text: 'Password baru minimal 4 karakter.' });
      return;
    }
    if (newPass !== confirmPass) {
      setPassMessage({ ok: false, text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    onChangePassword(newPass.trim());
    setOldPass('');
    setNewPass('');
    setConfirmPass('');
    setPassMessage({ ok: true, text: 'Password akun Anda berhasil diperbarui.' });
    setTimeout(() => setPassMessage(null), 4000);
  };

  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-6">
          <div>
            <p className="text-xs font-medium text-teal-700">Portal Pribadi Karyawan</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Selamat datang, {employee.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              NIK <span className="font-mono font-medium text-slate-700">{employee.nikKaryawan}</span> ·{' '}
              {employee.position} · {employee.department} · OFF: {DAY_NAMES_ID[employee.offDay]}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('payslip')}
              className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Unduh Slip Gaji PDF
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('requests')}
              className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
            >
              <MessageSquareWarning className="w-4 h-4 text-amber-600" />
              Izin &amp; Komplain
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('kasbon')}
              className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 text-slate-600" />
              Ajukan Kasbon
            </button>
          </div>
        </div>

        {/* Employee KPI row */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Total Kehadiran</p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {totalWorkedDays} hari
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums">
              {payroll.totalWorkHours.toFixed(1)} jam · {payroll.totalDaysUnderHours} krg jam
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Lembur Disetujui</p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-teal-800">
              {payroll.totalOvertimeHours} jam
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums">
              {formatRupiah(payroll.overtimePayTotal)}
              {payroll.pendingOvertimeHours > 0 && (
                <span className="ml-1.5 text-amber-700 font-sans">
                  · {payroll.pendingOvertimeHours}j mng
                </span>
              )}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Uang Makan (Terpisah)</p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(payroll.mealAllowanceTotal)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums">
              {payroll.totalMealDays} hr × {formatRupiah(settings.mealAllowanceRate)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Estimasi Gaji Bersih</p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(payroll.netPay)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
              {payroll.totalDaysOff} OFF · {payroll.totalDaysAbsent} alpa
            </p>
          </div>
        </div>

        {/* Recent 7-day attendance */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Riwayat Absensi Terbaru
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jam masuk, pulang, durasi kerja, dan lembur pribadi Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('attendance')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Rekap Lengkap
            </button>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-slate-100 sm:hidden">
            {attendanceRows.slice(0, 7).map((row) => (
              <div key={row.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-800">
                    {formatDateWithDayId(row.date)}
                  </span>
                  <span className={`text-xs font-semibold ${statusTextClass(row.status)}`}>
                    {getStatusLabel(row.status)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-500">Masuk</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900">
                      {row.clockIn || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Pulang</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900">
                      {row.clockOut || '-'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Lembur</p>
                    <p
                      className={`font-mono tabular-nums font-semibold ${
                        row.overtimeHours > 0
                          ? row.overtimeStatus === ApprovalStatus.APPROVED
                            ? 'text-teal-700'
                            : row.overtimeStatus === ApprovalStatus.REJECTED
                            ? 'text-slate-400 line-through'
                            : 'text-amber-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {row.overtimeHours > 0 ? `${row.overtimeHours} jam` : '-'}
                    </p>
                    {row.overtimeHours > 0 && (
                      <p
                        className={`text-[10px] font-medium ${
                          row.overtimeStatus === ApprovalStatus.APPROVED
                            ? 'text-emerald-700'
                            : row.overtimeStatus === ApprovalStatus.REJECTED
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {row.overtimeStatus === ApprovalStatus.APPROVED
                          ? 'Disetujui'
                          : row.overtimeStatus === ApprovalStatus.REJECTED
                          ? 'Ditolak'
                          : 'Menunggu Admin'}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums pt-1 border-t border-slate-100">
                  <span>
                    {row.workHours > 0 ? `${row.workHours.toFixed(1)} / ${row.requiredHours.toFixed(1)} jam` : 'Tidak bekerja'}
                    {row.shortMinutes > 0 ? ` (-${row.shortMinutes} mnt)` : ''}
                  </span>
                  <span>
                    {row.mealAllowance > 0 ? `Makan ${formatRupiah(row.mealAllowance)}` : 'Tanpa uang makan'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Tanggal</th>
                  <th className="py-2.5 px-3 text-right">Masuk</th>
                  <th className="py-2.5 px-3 text-right">Pulang</th>
                  <th className="py-2.5 px-3 text-right">Jam Kerja</th>
                  <th className="py-2.5 px-3 text-right">Lembur</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Uang Makan</th>
                  <th className="py-2.5 px-6 text-right">Upah Harian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceRows.slice(0, 7).map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 px-6 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {formatDateWithDayId(row.date)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.clockIn || '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.clockOut || '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.workHours > 0 ? `${row.workHours.toFixed(1)} jam` : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                      {row.overtimeHours > 0 ? (
                        <div>
                          <span
                            className={
                              row.overtimeStatus === ApprovalStatus.APPROVED
                                ? 'text-teal-700'
                                : row.overtimeStatus === ApprovalStatus.REJECTED
                                ? 'text-slate-400 line-through'
                                : 'text-amber-700'
                            }
                          >
                            {row.overtimeHours} jam
                          </span>
                          <p
                            className={`text-[10px] font-sans font-medium ${
                              row.overtimeStatus === ApprovalStatus.APPROVED
                                ? 'text-emerald-700'
                                : row.overtimeStatus === ApprovalStatus.REJECTED
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {row.overtimeStatus === ApprovalStatus.APPROVED
                              ? 'Disetujui'
                              : row.overtimeStatus === ApprovalStatus.REJECTED
                              ? 'Ditolak'
                              : 'Menunggu Admin'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextClass(row.status)}`}>
                      {getStatusLabel(row.status)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.mealAllowance > 0 ? formatRupiah(row.mealAllowance) : '-'}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {row.dailyWageEarned > 0 ? formatRupiah(row.dailyWageEarned) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
          <span>
            Akses akun ini terkunci khusus untuk NIK Karyawan{' '}
            <strong className="font-mono text-slate-700">{employee.nikKaryawan}</strong>. Anda tidak
            dapat melihat absensi atau slip gaji karyawan lain.
          </span>
        </div>
      </div>
    );
  }

  if (activeTab === 'attendance') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setAttMode('calendar')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                attMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kalender Kerja &amp; OFF
            </button>
            <button
              type="button"
              onClick={() => setAttMode('table')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                attMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tabel Riwayat Absensi
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Periode {formatPeriodLabel(period)} · Target:{' '}
            <strong className="text-slate-700">
              {settings.workHoursRegular} jam (Jum {settings.workHoursFriday} jam)
            </strong>{' '}
            · OFF: <strong className="text-slate-700">{DAY_NAMES_ID[employee.offDay]}</strong>
          </p>
        </div>

        {/* Period attendance & overtime summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-slate-200 rounded-xl p-4 text-xs">
          <div>
            <p className="text-slate-500">Jam Aktual / Target</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
              {payroll.totalWorkHours.toFixed(1)} / {payroll.totalRequiredHours.toFixed(1)} jam
            </p>
          </div>
          <div>
            <p className="text-slate-500">Lembur Disetujui Admin</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-teal-700">
              {payroll.totalOvertimeHours} jam ({formatRupiah(payroll.overtimePayTotal)})
            </p>
            {payroll.pendingOvertimeHours > 0 && (
              <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                {payroll.pendingOvertimeHours} jam menunggu persetujuan
              </p>
            )}
          </div>
          <div>
            <p className="text-slate-500">Kurang Jam</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-amber-700">
              {payroll.totalDaysUnderHours} hr ({payroll.totalShortMinutes} mnt)
            </p>
          </div>
          <div>
            <p className="text-slate-500">Hari OFF / Tidak Hadir</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
              {payroll.totalDaysOff} OFF · {payroll.totalDaysAbsent} alpa
            </p>
          </div>
        </div>

        {attMode === 'calendar' ? (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-5">
              <div className="flex items-center justify-between gap-2 px-1 pb-2.5 text-[11px] sm:text-xs text-slate-500">
                <span>Ketuk tanggal untuk melihat jam masuk, pulang &amp; lembur.</span>
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2 text-center text-[11px] sm:text-xs font-medium text-slate-500">
                {DAY_NAMES_ID.map((d) => (
                  <div key={d} className="py-1">
                    <span className="sm:hidden">{d.slice(0, 2)}</span>
                    <span className="hidden sm:inline">{d.slice(0, 3)}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {Array.from({ length: calendarDays.firstWeekday }).map((_, i) => (
                  <div key={`pad-${i}`} className="min-h-[58px] sm:min-h-[84px]" />
                ))}
                {calendarDays.items.map(({ date, dayNum, monthShort, record }) => {
                  const isOff = record?.status === AttendanceStatus.OFF;
                  const isAbsent = record?.status === AttendanceStatus.ABSENT;
                  const isUnder = record?.status === AttendanceStatus.UNDER_HOURS;
                  const isPermit = record?.status === AttendanceStatus.PERMIT;
                  const isSick = record?.status === AttendanceStatus.SICK;
                  const isLeave = record?.status === AttendanceStatus.LEAVE;
                  const hasMeal = Boolean(record && record.mealReason !== MealReason.NONE);
                  const hasOvertime = Boolean(record && record.overtimeHours > 0);
                  const isSelected = date === activeDate;
                  const cellClass = !record
                    ? 'bg-slate-50/50 border-slate-100 text-slate-400'
                    : isOff
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : isAbsent
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : isSick
                    ? 'bg-violet-50 border-violet-200 text-violet-800'
                    : isLeave
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : isPermit
                    ? 'bg-sky-50 border-sky-200 text-sky-800'
                    : isUnder
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-900';
                  const shortMobileCode = !record
                    ? '-'
                    : isOff
                    ? 'OFF'
                    : isAbsent
                    ? 'Abs'
                    : isSick
                    ? 'Skt'
                    : isLeave
                    ? 'Cti'
                    : isPermit
                    ? 'Izn'
                    : isUnder
                    ? 'Krg'
                    : 'H';
                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() => setSelectedDate(date)}
                      aria-pressed={isSelected}
                      className={`min-h-[58px] sm:min-h-[84px] p-1.5 sm:p-2 rounded-lg border text-left text-xs flex flex-col justify-between transition-all ${cellClass} ${
                        isSelected ? 'ring-2 ring-teal-600 border-teal-600' : 'hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full">
                        <span className="font-mono tabular-nums font-semibold text-[11px] sm:text-xs leading-none">
                          {dayNum}
                          {isCrossMonth && (
                            <span className="hidden sm:inline ml-0.5 text-[9px] font-sans font-normal text-slate-400">
                              {monthShort}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {hasOvertime && (
                            <span
                              className="font-mono tabular-nums text-[9px] sm:text-[10px] font-semibold text-teal-800"
                              title={`Lembur ${record?.overtimeHours} jam`}
                            >
                              +{record?.overtimeHours}j
                            </span>
                          )}
                          {hasMeal && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                              title="Dapat uang makan"
                              aria-label="Dapat uang makan"
                            />
                          )}
                        </span>
                      </div>
                      {record ? (
                        <div className="mt-1 space-y-0.5 w-full">
                          <p className="sm:hidden text-[10px] font-semibold leading-none">
                            {shortMobileCode}
                          </p>
                          <p className="hidden sm:block text-[11px] font-medium truncate">
                            {getStatusLabel(record.status)}
                          </p>
                          {record.clockIn && (
                            <p className="hidden sm:block text-[10px] font-mono tabular-nums opacity-85 truncate">
                              {record.clockIn}–{record.clockOut || '-'}
                            </p>
                          )}
                          {record.clockIn && (
                            <p className="hidden sm:block text-[10px] font-mono tabular-nums text-slate-500 truncate">
                              {record.workHours.toFixed(1)} jam
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px]">-</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span className="sm:hidden">H: Hadir · Krg: Kurang Jam · Abs: Tidak Hadir</span>
                <span className="font-mono text-teal-800 font-medium">+1.5j: Lembur</span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                  Dapat Uang Makan
                </span>
              </div>
            </div>

            {/* Selected date detail panel (works great on Android & desktop!) */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-teal-700 shrink-0" />
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                    Detail Kehadiran — {formatDateWithDayId(activeDate)}
                  </h3>
                </div>
                <div className="flex items-center gap-2.5">
                  {selectedRecord ? (
                    <span className={`text-xs font-semibold ${statusTextClass(selectedRecord.status)}`}>
                      {getStatusLabel(selectedRecord.status)}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Belum ada data</span>
                  )}
                  <button
                    type="button"
                    onClick={() => openComplaintForDate(activeDate)}
                    className="px-2.5 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <MessageSquareWarning className="w-3.5 h-3.5" />
                    Komplain Tanggal Ini
                  </button>
                </div>
              </div>

              {selectedRecord ? (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Jam Masuk</p>
                    <p className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                      {selectedRecord.clockIn || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Jam Pulang</p>
                    <p className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                      {selectedRecord.clockOut || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Aktual / Target</p>
                    <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {selectedRecord.workHours > 0
                        ? `${selectedRecord.workHours.toFixed(1)} / ${selectedRecord.requiredHours.toFixed(1)} jam`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Lembur</p>
                    <p
                      className={`mt-1 font-mono tabular-nums text-sm font-semibold ${
                        selectedRecord.overtimeHours > 0
                          ? selectedRecord.overtimeStatus === ApprovalStatus.APPROVED
                            ? 'text-teal-700'
                            : selectedRecord.overtimeStatus === ApprovalStatus.REJECTED
                            ? 'text-slate-400 line-through'
                            : 'text-amber-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {selectedRecord.overtimeHours > 0
                        ? `${selectedRecord.overtimeHours} jam`
                        : '0 jam'}
                    </p>
                    {selectedRecord.overtimeHours > 0 && (
                      <p
                        className={`text-[11px] font-medium ${
                          selectedRecord.overtimeStatus === ApprovalStatus.APPROVED
                            ? 'text-emerald-700'
                            : selectedRecord.overtimeStatus === ApprovalStatus.REJECTED
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {selectedRecord.overtimeStatus === ApprovalStatus.APPROVED
                          ? `Disetujui · ${formatRupiah(selectedRecord.overtimePay)}`
                          : selectedRecord.overtimeStatus === ApprovalStatus.REJECTED
                          ? 'Ditolak (Rp 0)'
                          : 'Menunggu persetujuan Admin'}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-slate-500">Uang Makan</p>
                    <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {selectedRecord.mealAllowance > 0
                        ? formatRupiah(selectedRecord.mealAllowance)
                        : '-'}
                    </p>
                    {selectedRecord.mealReason !== MealReason.NONE && (
                      <p className="text-[11px] text-slate-500">
                        {getMealReasonLabel(selectedRecord.mealReason)}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-slate-500">Upah Harian</p>
                    <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {selectedRecord.dailyWageEarned > 0
                        ? formatRupiah(selectedRecord.dailyWageEarned)
                        : '-'}
                    </p>
                    {selectedRecord.shortMinutes > 0 && (
                      <p className="text-[11px] font-mono text-amber-700">
                        Kurang {selectedRecord.shortMinutes} mnt
                      </p>
                    )}
                  </div>
                  {selectedRecord.note && (
                    <div className="col-span-2 sm:col-span-3 lg:col-span-6 pt-2 border-t border-slate-100 text-xs text-slate-600">
                      Catatan: <span className="font-medium text-slate-800">{selectedRecord.note}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Belum ada catatan fingerprint pada tanggal ini.
                </p>
              )}
            </section>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Mobile cards for full history */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {attendanceRows.map((row) => (
                <div key={row.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {formatDateWithDayId(row.date)}
                    </span>
                    <span className={`text-xs font-semibold ${statusTextClass(row.status)}`}>
                      {getStatusLabel(row.status)}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500">Masuk</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900">
                        {row.clockIn || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Pulang</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900">
                        {row.clockOut || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Aktual</p>
                      <p className="font-mono tabular-nums font-medium text-slate-800">
                        {row.workHours > 0 ? `${row.workHours.toFixed(1)}j` : '-'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Lembur</p>
                      <p
                        className={`font-mono tabular-nums font-semibold ${
                          row.overtimeHours > 0
                            ? row.overtimeStatus === ApprovalStatus.APPROVED
                              ? 'text-teal-700'
                              : row.overtimeStatus === ApprovalStatus.REJECTED
                              ? 'text-slate-400 line-through'
                              : 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.overtimeHours > 0 ? `${row.overtimeHours}j` : '-'}
                      </p>
                      {row.overtimeHours > 0 && (
                        <p
                          className={`text-[9px] font-medium ${
                            row.overtimeStatus === ApprovalStatus.APPROVED
                              ? 'text-emerald-700'
                              : row.overtimeStatus === ApprovalStatus.REJECTED
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {row.overtimeStatus === ApprovalStatus.APPROVED
                            ? 'OK'
                            : row.overtimeStatus === ApprovalStatus.REJECTED
                            ? 'Tlk'
                            : 'Mng'}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-100 font-mono tabular-nums">
                    <span>
                      {row.shortMinutes > 0
                        ? `Kurang ${row.shortMinutes} mnt`
                        : row.mealAllowance > 0
                        ? `Makan ${formatRupiah(row.mealAllowance)}`
                        : 'Normal'}
                    </span>
                    <span className="text-slate-800 font-medium">
                      {row.dailyWageEarned > 0 ? formatRupiah(row.dailyWageEarned) : '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Hari &amp; Tanggal</th>
                    <th className="py-3 px-3 text-right">Jam Masuk</th>
                    <th className="py-3 px-3 text-right">Jam Pulang</th>
                    <th className="py-3 px-3 text-right">Target / Aktual</th>
                    <th className="py-3 px-3 text-right">Lembur</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Kurang Jam</th>
                    <th className="py-3 px-3">Uang Makan</th>
                    <th className="py-3 px-4 text-right">Upah Harian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendanceRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {formatDateWithDayId(row.date)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {row.clockIn || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {row.clockOut || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {row.workHours > 0
                          ? `${row.requiredHours.toFixed(1)} / ${row.workHours.toFixed(1)} jam`
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.overtimeHours > 0 ? (
                          <div>
                            <span
                              className={`font-semibold ${
                                row.overtimeStatus === ApprovalStatus.APPROVED
                                  ? 'text-teal-700'
                                  : row.overtimeStatus === ApprovalStatus.REJECTED
                                  ? 'text-slate-400 line-through'
                                  : 'text-amber-700'
                              }`}
                            >
                              {row.overtimeHours} jam
                            </span>
                            <p
                              className={`text-[10px] font-sans font-medium ${
                                row.overtimeStatus === ApprovalStatus.APPROVED
                                  ? 'text-emerald-700'
                                  : row.overtimeStatus === ApprovalStatus.REJECTED
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {row.overtimeStatus === ApprovalStatus.APPROVED
                                ? 'Disetujui'
                                : row.overtimeStatus === ApprovalStatus.REJECTED
                                ? 'Ditolak'
                                : 'Menunggu Admin'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${statusTextClass(row.status)}`}>
                        {getStatusLabel(row.status)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {row.shortMinutes > 0 ? (
                          <span className="text-amber-700">-{row.shortMinutes} mnt</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {row.mealAllowance > 0
                          ? `${formatRupiah(row.mealAllowance)} (${getMealReasonLabel(row.mealReason)})`
                          : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {row.dailyWageEarned > 0 ? formatRupiah(row.dailyWageEarned) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'requests') {
    const pendingComp = attendanceComplaints.filter((c) => c.status === ApprovalStatus.PENDING).length;
    const pendingLeave = leaveRequests.filter((l) => l.status === ApprovalStatus.PENDING).length;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setRequestSubTab('complaint')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                requestSubTab === 'complaint'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquareWarning className="w-3.5 h-3.5" />
              <span>Komplain Absen &amp; Lembur</span>
              {pendingComp > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-100 text-amber-800 leading-none">
                  {pendingComp}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setRequestSubTab('leave')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                requestSubTab === 'leave'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span>Izin / Sakit / Cuti</span>
              {pendingLeave > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-100 text-amber-800 leading-none">
                  {pendingLeave}
                </span>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Pengajuan yang disetujui Admin otomatis memperbarui absensi &amp; slip gaji Anda.
          </p>
        </div>

        {requestSubTab === 'complaint' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleComplaintSubmit}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">Ajukan Komplain Absen</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gunakan bila lupa scan fingerprint, salah jam masuk/pulang, atau ada lembur yang belum tercatat.
                </p>
              </div>

              {compNotice && (
                <div className="px-3.5 py-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{compNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={compDate}
                    onChange={(e) => setCompDate(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Komplain</label>
                  <select
                    value={compCategory}
                    onChange={(e) => setCompCategory(e.target.value as ComplaintCategory)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  >
                    <option value="LUPA_MASUK">Lupa Absen Masuk</option>
                    <option value="LUPA_PULANG">Lupa Absen Pulang</option>
                    <option value="SALAH_JAM">Koreksi Jam Kerja</option>
                    <option value="LEMBUR">Pengajuan Lembur</option>
                    <option value="LAINNYA">Lainnya</option>
                  </select>
                </div>
              </div>

              {(compCategory === 'LUPA_MASUK' || compCategory === 'SALAH_JAM') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jam Masuk Sebenarnya
                  </label>
                  <input
                    type="time"
                    value={compClockIn}
                    onChange={(e) => setCompClockIn(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              )}

              {(compCategory === 'LUPA_PULANG' || compCategory === 'SALAH_JAM') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jam Pulang Sebenarnya
                  </label>
                  <input
                    type="time"
                    value={compClockOut}
                    onChange={(e) => setCompClockOut(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              )}

              {compCategory === 'LEMBUR' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tambahan Jam Lembur
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    max="12"
                    step="0.5"
                    value={compOtHours}
                    onChange={(e) => setCompOtHours(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Penjelasan / Alasan
                </label>
                <textarea
                  required
                  rows={3}
                  value={compReason}
                  onChange={(e) => setCompReason(e.target.value)}
                  placeholder="Contoh: Lupa scan pulang karena mesin mati / lembur packing kirim..."
                  className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                Kirim Komplain ke Admin
              </button>
            </form>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">Riwayat Komplain Saya</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {attendanceComplaints.map((c) => (
                  <div key={c.id} className="p-4 sm:px-5 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {getComplaintCategoryLabel(c.category)}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            · {formatDateWithDayId(c.date)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{c.reason}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] font-mono text-teal-800 mt-1">
                          {c.requestedClockIn && <span>Masuk: {c.requestedClockIn}</span>}
                          {c.requestedClockOut && <span>Pulang: {c.requestedClockOut}</span>}
                          {c.requestedOvertimeHours && (
                            <span>Lembur: +{c.requestedOvertimeHours} jam</span>
                          )}
                        </div>
                        {c.adminNote && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Catatan Admin: <strong className="text-slate-700">{c.adminNote}</strong>
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          c.status === ApprovalStatus.APPROVED
                            ? 'text-emerald-700'
                            : c.status === ApprovalStatus.REJECTED
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {c.status === ApprovalStatus.APPROVED
                          ? 'Disetujui'
                          : c.status === ApprovalStatus.REJECTED
                          ? 'Ditolak'
                          : 'Menunggu Admin'}
                      </span>
                    </div>
                  </div>
                ))}
                {attendanceComplaints.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Belum ada riwayat komplain absen.
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleLeaveSubmit}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Ajukan Izin, Sakit, atau Cuti
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong>Sakit &amp; Cuti</strong> tetap menerima upah harian 100% (tanpa uang makan/lembur). <strong>Izin</strong> tidak menerima upah harian.
                </p>
              </div>

              {leaveNotice && (
                <div className="px-3.5 py-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{leaveNotice}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis Pengajuan
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                >
                  <option value="SAKIT">Sakit (Upah harian 100%)</option>
                  <option value="CUTI">Cuti (Upah harian 100%)</option>
                  <option value="IZIN">Izin Pribadi (Tanpa upah harian)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveStart}
                    onChange={(e) => {
                      setLeaveStart(e.target.value);
                      if (leaveEnd < e.target.value) setLeaveEnd(e.target.value);
                    }}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    required
                    min={leaveStart}
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alasan</label>
                <textarea
                  required
                  rows={3}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Tuliskan keterangan sakit, cuti, atau izin..."
                  className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                Kirim Pengajuan
              </button>
            </form>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Riwayat Izin / Sakit / Cuti Saya
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((l) => (
                  <div key={l.id} className="p-4 sm:px-5 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {l.type}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            · {formatDateId(l.startDate)}
                            {l.endDate !== l.startDate ? ` s.d. ${formatDateId(l.endDate)}` : ''}
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{l.reason}</p>
                        {l.adminNote && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Catatan Admin: <strong className="text-slate-700">{l.adminNote}</strong>
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          l.status === ApprovalStatus.APPROVED
                            ? 'text-emerald-700'
                            : l.status === ApprovalStatus.REJECTED
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {l.status === ApprovalStatus.APPROVED
                          ? 'Disetujui'
                          : l.status === ApprovalStatus.REJECTED
                          ? 'Ditolak'
                          : 'Menunggu Admin'}
                      </span>
                    </div>
                  </div>
                ))}
                {leaveRequests.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Belum ada riwayat pengajuan izin, sakit, atau cuti.
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'payslip') {
    return (
      <div className="space-y-4 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Slip Gaji Pribadi — {formatPeriodLabel(period)}
            </h2>
            <p className="text-xs text-slate-500">
              Klik tombol di samping untuk mencetak atau menyimpan sebagai file PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Download / Cetak PDF
          </button>
        </div>

        <PayslipDocument payroll={payroll} settings={settings} />
      </div>
    );
  }

  if (activeTab === 'kasbon') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleKasbonSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ajukan Kasbon Baru</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kasbon yang disetujui HR akan otomatis terpotong pada slip gaji periode{' '}
              {formatPeriodLabel(period)}.
            </p>
          </div>

          {kasbonNotice && (
            <div className="px-3.5 py-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{kasbonNotice}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nominal Kasbon
            </label>
            <RupiahInput
              required
              value={kasbonAmount}
              onValueChange={(val) => setKasbonAmount(String(val))}
              placeholder="250.000"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Alasan Pengajuan
            </label>
            <textarea
              required
              rows={3}
              value={kasbonReason}
              onChange={(e) => setKasbonReason(e.target.value)}
              placeholder="Tuliskan keperluan pengajuan kasbon..."
              className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <button
            type="submit"
            className="w-full h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
          >
            Kirim Pengajuan Kasbon
          </button>
        </form>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Riwayat Kasbon Saya</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Tanggal</th>
                  <th className="py-2.5 px-3">Periode</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-3 text-right">Nominal</th>
                  <th className="py-2.5 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kasbonItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDateId(item.requestDate)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatPeriodLabel(item.period)}
                    </td>
                    <td className="py-3 px-3 text-slate-800">{item.reason}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </td>
                    <td className="py-3 px-6 text-right text-xs font-medium whitespace-nowrap">
                      {item.status === ApprovalStatus.APPROVED && (
                        <span className="text-emerald-700">Disetujui</span>
                      )}
                      {item.status === ApprovalStatus.PENDING && (
                        <span className="text-amber-700">Menunggu</span>
                      )}
                      {item.status === ApprovalStatus.REJECTED && (
                        <span className="text-rose-700">Ditolak</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {kasbonItems.length === 0 && (
              <div className="py-10 text-center text-sm text-slate-500">
                Belum ada riwayat pengajuan kasbon.
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-5xl">
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Profil Karyawan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hubungi Admin HR jika terdapat perubahan data identitas atau nomor rekening bank.
          </p>
        </div>

        <dl className="divide-y divide-slate-100 text-sm">
          {[
            ['NIK Karyawan', employee.nikKaryawan, true],
            ['NIK KTP (16 Digit)', employee.nikKtp, true],
            ['Status PTKP', employee.ptkpStatus, true],
            ['PIN Fingerprint X105', employee.fingerprintPin, true],
            ['Nama Lengkap', employee.name, false],
            ['Jabatan', employee.position, false],
            ['Departemen', employee.department, false],
            [
              'Target Jam Kerja',
              `${settings.workHoursRegular} jam (Sen–Min) · ${settings.workHoursFriday} jam (Jumat)`,
              false,
            ],
            ['Jadwal OFF Bergilir', DAY_NAMES_ID[employee.offDay], false],
            ['Upah Harian', formatRupiah(employee.dailyWage), true],
            ['Rekening Bank', `${employee.bankName} · ${employee.bankAccount}`, true],
            ['Username Login', employee.username, true],
          ].map(([label, value, isMono]) => (
            <div key={String(label)} className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className={`text-slate-900 font-medium text-right ${isMono ? 'font-mono' : ''}`}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <form
        onSubmit={handlePasswordSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">Ganti Password</h2>
        </div>

        {passMessage && (
          <div
            className={`px-3.5 py-2.5 text-xs rounded-lg border ${
              passMessage.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {passMessage.text}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Password Lama</label>
          <input
            type="password"
            required
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Password Baru</label>
          <input
            type="password"
            required
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Konfirmasi Password Baru
          </label>
          <input
            type="password"
            required
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <button
          type="submit"
          className="w-full h-10 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
        >
          Perbarui Password
        </button>
      </form>
    </div>
  );
};
