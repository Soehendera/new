import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Info,
  Printer,
  Search,
  ShieldCheck,
  UserMinus,
  X,
} from 'lucide-react';
import {
  CompanySettings,
  Employee,
  PayrollRow,
  TaxReportRecord,
  TaxScheme,
} from '../../types/hris';
import {
  formatDateId,
  formatPeriodLabel,
  formatRupiah,
  getAvatarTone,
  getInitials,
  MONTH_NAMES_ID,
} from '../../utils/format';
import {
  AnnualA1Summary,
  computeAnnualA1,
  exportA1Excel,
  exportCoretaxCsv,
  exportPph21Excel,
  getEmployeeMandatoryIssues,
  isValidNik16,
} from '../../utils/tax';
import { BrandMark } from '../shared/BrandMark';
import { FormA1Modal } from '../shared/FormA1Modal';
import { RupiahInput } from '../shared/RupiahInput';

interface TaxReportViewProps {
  period: string;
  allEmployees: Employee[];
  payrollRows: PayrollRow[];
  yearlyPayrollByEmployee: Record<string, { period: string; grossPay: number; pph21Amount: number }[]>;
  taxReports: Record<string, TaxReportRecord>;
  settings: CompanySettings;
  onUpdateSettings: (partial: Partial<CompanySettings>) => void;
  onUpdateTaxReport: (period: string, employeeId: string, partial: Partial<TaxReportRecord>) => void;
  onMarkAllTaxReported: (period: string, reported: boolean) => void;
  onToggleEmployeeWlkp: (employeeId: string) => void;
  onToggleEmployeeBpjs: (employeeId: string) => void;
  onUpdateEmployeeA1: (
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
  ) => void;
}

