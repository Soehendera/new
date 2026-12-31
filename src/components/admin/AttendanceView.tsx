import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Upload,
  FileSpreadsheet,
  Download,
  Plus,
  X,
  AlertCircle,
  CheckCircle2,
  Pencil,
  Cloud,
} from 'lucide-react';
import { CloudFingerprintPanel } from './CloudFingerprintPanel';
import {
  ApprovalStatus,
  AttendanceComplaint,
  AttendanceRecord,
  AttendanceStatus,
  CompanySettings,
  ComputedAttendanceRow,
  Employee,
  LeaveRequest,
  ParsedX105Row,
  PayrollRow,
} from '../../types/hris';
import {
  calculateWorkHours,
  downloadSampleX105File,
  exportAttendanceExcel,
  formatDateId,
  formatDateWithDayId,
  formatRupiah,
  getComplaintCategoryLabel,
  getMealReasonLabel,
  getRequiredHoursForDate,
  getStatusLabel,
  parseX105FileContent,
} from '../../utils/format';

interface AttendanceViewProps {
  period: string;
  employees: Employee[];
  attendanceRows: ComputedAttendanceRow[];
  payrollRows: PayrollRow[];
  leaveRequests?: LeaveRequest[];
  attendanceComplaints?: AttendanceComplaint[];
  settings: CompanySettings;
  isPeriodLocked?: boolean;
  onUpsertAttendance: (records: AttendanceRecord[]) => void;
  onUpdateOvertimeStatus?: (recordId: string, status: ApprovalStatus) => void;
  onApproveAllOvertime?: (
    period: string,
    status: ApprovalStatus,
    cutoffEndDay?: number,
    recordIds?: string[],
  ) => void;
  onUpdateLeaveRequestStatus?: (id: string, status: ApprovalStatus, adminNote?: string) => void;
  onUpdateComplaintStatus?: (id: string, status: ApprovalStatus, adminNote?: string) => void;
  focusRequest?: {
    subView: 'summary' | 'daily' | 'overtime' | 'requests' | 'cloud';
    requestTab?: 'complaints' | 'leaves';
    ts: number;
  } | null;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  period,
  employees,
  attendanceRows,
  payrollRows,
  leaveRequests = [],
  attendanceComplaints = [],
  settings,
  isPeriodLocked = false,
  onUpsertAttendance,
  onUpdateOvertimeStatus,
  onApproveAllOvertime,
  onUpdateLeaveRequestStatus,
  onUpdateComplaintStatus,
  focusRequest,
}) => {
  const [subView, setSubView] = useState<'summary' | 'daily' | 'overtime' | 'requests' | 'cloud'>('summary');
  const [requestFilterTab, setRequestFilterTab] = useState<'complaints' | 'leaves'>('complaints');
  const [reviewNote, setReviewNote] = useState('');

  useEffect(() => {
    if (!focusRequest) return;
    setSubView(focusRequest.subView);
    if (focusRequest.requestTab) {
      setRequestFilterTab(focusRequest.requestTab);
    }
  }, [focusRequest]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [otStatusFilter, setOtStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [otDateFilter, setOtDateFilter] = useState<string>('ALL');
  const [showX105Modal, setShowX105Modal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [feedback, setFeedback] = useState('');

  // X105 import state
  const [x105Rows, setX105Rows] = useState<ParsedX105Row[]>([]);
  const [x105FileName, setX105FileName] = useState('');

  // Manual attendance form (no shifts — pure duration check!)
  const [manualEmpId, setManualEmpId] = useState(employees[0]?.id ?? '');
  const [manualDate, setManualDate] = useState(`${period}-26`);
  const [manualStatus, setManualStatus] = useState<AttendanceStatus>(AttendanceStatus.PRESENT);
  const [manualIn, setManualIn] = useState('08:00');
  const [manualOut, setManualOut] = useState('17:30');
  const [manualOvertime, setManualOvertime] = useState('0');
  const [manualOvertimeStatus, setManualOvertimeStatus] = useState<ApprovalStatus>(
    ApprovalStatus.APPROVED,
  );
  const [manualNote, setManualNote] = useState('');

  const manualRequired = getRequiredHoursForDate(
    manualDate,
    settings.workHoursRegular,
    settings.workHoursFriday,
  );
  const manualDuration = calculateWorkHours(manualIn, manualOut);
  const manualExtraMins = Math.round((manualDuration - manualRequired) * 60);
  const manualAutoOvertime =
    manualExtraMins >= 30 ? Math.round((manualExtraMins / 60) * 2) / 2 : 0;

  const openNewManualModal = () => {
    setManualEmpId(employees[0]?.id ?? '');
    setManualDate(`${period}-26`);
    setManualStatus(AttendanceStatus.PRESENT);
    setManualIn('08:00');
    setManualOut('17:30');
    setManualOvertime('0');
    setManualOvertimeStatus(ApprovalStatus.PENDING);
    setManualNote('');
    setShowManualModal(true);
  };

  const openEditDailyRow = (row: ComputedAttendanceRow) => {
    setManualEmpId(row.employeeId);
    setManualDate(row.date);
    setManualStatus(
      row.status === AttendanceStatus.UNDER_HOURS ? AttendanceStatus.PRESENT : row.status,
    );
    setManualIn(row.clockIn || '08:00');
    setManualOut(row.clockOut || '17:00');
    setManualOvertime(String(row.overtimeHours || 0));
    setManualOvertimeStatus(row.overtimeStatus ?? ApprovalStatus.PENDING);
    setManualNote(row.note || '');
    setShowManualModal(true);
  };

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department))).sort(),
    [employees],
  );

  const empNikMap = useMemo(() => {
    const m = new Map<string, string>();
    employees.forEach((e) => m.set(e.id, e.nikKaryawan));
    return m;
  }, [employees]);

  const empNameMap = useMemo(() => {
    const m = new Map<string, string>();
    employees.forEach((e) => m.set(e.id, e.name));
    return m;
  }, [employees]);

  const pendingComplaintsCount = useMemo(
    () => attendanceComplaints.filter((c) => c.status === ApprovalStatus.PENDING).length,
    [attendanceComplaints],
  );
  const pendingLeavesCount = useMemo(
    () => leaveRequests.filter((l) => l.status === ApprovalStatus.PENDING).length,
    [leaveRequests],
  );
  const totalPendingRequests = pendingComplaintsCount + pendingLeavesCount;

  const filteredSummary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payrollRows.filter((row) => {
      if (deptFilter !== 'ALL' && row.employee.department !== deptFilter) return false;
      if (
        q &&
        !row.employee.name.toLowerCase().includes(q) &&
        !row.employee.nikKaryawan.toLowerCase().includes(q) &&
        !row.employee.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [payrollRows, search, deptFilter]);

  const filteredDaily = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendanceRows.filter((row) => {
      if (deptFilter !== 'ALL' && row.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      const nik = (empNikMap.get(row.employeeId) || '').toLowerCase();
      if (
        q &&
        !row.employeeName.toLowerCase().includes(q) &&
        !nik.includes(q) &&
        !row.employeeId.toLowerCase().includes(q) &&
        !row.date.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [attendanceRows, search, deptFilter, statusFilter, empNikMap]);

  const overtimeRowsAll = useMemo(
    () => attendanceRows.filter((r) => r.overtimeHours > 0),
    [attendanceRows],
  );
  const pendingOvertimeRows = useMemo(
    () => overtimeRowsAll.filter((r) => r.overtimeStatus === ApprovalStatus.PENDING),
    [overtimeRowsAll],
  );
  const totalPendingOtHours = Math.round(
    pendingOvertimeRows.reduce((s, r) => s + r.overtimeHours, 0) * 10,
  ) / 10;
  const totalApprovedOtHours = Math.round(
    overtimeRowsAll.reduce((s, r) => s + r.overtimeApprovedHours, 0) * 10,
  ) / 10;
  const totalApprovedOtPay = overtimeRowsAll.reduce((s, r) => s + r.overtimePay, 0);

  const overtimeDateOptions = useMemo(() => {
    const map = new Map<string, { total: number; pending: number }>();
    overtimeRowsAll.forEach((r) => {
      const cur = map.get(r.date) ?? { total: 0, pending: 0 };
      cur.total += 1;
      if (r.overtimeStatus === ApprovalStatus.PENDING) cur.pending += 1;
      map.set(r.date, cur);
    });
    return Array.from(map.entries())
      .map(([date, counts]) => ({ date, ...counts }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [overtimeRowsAll]);

  const filteredOvertime = useMemo(() => {
    const q = search.trim().toLowerCase();
    return overtimeRowsAll.filter((row) => {
      if (deptFilter !== 'ALL' && row.department !== deptFilter) return false;
      if (otStatusFilter !== 'ALL' && row.overtimeStatus !== otStatusFilter) return false;
      if (otDateFilter !== 'ALL' && row.date !== otDateFilter) return false;
      const nik = (empNikMap.get(row.employeeId) || '').toLowerCase();
      if (
        q &&
        !row.employeeName.toLowerCase().includes(q) &&
        !nik.includes(q) &&
        !row.employeeId.toLowerCase().includes(q) &&
        !row.date.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overtimeRowsAll, search, deptFilter, otStatusFilter, otDateFilter, empNikMap]);

  const overtimeGroupsByDate = useMemo(() => {
    const groups = new Map<
      string,
      {
        date: string;
        rows: ComputedAttendanceRow[];
        pendingRows: ComputedAttendanceRow[];
        totalHours: number;
        approvedPay: number;
      }
    >();
    filteredOvertime.forEach((row) => {
      const g = groups.get(row.date) ?? {
        date: row.date,
        rows: [],
        pendingRows: [],
        totalHours: 0,
        approvedPay: 0,
      };
      g.rows.push(row);
      if (row.overtimeStatus === ApprovalStatus.PENDING) g.pendingRows.push(row);
      g.totalHours = Math.round((g.totalHours + row.overtimeHours) * 10) / 10;
      g.approvedPay += row.overtimePay;
      groups.set(row.date, g);
    });
    return Array.from(groups.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredOvertime]);

  const visiblePendingOtRows = useMemo(
    () => filteredOvertime.filter((r) => r.overtimeStatus === ApprovalStatus.PENDING),
    [filteredOvertime],
  );

  const handleX105Upload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setX105FileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const parsed = parseX105FileContent(content, employees);
      setX105Rows(parsed);
    };
    reader.readAsText(file);
  };

  const handleCommitX105 = () => {
    const matched = x105Rows.filter((r) => r.matched && r.employeeId);
    const records: AttendanceRecord[] = matched.map((r) => ({
      id: `ATT-${r.employeeId}-${r.date}`,
      employeeId: r.employeeId!,
      date: r.date,
      clockIn: r.clockIn,
      clockOut: r.clockOut,
      status: AttendanceStatus.PRESENT,
      overtimeHours: 0,
      overtimeStatus: ApprovalStatus.PENDING,
      mealApproved: false,
      note: 'Impor X105',
    }));
    if (records.length > 0) {
      onUpsertAttendance(records);
      setFeedback(`${records.length} log fingerprint X105 berhasil diimpor & dicek target jam otomatis. Jika ada lembur, menunggu persetujuan Admin.`);
      setTimeout(() => setFeedback(''), 5000);
    }
    setShowX105Modal(false);
    setX105Rows([]);
    setX105FileName('');
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEmpId || !manualDate) return;
    const worked =
      manualStatus === AttendanceStatus.PRESENT ||
      manualStatus === AttendanceStatus.UNDER_HOURS;
    const record: AttendanceRecord = {
      id: `ATT-${manualEmpId}-${manualDate}`,
      employeeId: manualEmpId,
      date: manualDate,
      clockIn: worked ? manualIn : '',
      clockOut: worked ? manualOut : '',
      status: manualStatus,
      overtimeHours: worked ? Math.max(0, Number(manualOvertime) || 0) : 0,
      overtimeStatus: worked ? manualOvertimeStatus : undefined,
      mealApproved: false,
      note: manualNote.trim() || undefined,
    };
    onUpsertAttendance([record]);
    setShowManualModal(false);
    setFeedback(`Absensi tanggal ${formatDateId(manualDate)} berhasil disimpan.`);
    setTimeout(() => setFeedback(''), 4000);
  };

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

  const matchedCount = x105Rows.filter((r) => r.matched).length;
  const unmatchedCount = x105Rows.length - matchedCount;

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Rule clarity strip */}
      <div className="px-4 py-2.5 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          Aturan jam kerja tanpa shift:{' '}
          <strong className="font-mono text-slate-900">
            {settings.workHoursRegular} jam
          </strong>{' '}
          (Senin–Kamis, Sabtu, Minggu) ·{' '}
          <strong className="font-mono text-slate-900">
            {settings.workHoursFriday} jam
          </strong>{' '}
          (khusus hari Jumat)
        </span>
        <span className="text-slate-500">
          Toleransi: {settings.shortHourToleranceMinutes} menit
        </span>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSubView('summary')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'summary'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Bulanan
            </button>
            <button
              type="button"
              onClick={() => setSubView('daily')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log Harian Fingerprint
            </button>
            <button
              type="button"
              onClick={() => setSubView('overtime')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                subView === 'overtime'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Persetujuan Lembur</span>
              {pendingOvertimeRows.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-amber-100 text-amber-800 leading-none">
                  {pendingOvertimeRows.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubView('requests')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                subView === 'requests'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Komplain &amp; Izin</span>
              {totalPendingRequests > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-amber-100 text-amber-800 leading-none">
                  {totalPendingRequests}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubView('cloud')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                subView === 'cloud'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 text-teal-700" />
              <span>Cloud X105</span>
            </button>
          </div>

          {subView !== 'cloud' && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau NIK..."
                  className="h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700 w-56"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
              >
                <option value="ALL">Semua Departemen</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </>
          )}

          {subView === 'daily' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="ALL">Semua Status</option>
              <option value={AttendanceStatus.PRESENT}>Hadir (Cukup Jam)</option>
              <option value={AttendanceStatus.UNDER_HOURS}>Kurang Jam</option>
              <option value={AttendanceStatus.SICK}>Sakit</option>
              <option value={AttendanceStatus.LEAVE}>Cuti</option>
              <option value={AttendanceStatus.PERMIT}>Izin</option>
              <option value={AttendanceStatus.OFF}>OFF</option>
              <option value={AttendanceStatus.ABSENT}>Tidak Hadir</option>
            </select>
          )}

          {subView === 'overtime' && (
            <>
              <select
                value={otDateFilter}
                onChange={(e) => setOtDateFilter(e.target.value)}
                aria-label="Filter tanggal lembur"
                className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
              >
                <option value="ALL">Semua Tanggal ({overtimeDateOptions.length})</option>
                {overtimeDateOptions.map((opt) => (
                  <option key={opt.date} value={opt.date}>
                    {formatDateWithDayId(opt.date)}
                    {opt.pending > 0 ? ` (${opt.pending} mng)` : ' (selesai)'}
                  </option>
                ))}
              </select>
              <select
                value={otStatusFilter}
                onChange={(e) => setOtStatusFilter(e.target.value as 'ALL' | ApprovalStatus)}
                className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
              >
                <option value="ALL">Semua Status Lembur</option>
                <option value={ApprovalStatus.PENDING}>Menunggu Admin</option>
                <option value={ApprovalStatus.APPROVED}>Disetujui</option>
                <option value={ApprovalStatus.REJECTED}>Ditolak</option>
              </select>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isPeriodLocked}
            onClick={openNewManualModal}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Input Manual
          </button>
          <button
            type="button"
            disabled={isPeriodLocked}
            onClick={() => setShowX105Modal(true)}
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Impor X105
          </button>
          <button
            type="button"
            onClick={() =>
              exportAttendanceExcel(settings.companyName, period, payrollRows, attendanceRows)
            }
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Tables */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        {subView === 'summary' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                  <th className="py-3 px-4">NIK &amp; Nama Karyawan</th>
                  <th className="py-3 px-3">Dept.</th>
                  <th className="py-3 px-3 text-right">Target Jam</th>
                  <th className="py-3 px-3 text-right">Jam Aktual</th>
                  <th className="py-3 px-3 text-right">Lembur</th>
                  <th className="py-3 px-3 text-right">Hadir</th>
                  <th className="py-3 px-3 text-right">Kurang Jam</th>
                  <th className="py-3 px-3 text-right">S/C/I</th>
                  <th className="py-3 px-3 text-right">OFF</th>
                  <th className="py-3 px-3 text-right">Alpa</th>
                  <th className="py-3 px-3 text-right">Uang Makan</th>
                  <th className="py-3 px-4 text-right">Total Upah Harian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredSummary.map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{row.employee.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        NIK {row.employee.nikKaryawan} · PIN {row.employee.fingerprintPin}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {row.employee.department}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {row.totalRequiredHours.toFixed(1)} jam
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {row.totalWorkHours.toFixed(1)} jam
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {row.totalOvertimeHours > 0 ? (
                        <span className="font-semibold text-teal-700">
                          {row.totalOvertimeHours} jam
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                      {row.pendingOvertimeHours > 0 && (
                        <p className="text-[10px] font-medium text-amber-700 leading-tight">
                          +{row.pendingOvertimeHours}j mng
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium whitespace-nowrap">
                      {row.totalDaysPresent + row.totalDaysUnderHours} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                      {row.totalDaysUnderHours > 0
                        ? `${row.totalDaysUnderHours} hr (${row.totalShortMinutes} mnt)`
                        : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {row.totalDaysSick + row.totalDaysLeave + row.totalDaysPermit > 0
                        ? `${row.totalDaysSick}/${row.totalDaysLeave}/${row.totalDaysPermit}`
                        : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.totalDaysOff} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                      {row.totalDaysAbsent} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.mealAllowanceTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.baseDailyWageTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredSummary.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500">
                Tidak ada data karyawan sesuai filter.
              </div>
            )}
          </div>
        ) : subView === 'daily' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                  <th className="py-3 px-4">Hari &amp; Tanggal</th>
                  <th className="py-3 px-3">Karyawan</th>
                  <th className="py-3 px-3 text-right">Masuk</th>
                  <th className="py-3 px-3 text-right">Pulang</th>
                  <th className="py-3 px-3 text-right">Target</th>
                  <th className="py-3 px-3 text-right">Aktual</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Kurang Jam</th>
                  <th className="py-3 px-3 text-right">Lembur</th>
                  <th className="py-3 px-3">Keterangan Makan</th>
                  <th className="py-3 px-3 text-right">Uang Makan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredDaily.slice(0, 100).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {formatDateWithDayId(row.date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{row.employeeName}</span>
                      <span className="ml-2 text-[11px] text-slate-500 font-mono">
                        {empNikMap.get(row.employeeId) || row.employeeId}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.clockIn || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.clockOut || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {row.requiredHours > 0 ? `${row.requiredHours.toFixed(1)} jam` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {row.workHours > 0 ? `${row.workHours.toFixed(1)} jam` : '-'}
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
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      {row.overtimeHours > 0 ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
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
                          <div className="inline-flex items-center gap-1.5 font-sans">
                            <span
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
                                : 'Menunggu'}
                            </span>
                            {!isPeriodLocked && onUpdateOvertimeStatus && (
                              <>
                                {row.overtimeStatus !== ApprovalStatus.APPROVED && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateOvertimeStatus(row.id, ApprovalStatus.APPROVED)
                                    }
                                    className="px-1.5 py-0.5 text-[10px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded border border-teal-200/80"
                                  >
                                    ACC
                                  </button>
                                )}
                                {row.overtimeStatus !== ApprovalStatus.REJECTED && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateOvertimeStatus(row.id, ApprovalStatus.REJECTED)
                                    }
                                    className="px-1.5 py-0.5 text-[10px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded border border-rose-200/80"
                                  >
                                    Tolak
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {getMealReasonLabel(row.mealReason)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {row.mealAllowance > 0 ? formatRupiah(row.mealAllowance) : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isPeriodLocked}
                        onClick={() => openEditDailyRow(row)}
                        aria-label={`Edit absensi ${row.employeeName} ${row.date}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed rounded-md transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        {isPeriodLocked ? 'Terkunci' : 'Edit'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredDaily.length > 100 && (
              <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
                Menampilkan 100 dari {filteredDaily.length} baris log harian. Gunakan pencarian atau unduh Excel untuk data lengkap.
              </div>
            )}
            {filteredDaily.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500">
                Tidak ada log absensi sesuai filter.
              </div>
            )}
          </div>
        ) : null}

        {subView === 'overtime' && (
          <div>
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span>
                  Menunggu:{' '}
                  <strong className="font-mono text-amber-700">
                    {pendingOvertimeRows.length} log ({totalPendingOtHours} jam)
                  </strong>
                </span>
                <span>
                  Disetujui:{' '}
                  <strong className="font-mono text-emerald-700">
                    {totalApprovedOtHours} jam
                  </strong>
                </span>
                <span>
                  Upah Lembur Dibayar:{' '}
                  <strong className="font-mono text-slate-900">
                    {formatRupiah(totalApprovedOtPay)}
                  </strong>
                </span>
              </div>
              {onApproveAllOvertime && (
                <button
                  type="button"
                  disabled={isPeriodLocked || visiblePendingOtRows.length === 0}
                  onClick={() => {
                    onApproveAllOvertime(
                      period,
                      ApprovalStatus.APPROVED,
                      settings.payrollCutoffEndDay,
                      visiblePendingOtRows.map((r) => r.id),
                    );
                    setFeedback(
                      otDateFilter !== 'ALL'
                        ? `Semua lembur tanggal ${formatDateId(otDateFilter)} (${visiblePendingOtRows.length} log) disetujui.`
                        : `${visiblePendingOtRows.length} log lembur berhasil disetujui.`,
                    );
                    setTimeout(() => setFeedback(''), 4000);
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg whitespace-nowrap self-start sm:self-auto"
                >
                  {otDateFilter !== 'ALL'
                    ? `Setujui ${formatDateWithDayId(otDateFilter)} (${visiblePendingOtRows.length})`
                    : `Setujui Semua (${visiblePendingOtRows.length})`}
                </button>
              )}
            </div>

            {/* Grouped per Date */}
            <div className="divide-y divide-slate-200">
              {overtimeGroupsByDate.map((group) => (
                <div key={group.date}>
                  {/* Date group header with 1-click per-date approval */}
                  <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-sm font-semibold text-slate-900">
                        {formatDateWithDayId(group.date)}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        {group.rows.length} karyawan · {group.totalHours} jam
                      </span>
                      {group.pendingRows.length > 0 ? (
                        <span className="text-xs font-medium text-amber-700">
                          {group.pendingRows.length} menunggu
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700">
                          Selesai diproses
                        </span>
                      )}
                      {group.approvedPay > 0 && (
                        <span className="text-xs font-mono text-slate-700">
                          Dibayar: {formatRupiah(group.approvedPay)}
                        </span>
                      )}
                    </div>
                    {!isPeriodLocked && onApproveAllOvertime && group.pendingRows.length > 0 && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onApproveAllOvertime(
                              period,
                              ApprovalStatus.APPROVED,
                              settings.payrollCutoffEndDay,
                              group.pendingRows.map((r) => r.id),
                            );
                            setFeedback(
                              `${group.pendingRows.length} lembur tanggal ${formatDateId(group.date)} disetujui.`,
                            );
                            setTimeout(() => setFeedback(''), 3500);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
                        >
                          Setujui Tanggal Ini ({group.pendingRows.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onApproveAllOvertime(
                              period,
                              ApprovalStatus.REJECTED,
                              settings.payrollCutoffEndDay,
                              group.pendingRows.map((r) => r.id),
                            );
                            setFeedback(
                              `${group.pendingRows.length} lembur tanggal ${formatDateId(group.date)} ditolak.`,
                            );
                            setTimeout(() => setFeedback(''), 3500);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md whitespace-nowrap"
                        >
                          Tolak Semua
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Mobile cards for this date */}
                  <div className="divide-y divide-slate-100 sm:hidden">
                    {group.rows.map((row) => {
                      const estPay = Math.round(row.overtimeHours * settings.overtimeRatePerHour);
                      return (
                        <div key={row.id} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium text-sm text-slate-900 truncate">
                                {row.employeeName}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {row.clockIn}–{row.clockOut} · {row.workHours.toFixed(1)}/{row.requiredHours.toFixed(1)} jam
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono tabular-nums text-sm font-semibold text-teal-800">
                                {row.overtimeHours} jam
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {row.overtimeStatus === ApprovalStatus.REJECTED
                                  ? 'Rp 0'
                                  : formatRupiah(estPay)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-xs">
                            <span
                              className={`font-medium ${
                                row.overtimeStatus === ApprovalStatus.APPROVED
                                  ? 'text-emerald-700'
                                  : row.overtimeStatus === ApprovalStatus.REJECTED
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {row.overtimeStatus === ApprovalStatus.APPROVED
                                ? 'Disetujui (Dibayar)'
                                : row.overtimeStatus === ApprovalStatus.REJECTED
                                ? 'Ditolak (Rp 0)'
                                : 'Menunggu Admin'}
                            </span>
                            {!isPeriodLocked && onUpdateOvertimeStatus && (
                              <div className="flex items-center gap-3">
                                {row.overtimeStatus !== ApprovalStatus.APPROVED && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateOvertimeStatus(row.id, ApprovalStatus.APPROVED)
                                    }
                                    className="font-medium text-teal-700"
                                  >
                                    Setujui
                                  </button>
                                )}
                                {row.overtimeStatus !== ApprovalStatus.REJECTED && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateOvertimeStatus(row.id, ApprovalStatus.REJECTED)
                                    }
                                    className="font-medium text-rose-700"
                                  >
                                    Tolak
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table for this date */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <tbody className="divide-y divide-slate-100 text-[13px]">
                        {group.rows.map((row) => {
                          const estPay = Math.round(
                            row.overtimeHours * settings.overtimeRatePerHour,
                          );
                          return (
                            <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-6 whitespace-nowrap w-[28%]">
                                <span className="font-medium text-slate-900">
                                  {row.employeeName}
                                </span>
                                <span className="ml-2 text-[11px] text-slate-500 font-mono">
                                  {empNikMap.get(row.employeeId) || row.employeeId}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {row.clockIn || '-'} – {row.clockOut || '-'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                {row.requiredHours.toFixed(1)} / {row.workHours.toFixed(1)} jam
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                                {row.overtimeHours} jam
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                {row.overtimeStatus === ApprovalStatus.REJECTED ? (
                                  <span className="text-slate-400">Rp 0</span>
                                ) : (
                                  formatRupiah(estPay)
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-xs font-medium whitespace-nowrap w-28">
                                {row.overtimeStatus === ApprovalStatus.APPROVED && (
                                  <span className="text-emerald-700">Disetujui</span>
                                )}
                                {row.overtimeStatus === ApprovalStatus.PENDING && (
                                  <span className="text-amber-700">Menunggu</span>
                                )}
                                {row.overtimeStatus === ApprovalStatus.REJECTED && (
                                  <span className="text-rose-700">Ditolak</span>
                                )}
                              </td>
                              <td className="py-2.5 px-6 text-right whitespace-nowrap space-x-2 w-40">
                                {isPeriodLocked ? (
                                  <span className="text-xs text-slate-400">Terkunci</span>
                                ) : (
                                  onUpdateOvertimeStatus && (
                                    <>
                                      {row.overtimeStatus !== ApprovalStatus.APPROVED && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onUpdateOvertimeStatus(row.id, ApprovalStatus.APPROVED)
                                          }
                                          className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                                        >
                                          Setujui
                                        </button>
                                      )}
                                      {row.overtimeStatus !== ApprovalStatus.REJECTED && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onUpdateOvertimeStatus(row.id, ApprovalStatus.REJECTED)
                                          }
                                          className="px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
                                        >
                                          Tolak
                                        </button>
                                      )}
                                    </>
                                  )
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {filteredOvertime.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500">
                Tidak ada data lembur sesuai filter.
              </div>
            )}
          </div>
        )}

        {subView === 'requests' && (
          <div>
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-white rounded-lg border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => setRequestFilterTab('complaints')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
                    requestFilterTab === 'complaints'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Komplain Absen &amp; Lembur</span>
                  {pendingComplaintsCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-400 text-slate-950 leading-none">
                      {pendingComplaintsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setRequestFilterTab('leaves')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
                    requestFilterTab === 'leaves'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Izin / Sakit / Cuti</span>
                  {pendingLeavesCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-400 text-slate-950 leading-none">
                      {pendingLeavesCount}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Catatan Admin (opsional, ikut tersimpan saat Setujui/Tolak)"
                  className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 w-full sm:w-80"
                />
              </div>
            </div>

            {requestFilterTab === 'complaints' ? (
              <div className="divide-y divide-slate-100">
                {attendanceComplaints.map((c) => {
                  const name = empNameMap.get(c.employeeId) || c.employeeId;
                  const nik = empNikMap.get(c.employeeId) || c.employeeId;
                  return (
                    <div
                      key={c.id}
                      className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-slate-900">{name}</span>
                          <span className="text-[11px] font-mono text-slate-500">NIK {nik}</span>
                          <span className="text-xs font-medium text-teal-800">
                            · {getComplaintCategoryLabel(c.category)}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            · {formatDateWithDayId(c.date)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{c.reason}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-600">
                          {c.requestedClockIn && <span>Jam Masuk: {c.requestedClockIn}</span>}
                          {c.requestedClockOut && <span>Jam Pulang: {c.requestedClockOut}</span>}
                          {c.requestedOvertimeHours && (
                            <span className="text-teal-800 font-semibold">
                              Lembur: +{c.requestedOvertimeHours} jam (auto Disetujui)
                            </span>
                          )}
                        </div>
                        {c.adminNote && (
                          <p className="text-[11px] text-slate-500">
                            Catatan Admin: <strong className="text-slate-700">{c.adminNote}</strong>
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-semibold mr-2 ${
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
                            : 'Menunggu'}
                        </span>
                        {!isPeriodLocked && onUpdateComplaintStatus && (
                          <>
                            {c.status !== ApprovalStatus.APPROVED && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateComplaintStatus(
                                    c.id,
                                    ApprovalStatus.APPROVED,
                                    reviewNote.trim() || undefined,
                                  );
                                  setReviewNote('');
                                  setFeedback(
                                    `Komplain ${name} (${formatDateId(c.date)}) disetujui & log absensi diperbarui otomatis.`,
                                  );
                                  setTimeout(() => setFeedback(''), 4000);
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                              >
                                Setujui &amp; Koreksi
                              </button>
                            )}
                            {c.status !== ApprovalStatus.REJECTED && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateComplaintStatus(
                                    c.id,
                                    ApprovalStatus.REJECTED,
                                    reviewNote.trim() || undefined,
                                  );
                                  setReviewNote('');
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
                              >
                                Tolak
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {attendanceComplaints.length === 0 && (
                  <div className="py-12 text-center text-sm text-slate-500">
                    Belum ada pengajuan komplain absen dari karyawan.
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((l) => {
                  const name = empNameMap.get(l.employeeId) || l.employeeId;
                  const nik = empNikMap.get(l.employeeId) || l.employeeId;
                  return (
                    <div
                      key={l.id}
                      className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-slate-900">{name}</span>
                          <span className="text-[11px] font-mono text-slate-500">NIK {nik}</span>
                          <span
                            className={`text-xs font-semibold ${
                              l.type === 'SAKIT'
                                ? 'text-violet-700'
                                : l.type === 'CUTI'
                                ? 'text-teal-700'
                                : 'text-sky-700'
                            }`}
                          >
                            · {l.type}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            · {formatDateId(l.startDate)}
                            {l.endDate !== l.startDate ? ` s.d. ${formatDateId(l.endDate)}` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{l.reason}</p>
                        <p className="text-[11px] text-slate-500">
                          {l.type === 'IZIN'
                            ? 'Upah harian Rp 0 saat disetujui'
                            : 'Upah harian 100% dibayar (tanpa uang makan & lembur)'}
                        </p>
                        {l.adminNote && (
                          <p className="text-[11px] text-slate-500">
                            Catatan Admin: <strong className="text-slate-700">{l.adminNote}</strong>
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-semibold mr-2 ${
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
                            : 'Menunggu'}
                        </span>
                        {!isPeriodLocked && onUpdateLeaveRequestStatus && (
                          <>
                            {l.status !== ApprovalStatus.APPROVED && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateLeaveRequestStatus(
                                    l.id,
                                    ApprovalStatus.APPROVED,
                                    reviewNote.trim() || undefined,
                                  );
                                  setReviewNote('');
                                  setFeedback(
                                    `Pengajuan ${l.type} ${name} disetujui & tercatat otomatis di absensi.`,
                                  );
                                  setTimeout(() => setFeedback(''), 4000);
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                              >
                                Setujui
                              </button>
                            )}
                            {l.status !== ApprovalStatus.REJECTED && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateLeaveRequestStatus(
                                    l.id,
                                    ApprovalStatus.REJECTED,
                                    reviewNote.trim() || undefined,
                                  );
                                  setReviewNote('');
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
                              >
                                Tolak
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {leaveRequests.length === 0 && (
                  <div className="py-12 text-center text-sm text-slate-500">
                    Belum ada pengajuan izin, sakit, atau cuti dari karyawan.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {subView === 'cloud' && (
          <CloudFingerprintPanel
            employees={employees}
            onSyncRecords={onUpsertAttendance}
            onNotify={(msg) => {
              setFeedback(msg);
              setTimeout(() => setFeedback(''), 5000);
            }}
          />
        )}
      </div>

      {/* X105 Import Modal */}
      {showX105Modal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Impor Ekspor Fingerprint X105
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tanpa shift — sistem otomatis cek durasi 9 jam (Sen–Min) &amp; 9,5 jam (Jumat)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowX105Modal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 border border-dashed border-slate-300 rounded-lg">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">
                    {x105FileName || 'Pilih file hasil ekspor mesin X105 (.dat / .txt / .csv)'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cocokkan PIN X105 atau NIK Karyawan agar data tidak tertukar.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadSampleX105File(employees, period)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Contoh File
                  </button>
                  <label className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    Pilih File
                    <input
                      type="file"
                      accept=".csv,.txt,.dat"
                      onChange={handleX105Upload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {x105Rows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-700 font-medium">
                      {matchedCount} cocok dengan data karyawan
                    </span>
                    {unmatchedCount > 0 && (
                      <span className="text-rose-700 font-medium inline-flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {unmatchedCount} tidak dikenali (dilewati)
                      </span>
                    )}
                  </div>

                  <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 px-3">PIN / NIK</th>
                          <th className="py-2 px-3">Karyawan Cocok</th>
                          <th className="py-2 px-3">Tanggal</th>
                          <th className="py-2 px-3">Masuk - Pulang</th>
                          <th className="py-2 px-3">Durasi</th>
                          <th className="py-2 px-3">Validasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {x105Rows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-mono">{row.pin}</td>
                            <td className="py-2 px-3">{row.employeeName || '-'}</td>
                            <td className="py-2 px-3 font-mono">{row.date}</td>
                            <td className="py-2 px-3 font-mono">
                              {row.clockIn} - {row.clockOut || '-'}
                            </td>
                            <td className="py-2 px-3 font-mono">
                              {row.clockIn && row.clockOut
                                ? `${calculateWorkHours(row.clockIn, row.clockOut).toFixed(1)} jam`
                                : '-'}
                            </td>
                            <td className="py-2 px-3">
                              {row.matched ? (
                                <span className="text-emerald-700 font-medium">Siap Impor</span>
                              ) : (
                                <span className="text-rose-700">{row.error}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowX105Modal(false);
                  setX105Rows([]);
                  setX105FileName('');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={matchedCount === 0}
                onClick={handleCommitX105}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg"
              >
                Simpan {matchedCount} Data Valid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Attendance Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManual}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Input / Koreksi Absensi</h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Karyawan</label>
                <select
                  value={manualEmpId}
                  onChange={(e) => setManualEmpId(e.target.value)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nikKaryawan} — {e.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    required
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value as AttendanceStatus)}
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value={AttendanceStatus.PRESENT}>Hadir (Otomatis cek jam)</option>
                    <option value={AttendanceStatus.SICK}>Sakit (Upah harian 100%)</option>
                    <option value={AttendanceStatus.LEAVE}>Cuti (Upah harian 100%)</option>
                    <option value={AttendanceStatus.PERMIT}>Izin (Tanpa upah harian)</option>
                    <option value={AttendanceStatus.OFF}>OFF</option>
                    <option value={AttendanceStatus.ABSENT}>Tidak Hadir</option>
                  </select>
                </div>
              </div>

              {(manualStatus === AttendanceStatus.PRESENT ||
                manualStatus === AttendanceStatus.UNDER_HOURS) && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Jam Masuk
                      </label>
                      <input
                        type="time"
                        value={manualIn}
                        onChange={(e) => setManualIn(e.target.value)}
                        className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Jam Pulang
                      </label>
                      <input
                        type="time"
                        value={manualOut}
                        onChange={(e) => setManualOut(e.target.value)}
                        className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-600">
                      Target {formatDateWithDayId(manualDate)}: <strong className="font-mono text-slate-900">{manualRequired} jam</strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-semibold ${
                          manualDuration + settings.shortHourToleranceMinutes / 60 >= manualRequired
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        Durasi: {manualDuration.toFixed(2)} jam
                      </span>
                      {manualAutoOvertime > 0 && (
                        <span className="font-mono font-semibold text-teal-700">
                          Lembur otomatis: +{manualAutoOvertime} jam
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Tambahan Jam Lembur Manual
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={manualOvertime}
                        onChange={(e) => setManualOvertime(e.target.value)}
                        className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Persetujuan lembur (Setujui / Tolak) dilakukan langsung per tanggal di tab <strong>Persetujuan Lembur</strong> tanpa perlu membuka Edit.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Contoh: Koreksi lupa absen pulang"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Simpan Absensi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