export const TaxReportView: React.FC<TaxReportViewProps> = ({
  period,
  allEmployees,
  payrollRows,
  yearlyPayrollByEmployee,
  taxReports,
  settings,
  onUpdateSettings,
  onUpdateTaxReport,
  onMarkAllTaxReported,
  onToggleEmployeeWlkp,
  onToggleEmployeeBpjs,
  onUpdateEmployeeA1,
}) => {
  const [tab, setTab] = useState<'pph21' | 'a1' | 'wajib_lapor'>('pph21');
  const [search, setSearch] = useState('');
  const [terFilter, setTerFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [editingRow, setEditingRow] = useState<PayrollRow | null>(null);
  const [bupotInput, setBupotInput] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [activeA1, setActiveA1] = useState<AnnualA1Summary | null>(null);
  const [editingA1, setEditingA1] = useState<AnnualA1Summary | null>(null);
  const [a1NoInput, setA1NoInput] = useState('');
  const [a1DateInput, setA1DateInput] = useState('');
  const [priorGrossInput, setPriorGrossInput] = useState('');
  const [priorTaxInput, setPriorTaxInput] = useState('');
  const [resignTarget, setResignTarget] = useState<Employee | null>(null);
  const [resignDateInput, setResignDateInput] = useState('');
  const [resignReasonInput, setResignReasonInput] = useState('Mengundurkan Diri');
  const [notice, setNotice] = useState('');

  const pph21Scheme: TaxScheme = settings.pph21Scheme || 'POTONG_GAJI';
  const isDecember = period.endsWith('-12');
  const targetYear = Number(period.slice(0, 4)) || 2026;

  const a1Summaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEmployees
      .filter((emp) => emp.active || Boolean(emp.resignDate))
      .filter((emp) => {
        if (
          q &&
          !emp.name.toLowerCase().includes(q) &&
          !emp.nikKaryawan.toLowerCase().includes(q) &&
          !emp.nikKtp.toLowerCase().includes(q) &&
          !emp.department.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((emp) =>
        computeAnnualA1(emp, targetYear, yearlyPayrollByEmployee[emp.id] ?? []),
      )
      .sort((a, b) => {
        // Resigned employees needing A1 float to the top
        if (a.isResignedThisYear !== b.isResignedThisYear) {
          return a.isResignedThisYear ? -1 : 1;
        }
        return a.employee.name.localeCompare(b.employee.name);
      });
  }, [allEmployees, targetYear, yearlyPayrollByEmployee, search]);

  const resignedPendingA1Count = useMemo(
    () =>
      a1Summaries.filter((s) => s.isResignedThisYear && !s.employee.a1Reported).length,
    [a1Summaries],
  );

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payrollRows.filter((row) => {
      if (terFilter !== 'ALL' && row.terCategory !== terFilter) return false;
      if (
        q &&
        !row.employee.name.toLowerCase().includes(q) &&
        !row.employee.nikKaryawan.toLowerCase().includes(q) &&
        !row.employee.nikKtp.toLowerCase().includes(q) &&
        !row.employee.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [payrollRows, search, terFilter]);

  const totalGross = filtered.reduce((s, r) => s + r.grossPay, 0);
  const totalPph21 = filtered.reduce((s, r) => s + r.pph21Amount, 0);

  const reportedCount = payrollRows.filter(
    (r) => taxReports[`${period}::${r.employee.id}`]?.status === 'SUDAH_LAPOR',
  ).length;

  const complianceSummary = useMemo(() => {
    let completeCount = 0;
    let pendingWlkpCount = 0;
    let pendingBpjsCount = 0;
    let invalidNikCount = 0;

    payrollRows.forEach((r) => {
      const rec = taxReports[`${period}::${r.employee.id}`];
      const issues = getEmployeeMandatoryIssues(r.employee, rec);
      if (issues.length === 0) completeCount += 1;
      if (!r.employee.wlkpReported) pendingWlkpCount += 1;
      if (!r.employee.bpjsReported) pendingBpjsCount += 1;
      if (!isValidNik16(r.employee.nikKtp)) invalidNikCount += 1;
    });

    return {
      completeCount,
      pendingWlkpCount,
      pendingBpjsCount,
      invalidNikCount,
      incompleteCount: payrollRows.length - completeCount,
    };
  }, [payrollRows, taxReports, period]);

  const openReportModal = (row: PayrollRow, idx: number) => {
    const rec = taxReports[`${period}::${row.employee.id}`];
    setEditingRow(row);
    setBupotInput(
      rec?.buktiPotongNo ||
        `21-${period.replace('-', '')}-${String(idx + 1).padStart(4, '0')}`,
    );
    setDateInput(rec?.reportedDate || new Date().toISOString().slice(0, 10));
    setNoteInput(rec?.note || '');
  };

  const handleSaveReportModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    onUpdateTaxReport(period, editingRow.employee.id, {
      status: 'SUDAH_LAPOR',
      buktiPotongNo: bupotInput.trim(),
      reportedDate: dateInput,
      note: noteInput.trim(),
    });
    showNotice(`Status lapor PPh 21 untuk ${editingRow.employee.name} berhasil disimpan.`);
    setEditingRow(null);
  };

  const handleQuickToggleReport = (row: PayrollRow, idx: number) => {
    const rec = taxReports[`${period}::${row.employee.id}`];
    if (rec?.status === 'SUDAH_LAPOR') {
      onUpdateTaxReport(period, row.employee.id, { status: 'BELUM_LAPOR' });
    } else {
      onUpdateTaxReport(period, row.employee.id, {
        status: 'SUDAH_LAPOR',
        buktiPotongNo:
          rec?.buktiPotongNo ||
          `21-${period.replace('-', '')}-${String(idx + 1).padStart(4, '0')}`,
        reportedDate: rec?.reportedDate || new Date().toISOString().slice(0, 10),
      });
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Penghasilan Bruto</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(totalGross)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {filtered.length} karyawan aktif · {formatPeriodLabel(period)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total PPh 21 TER</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-teal-800">
            {formatRupiah(totalPph21)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pph21Scheme === 'POTONG_GAJI'
              ? 'Ditanggung karyawan (potong gaji)'
              : 'Ditanggung perusahaan (rekap saja)'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Lapor PPh 21 Periode Ini</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {reportedCount}/{payrollRows.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {payrollRows.length - reportedCount === 0
              ? 'Semua bukti potong sudah dilapor'
              : `${payrollRows.length - reportedCount} karyawan belum dilapor`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Wajib Lapor Karyawan</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {complianceSummary.completeCount}/{payrollRows.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {complianceSummary.incompleteCount > 0
              ? `${complianceSummary.pendingWlkpCount} WLKP · ${complianceSummary.pendingBpjsCount} BPJS belum selesai`
              : 'Semua kewajiban lengkap'}
          </p>
        </div>
      </div>

      {/* Mandatory Compliance Warning */}
      {complianceSummary.incompleteCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-start gap-3 text-sm text-amber-900">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">
                Ada {complianceSummary.incompleteCount} karyawan dengan kewajiban lapor belum lengkap
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {complianceSummary.invalidNikCount > 0 &&
                  `${complianceSummary.invalidNikCount} NIK/NPWP belum 16 digit · `}
                {complianceSummary.pendingWlkpCount > 0 &&
                  `${complianceSummary.pendingWlkpCount} WLKP Kemnaker belum dilapor · `}
                {complianceSummary.pendingBpjsCount > 0 &&
                  `${complianceSummary.pendingBpjsCount} BPJS belum dilapor · `}
                {resignedPendingA1Count > 0 &&
                  `${resignedPendingA1Count} 1721-A1 Karyawan Resign belum dilapor · `}
                {payrollRows.length - reportedCount > 0 &&
                  `${payrollRows.length - reportedCount} PPh 21 periode ${formatPeriodLabel(period)} belum dilapor`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab(resignedPendingA1Count > 0 ? 'a1' : 'wajib_lapor')}
            className="px-3.5 py-2 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            {resignedPendingA1Count > 0 ? 'Cek 1721-A1 Resign' : 'Buka Daftar Wajib Lapor'}
          </button>
        </div>
      )}

      {/* Scheme Bar & Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            Skema PPh 21:
          </span>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ pph21Scheme: 'POTONG_GAJI' });
                showNotice('Skema diubah: PPh 21 ditanggung karyawan (memotong slip gaji & transfer bank).');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                pph21Scheme === 'POTONG_GAJI'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ditanggung Karyawan
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ pph21Scheme: 'DITANGGUNG' });
                showNotice('Skema diubah: PPh 21 ditanggung perusahaan (tidak memotong gaji bersih).');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                pph21Scheme === 'DITANGGUNG'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ditanggung PT
            </button>
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            NPWP Pemotong: {settings.companyNpwp || 'Belum diisi'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onMarkAllTaxReported(period, true);
              showNotice(`Seluruh karyawan periode ${formatPeriodLabel(period)} ditandai sudah dilapor.`);
            }}
            className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Tandai Semua Lapor
          </button>
          <button
            type="button"
            onClick={() =>
              tab === 'a1'
                ? exportA1Excel(settings, targetYear, a1Summaries)
                : exportPph21Excel(settings, period, filtered, taxReports)
            }
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {tab === 'a1' ? `Excel 1721-A1` : 'Excel PPh 21'}
          </button>
          <button
            type="button"
            onClick={() => exportCoretaxCsv(settings, period, filtered, taxReports)}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV Coretax
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-lg border border-slate-200 self-start gap-0.5">
          <button
            type="button"
            onClick={() => setTab('pph21')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'pph21'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            PPh 21 TER (Bulanan)
          </button>
          <button
            type="button"
            onClick={() => setTab('a1')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'a1'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1721-A1 (Tahunan &amp; Resign)
            {resignedPendingA1Count > 0 && (
              <span className="font-mono text-[11px] font-semibold text-amber-700">
                ({resignedPendingA1Count})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('wajib_lapor')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'wajib_lapor'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Wajib Lapor Karyawan
            {complianceSummary.incompleteCount > 0 && (
              <span className="font-mono text-[11px] font-semibold text-amber-700">
                ({complianceSummary.incompleteCount})
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIK, atau KTP..."
              className="h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg w-56 focus:outline-none focus:border-teal-700"
            />
          </div>
          {tab === 'pph21' && (
            <select
              value={terFilter}
              onChange={(e) => setTerFilter(e.target.value as 'ALL' | 'A' | 'B' | 'C')}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="ALL">Semua Kategori TER</option>
              <option value="A">TER A (TK/0, TK/1, K/0)</option>
              <option value="B">TER B (TK/2–3, K/1–2)</option>
              <option value="C">TER C (K/3)</option>
            </select>
          )}
        </div>
      </div>

      {/* Main Printable Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-area">
        {/* Print-only Corporate Letterhead */}
        <div className="hidden print-only px-6 pt-6 pb-4 border-b-2 border-[#0B1220]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <BrandMark variant="light" size="md" />
              <div>
                <h1 className="text-lg font-semibold text-slate-900 leading-tight">
                  {settings.companyName}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{settings.companyAddress}</p>
                <p className="text-[11px] font-mono text-slate-500">
                  NPWP Pemotong: {settings.companyNpwp || '-'} · Telp. {settings.companyPhone}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[#0B1220]">
                {tab === 'pph21'
                  ? 'REKAPITULASI PPh PASAL 21 (TER)'
                  : tab === 'a1'
                  ? `REKAPITULASI 1721-A1 / BPA1 (${targetYear})`
                  : 'DAFTAR WAJIB LAPOR KARYAWAN'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {tab === 'a1' ? `Tahun Pajak ${targetYear}` : `Periode ${formatPeriodLabel(period)}`}
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tab === 'pph21'
                ? `Perhitungan PPh 21 TER (PP 58/2023) — ${formatPeriodLabel(period)}`
                : tab === 'a1'
                ? `Bukti Potong 1721-A1 / BPA1 Tahun ${targetYear} (Termasuk Karyawan Resign)`
                : `Checklist Wajib Lapor Setiap Karyawan — ${settings.companyName}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tab === 'pph21'
                ? `Kode Objek Pajak 21-100-01 · Total bruto ${formatRupiah(totalGross)} · PPh 21 terutang ${formatRupiah(totalPph21)}`
                : tab === 'a1'
                ? 'Karyawan yang resign di pertengahan bulan/tahun WAJIB dibuatkan 1721-A1 Masa Pajak Terakhir (tarif Pasal 17).'
                : 'Mencakup validasi NIK/NPWP 16 digit, PTKP, WLKP Kemnaker (karyawan baru), BPJS, dan status lapor PPh 21.'}
            </p>
          </div>
        </div>

        {tab === 'pph21' ? (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {filtered.map((row, idx) => {
                const rec = taxReports[`${period}::${row.employee.id}`];
                const reported = rec?.status === 'SUDAH_LAPOR';
                const nikOk = isValidNik16(row.employee.nikKtp);

                return (
                  <div key={row.employee.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">
                          {row.employee.name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {row.employee.nikKaryawan} · {row.employee.ptkpStatus} · TER {row.terCategory}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums font-semibold text-sm text-teal-800 shrink-0">
                        {formatRupiah(row.pph21Amount)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-400 block">Bruto Bulanan</span>
                        <span className="font-mono font-medium text-slate-800">
                          {formatRupiah(row.grossPay)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400 block">Tarif TER</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {row.terRate}%
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400">NIK/NPWP: </span>
                        <span
                          className={`font-mono ${nikOk ? 'text-slate-700' : 'text-rose-700 font-semibold'}`}
                        >
                          {row.employee.nikKtp || 'Belum diisi'}
                          {!nikOk && ' (Belum 16 digit)'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleQuickToggleReport(row, idx)}
                        className={`font-medium inline-flex items-center gap-1 ${
                          reported ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {reported ? 'Sudah Dilapor' : 'Belum Dilapor'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openReportModal(row, idx)}
                        className="text-slate-600 font-medium inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Bukti Potong
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                    <th className="py-3 px-4 w-10">No</th>
                    <th className="py-3 px-3">Karyawan</th>
                    <th className="py-3 px-3">NIK / NPWP (16 Digit)</th>
                    <th className="py-3 px-3">PTKP · TER</th>
                    <th className="py-3 px-3 text-right">Penghasilan Bruto</th>
                    <th className="py-3 px-3 text-right">Tarif TER</th>
                    <th className="py-3 px-3 text-right">PPh 21 Terutang</th>
                    <th className="py-3 px-3 text-center no-print">Status Lapor</th>
                    <th className="py-3 px-4 text-right no-print">Bukti Potong</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((row, idx) => {
                    const rec = taxReports[`${period}::${row.employee.id}`];
                    const reported = rec?.status === 'SUDAH_LAPOR';
                    const nikOk = isValidNik16(row.employee.nikKtp);

                    return (
                      <tr key={row.employee.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-lg border text-[11px] font-semibold flex items-center justify-center shrink-0 no-print ${getAvatarTone(row.employee.id)}`}
                            >
                              {getInitials(row.employee.name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{row.employee.name}</p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {row.employee.nikKaryawan} · {row.employee.department}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-xs whitespace-nowrap">
                          <span className={nikOk ? 'text-slate-700' : 'text-rose-700 font-semibold'}>
                            {row.employee.nikKtp || '-'}
                          </span>
                          {!nikOk && (
                            <span className="block text-[10px] font-sans text-rose-600">
                              Perlu 16 digit
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                          <span className="font-semibold text-slate-900">
                            {row.employee.ptkpStatus}
                          </span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="text-teal-800 font-medium">TER {row.terCategory}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatRupiah(row.grossPay)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                          {row.terRate}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                          {formatRupiah(row.pph21Amount)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => handleQuickToggleReport(row, idx)}
                            className={`text-xs font-medium inline-flex items-center gap-1 ${
                              reported
                                ? 'text-emerald-700 hover:text-emerald-900'
                                : 'text-amber-700 hover:text-amber-900'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {reported ? 'Sudah Lapor' : 'Belum Lapor'}
                          </button>
                          {rec?.reportedDate && reported && (
                            <span className="block text-[10px] font-mono text-slate-400">
                              {formatDateId(rec.reportedDate)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => openReportModal(row, idx)}
                            className="text-xs font-medium text-slate-700 hover:text-teal-800 inline-flex items-center gap-1"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            {rec?.buktiPotongNo ? rec.buktiPotongNo : 'Isi No.'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-300 font-semibold text-slate-900">
                    <td colSpan={4} className="py-3.5 px-4 text-xs">
                      TOTAL ({filtered.length} Karyawan Aktif)
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(totalGross)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-500">—</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                      {formatRupiah(totalPph21)}
                    </td>
                    <td colSpan={2} className="no-print" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        ) : tab === 'a1' ? (
          <>
            {/* 1721-A1 — Mobile Cards */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {a1Summaries.map((s, idx) => {
                const emp = s.employee;
                const isOver = s.diffAmount < 0;
                return (
                  <div
                    key={emp.id}
                    className={`p-4 space-y-2.5 ${s.isResignedThisYear ? 'bg-amber-50/40' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">{emp.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {emp.nikKaryawan} · {emp.ptkpStatus} ·{' '}
                          {MONTH_NAMES_ID[s.startMonth - 1].slice(0, 3)}–{MONTH_NAMES_ID[s.endMonth - 1].slice(0, 3)} {s.year}
                        </p>
                        {s.isResignedThisYear && (
                          <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                            Resign {formatDateId(emp.resignDate || '')} — Wajib A1 Masa Terakhir
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          emp.a1Reported ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {emp.a1Reported ? 'Sudah Lapor' : 'Belum Lapor'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-white border border-slate-100 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-400 block">Bruto Akumulasi</span>
                        <span className="font-mono font-medium text-slate-800">
                          {formatRupiah(s.annualGross)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400 block">PPh 21 Pasal 17</span>
                        <span className="font-mono font-semibold text-teal-800">
                          {formatRupiah(s.pph21Pasal17)}
                        </span>
                      </div>
                      <div className="col-span-2 flex justify-between pt-1 border-t border-slate-100">
                        <span className="text-slate-500">
                          {isOver ? 'Lebih Potong' : 'Kurang Potong'}
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {isOver ? `(${formatRupiah(Math.abs(s.diffAmount))})` : formatRupiah(s.diffAmount)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveA1(s)}
                        className="font-semibold text-teal-700"
                      >
                        Lihat / Cetak A1
                      </button>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingA1(s);
                            setA1NoInput(
                              emp.a1Number ||
                                `1721A1-${targetYear}-${String(idx + 1).padStart(4, '0')}`,
                            );
                            setA1DateInput(
                              emp.a1ReportedDate || new Date().toISOString().slice(0, 10),
                            );
                            setPriorGrossInput(String(emp.ytdPriorGross || ''));
                            setPriorTaxInput(String(emp.ytdPriorTax || ''));
                          }}
                          className="text-slate-600 font-medium"
                        >
                          Edit &amp; Lapor
                        </button>
                        {!s.isResignedThisYear && (
                          <button
                            type="button"
                            onClick={() => {
                              setResignTarget(emp);
                              setResignDateInput(emp.resignDate || `${period}-15`);
                              setResignReasonInput(emp.resignReason || 'Mengundurkan Diri');
                            }}
                            className="text-amber-800 font-medium"
                          >
                            Catat Resign
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 1721-A1 — Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                    <th className="py-3 px-4">Karyawan</th>
                    <th className="py-3 px-3">Masa Perolehan</th>
                    <th className="py-3 px-3 text-right">Bruto Akumulasi</th>
                    <th className="py-3 px-3 text-right">Biaya Jabatan</th>
                    <th className="py-3 px-3 text-right">PPh 21 Ps. 17</th>
                    <th className="py-3 px-3 text-right">Kurang/(Lebih)</th>
                    <th className="py-3 px-3 text-center">Status A1</th>
                    <th className="py-3 px-4 text-right no-print">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {a1Summaries.map((s, idx) => {
                    const emp = s.employee;
                    const isOver = s.diffAmount < 0;
                    return (
                      <tr
                        key={emp.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          s.isResignedThisYear ? 'bg-amber-50/40' : ''
                        }`}
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{emp.name}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {emp.nikKaryawan} · PTKP {emp.ptkpStatus}
                            {s.isResignedThisYear && (
                              <span className="ml-1.5 text-amber-800 font-semibold font-sans">
                                · Resign {formatDateId(emp.resignDate || '')}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {MONTH_NAMES_ID[s.startMonth - 1].slice(0, 3)}–{MONTH_NAMES_ID[s.endMonth - 1].slice(0, 3)} {s.year}
                          <span className="block text-[10px] text-slate-400">
                            {s.monthsWorked} bln kerja · {s.recordedMonthsCount} bln tercatat
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatRupiah(s.annualGross)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatRupiah(s.biayaJabatan)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                          {formatRupiah(s.pph21Pasal17)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                          <span className={isOver ? 'text-sky-700' : 'text-slate-900'}>
                            {isOver
                              ? `(${formatRupiah(Math.abs(s.diffAmount))})`
                              : formatRupiah(s.diffAmount)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              emp.a1Reported ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {emp.a1Reported ? 'Sudah Lapor' : 'Belum Lapor'}
                          </span>
                          {emp.a1Number && (
                            <span className="block text-[10px] font-mono text-slate-400">
                              {emp.a1Number}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <div className="inline-flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => setActiveA1(s)}
                              className="font-semibold text-teal-700 hover:text-teal-900"
                            >
                              Cetak A1
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingA1(s);
                                setA1NoInput(
                                  emp.a1Number ||
                                    `1721A1-${targetYear}-${String(idx + 1).padStart(4, '0')}`,
                                );
                                setA1DateInput(
                                  emp.a1ReportedDate || new Date().toISOString().slice(0, 10),
                                );
                                setPriorGrossInput(String(emp.ytdPriorGross || ''));
                                setPriorTaxInput(String(emp.ytdPriorTax || ''));
                              }}
                              className="text-slate-600 hover:text-slate-900"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResignTarget(emp);
                                setResignDateInput(emp.resignDate || `${period}-15`);
                                setResignReasonInput(emp.resignReason || 'Mengundurkan Diri');
                              }}
                              title="Catat tanggal resign"
                              className="text-amber-800 hover:text-amber-950 inline-flex items-center gap-1"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              {s.isResignedThisYear ? 'Ubah Resign' : 'Resign'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {/* Wajib Lapor — Mobile Cards */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {filtered.map((row) => {
                const emp = row.employee;
                const rec = taxReports[`${period}::${emp.id}`];
                const nikOk = isValidNik16(emp.nikKtp);
                const issues = getEmployeeMandatoryIssues(emp, rec);

                return (
                  <div key={emp.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-sm text-slate-900">{emp.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {emp.nikKaryawan} · Masuk {formatDateId(emp.joinDate)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold ${
                          issues.length === 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {issues.length === 0 ? 'Lengkap' : `${issues.length} Kurang`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span className={nikOk ? 'text-emerald-700' : 'text-rose-700'}>
                        {nikOk ? '✓ NIK/NPWP 16 digit' : '✗ NIK belum 16 digit'}
                      </span>
                      <span className="text-emerald-700">✓ PTKP {emp.ptkpStatus}</span>
                      <button
                        type="button"
                        onClick={() => onToggleEmployeeWlkp(emp.id)}
                        className={`text-left font-medium ${
                          emp.wlkpReported ? 'text-emerald-700' : 'text-amber-700 underline'
                        }`}
                      >
                        {emp.wlkpReported ? '✓ WLKP Kemnaker' : '○ Tandai WLKP Lapor'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleEmployeeBpjs(emp.id)}
                        className={`text-left font-medium ${
                          emp.bpjsReported ? 'text-emerald-700' : 'text-amber-700 underline'
                        }`}
                      >
                        {emp.bpjsReported ? '✓ BPJS Terdaftar' : '○ Tandai BPJS Lapor'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Wajib Lapor — Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                    <th className="py-3 px-4">Karyawan</th>
                    <th className="py-3 px-3">Tgl Masuk</th>
                    <th className="py-3 px-3">NIK/NPWP 16 Digit</th>
                    <th className="py-3 px-3">PTKP</th>
                    <th className="py-3 px-3 text-center">WLKP Kemnaker</th>
                    <th className="py-3 px-3 text-center">BPJS TK &amp; Kes</th>
                    <th className="py-3 px-3 text-center">PPh 21 ({formatPeriodLabel(period)})</th>
                    <th className="py-3 px-4 text-right">Status Kelengkapan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((row) => {
                    const emp = row.employee;
                    const rec = taxReports[`${period}::${emp.id}`];
                    const nikOk = isValidNik16(emp.nikKtp);
                    const reported = rec?.status === 'SUDAH_LAPOR';
                    const issues = getEmployeeMandatoryIssues(emp, rec);

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{emp.name}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {emp.nikKaryawan} · {emp.department}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {formatDateId(emp.joinDate)}
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          <span className={nikOk ? 'text-emerald-700 font-medium' : 'text-rose-700 font-semibold'}>
                            {nikOk ? 'Valid' : 'Perlu Dilengkapi'}
                          </span>
                          <span className="block font-mono text-[10px] text-slate-400">
                            {emp.nikKtp}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                          {emp.ptkpStatus}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleEmployeeWlkp(emp.id)}
                            className={`text-xs font-medium inline-flex items-center gap-1 ${
                              emp.wlkpReported
                                ? 'text-emerald-700 hover:text-emerald-900'
                                : 'text-amber-700 hover:text-amber-900 underline'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {emp.wlkpReported ? 'Sudah Lapor' : 'Belum Lapor'}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleEmployeeBpjs(emp.id)}
                            className={`text-xs font-medium inline-flex items-center gap-1 ${
                              emp.bpjsReported
                                ? 'text-emerald-700 hover:text-emerald-900'
                                : 'text-amber-700 hover:text-amber-900 underline'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {emp.bpjsReported ? 'Terdaftar' : 'Belum Lapor'}
                          </button>
                          {(emp.bpjsTkNumber || emp.bpjsKesNumber) && (
                            <span className="block font-mono text-[10px] text-slate-400">
                              {emp.bpjsTkNumber || emp.bpjsKesNumber}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              reported ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {reported ? 'Sudah Lapor' : 'Belum Lapor'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {issues.length === 0 ? (
                            <span className="text-xs font-semibold text-emerald-700">Lengkap</span>
                          ) : (
                            <span className="text-xs font-semibold text-amber-700">
                              {issues.length} Belum Selesai
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Print-only 3-column signature block */}
        <div className="hidden print-only px-6 py-8 border-t border-slate-200 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
          <div>
            <p>Disiapkan oleh HR,</p>
            <div className="h-14" />
            <p className="border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
              {settings.hrManagerName}
            </p>
          </div>
          <div>
            <p>Diperiksa Finance / Pajak,</p>
            <div className="h-14" />
            <p className="border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
              {settings.financeManagerName}
            </p>
          </div>
          <div>
            <p>Mengetahui Pimpinan,</p>
            <div className="h-14" />
            <p className="border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
              Direktur {settings.companyName}
            </p>
          </div>
        </div>
      </div>

      {/* Compliance guidance footer */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-600 leading-relaxed no-print">
        <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <p>
          <strong className="text-slate-900">Catatan Kepatuhan:</strong> Perhitungan bulanan memakai{' '}
          <strong>TER PPh 21 (PP 58/2023)</strong> kategori A/B/C.{' '}
          {isDecember && (
            <strong className="text-amber-800">
              Khusus masa pajak Desember, lakukan rekonsiliasi tahunan Pasal 17 (Form 1721-A1 / BPA1) sebelum pelaporan final di Coretax DJP.{' '}
            </strong>
          )}
          File <strong>CSV Coretax</strong> dapat langsung diunduh untuk ditinjau dan diunggah ke portal resmi DJP, sedangkan kewajiban <strong>WLKP</strong> dilaporkan melalui situs Kemnaker setiap ada karyawan baru masuk.
        </p>
      </div>

      {/* Edit Bukti Potong Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleSaveReportModal}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Catatan Lapor Bukti Potong
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingRow.employee.name} · PPh 21 {formatRupiah(editingRow.pph21Amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Bukti Potong (e-Bupot / Coretax)
                </label>
                <input
                  type="text"
                  required
                  value={bupotInput}
                  onChange={(e) => setBupotInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Lapor
                </label>
                <input
                  type="date"
                  required
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Misal: Sudah diunggah ke Coretax"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Simpan &amp; Tandai Lapor
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Akumulasi & Nomor 1721-A1 Modal */}
      {editingA1 && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateEmployeeA1(editingA1.employee.id, {
                a1Reported: true,
                a1Number: a1NoInput.trim(),
                a1ReportedDate: a1DateInput,
                ytdPriorGross: Number(priorGrossInput) || 0,
                ytdPriorTax: Number(priorTaxInput) || 0,
              });
              showNotice(`Data 1721-A1 untuk ${editingA1.employee.name} berhasil disimpan.`);
              setEditingA1(null);
            }}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Edit &amp; Lapor 1721-A1 (BPA1)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingA1.employee.name} · Tercatat {editingA1.recordedMonthsCount} bln ({formatRupiah(editingA1.recordedGrossTotal)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingA1(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bruto Bulan Sebelumnya di Luar Aplikasi
                </label>
                <RupiahInput
                  value={priorGrossInput}
                  onValueChange={(val) => setPriorGrossInput(val ? String(val) : '')}
                  placeholder="Contoh: akumulasi Jan–Okt"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PPh 21 Sudah Dipotong Sebelumnya
                </label>
                <RupiahInput
                  value={priorTaxInput}
                  onValueChange={(val) => setPriorTaxInput(val ? String(val) : '')}
                  placeholder="Total TER Jan–Okt"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Formulir 1721-A1 / BPA1
                </label>
                <input
                  type="text"
                  required
                  value={a1NoInput}
                  onChange={(e) => setA1NoInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Lapor A1
                </label>
                <input
                  type="date"
                  required
                  value={a1DateInput}
                  onChange={(e) => setA1DateInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingA1(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Simpan &amp; Tandai Lapor A1
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Catat Resign Modal */}
      {resignTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateEmployeeA1(resignTarget.id, {
                resignDate: resignDateInput,
                resignReason: resignReasonInput,
                a1Reported: false,
              });
              showNotice(
                `${resignTarget.name} dicatat resign (${resignDateInput}) — wajib terbitkan 1721-A1 Masa Terakhir.`,
              );
              setResignTarget(null);
            }}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Catat Karyawan Resign
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{resignTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setResignTarget(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 leading-relaxed">
                Sesuai <strong>PMK 168/2023</strong>, karyawan yang berhenti bekerja di pertengahan bulan/tahun <strong>wajib dibuatkan 1721-A1 (BPA1)</strong> pada masa pajak terakhir menggunakan tarif Pasal 17.
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Terakhir Bekerja / Resign
                </label>
                <input
                  type="date"
                  required
                  value={resignDateInput}
                  onChange={(e) => setResignDateInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alasan Berhenti
                </label>
                <select
                  value={resignReasonInput}
                  onChange={(e) => setResignReasonInput(e.target.value)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Mengundurkan Diri">Mengundurkan Diri</option>
                  <option value="Habis Kontrak">Habis Kontrak</option>
                  <option value="PHK">PHK</option>
                  <option value="Pensiun">Pensiun</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              {resignTarget.resignDate ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateEmployeeA1(resignTarget.id, {
                      resignDate: '',
                      resignReason: '',
                    });
                    showNotice(`Status resign untuk ${resignTarget.name} dibatalkan.`);
                    setResignTarget(null);
                  }}
                  className="text-xs font-medium text-rose-700 hover:underline"
                >
                  Batalkan Resign
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResignTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-amber-700 hover:bg-amber-800 rounded-lg"
                >
                  Simpan Resign &amp; Wajib A1
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {activeA1 && (
        <FormA1Modal
          summary={activeA1}
          settings={settings}
          onClose={() => setActiveA1(null)}
        />
      )}
    </div>
  );
};
