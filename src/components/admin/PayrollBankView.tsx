import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  FileText,
  Search,
  CalendarRange,
} from 'lucide-react';
import {
  AttendanceRecord,
  CompanySettings,
  Employee,
  KasbonRequest,
  PayrollRow,
} from '../../types/hris';
import {
  AnnualEmployeeMatrixRow,
  AnnualEmployeeMonthDetail,
  AnnualMonthSummary,
  MONTH_NAMES_ID,
  downloadCsv,
  exportAnnualPayrollExcel,
  exportBankPayrollExcel,
  formatPeriodLabel,
  formatRupiah,
} from '../../utils/format';
import { computePayrollRows } from '../../utils/payroll';
import { BrandMark } from '../shared/BrandMark';

interface PayrollBankViewProps {
  period: string;
  payrollRows: PayrollRow[];
  employees?: Employee[];
  attendance?: AttendanceRecord[];
  kasbon?: KasbonRequest[];
  cateringOffDates?: string[];
  financeApprovals?: Record<string, boolean>;
  lockedPeriods?: Record<string, boolean>;
  availablePeriods?: string[];
  settings: CompanySettings;
  onSelectPeriod?: (period: string) => void;
  onOpenPayslip: (payroll: PayrollRow) => void;
}

export const PayrollBankView: React.FC<PayrollBankViewProps> = ({
  period,
  payrollRows,
  employees = [],
  attendance = [],
  kasbon = [],
  cateringOffDates = [],
  financeApprovals = {},
  lockedPeriods = {},
  availablePeriods = [],
  settings,
  onSelectPeriod,
  onOpenPayslip,
}) => {
  const [tab, setTab] = useState<'payroll' | 'bank' | 'annual'>('bank');
  const [annualMode, setAnnualMode] = useState<'matrix' | 'employee' | 'monthly'>('matrix');
  const [selectedYear, setSelectedYear] = useState<string>(period.slice(0, 4));
  const [selectedAnnualEmpId, setSelectedAnnualEmpId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [bankFilter, setBankFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payrollRows.filter((row) => {
      if (bankFilter !== 'ALL' && row.employee.bankName !== bankFilter) return false;
      if (
        q &&
        !row.employee.name.toLowerCase().includes(q) &&
        !row.employee.nikKaryawan.toLowerCase().includes(q) &&
        !row.employee.id.toLowerCase().includes(q) &&
        !row.employee.bankAccount.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [payrollRows, search, bankFilter]);

  const totalTransfer = filtered.reduce((s, r) => s + r.netPay, 0);
  const totalBase = filtered.reduce((s, r) => s + r.baseDailyWageTotal, 0);
  const totalMeal = filtered.reduce((s, r) => s + r.mealAllowanceTotal, 0);
  const totalDeduction = filtered.reduce((s, r) => s + r.totalDeduction, 0);
  const totalPph21 = filtered.reduce((s, r) => s + r.pph21Deducted, 0);
  const totalBpjs = filtered.reduce((s, r) => s + r.bpjsTotalDeduction, 0);

  const bankSummary = useMemo(() => {
    const map = new Map<string, { bank: string; count: number; total: number }>();
    filtered.forEach((r) => {
      const b = r.employee.bankName;
      const cur = map.get(b) ?? { bank: b, count: 0, total: 0 };
      cur.count += 1;
      cur.total += r.netPay;
      map.set(b, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const yearOptions = useMemo(() => {
    const years = new Set<string>([period.slice(0, 4), selectedYear]);
    availablePeriods.forEach((p) => {
      if (/^\d{4}/.test(p)) years.add(p.slice(0, 4));
    });
    attendance.forEach((a) => {
      if (/^\d{4}/.test(a.date)) years.add(a.date.slice(0, 4));
    });
    return Array.from(years).sort().reverse();
  }, [period, selectedYear, availablePeriods, attendance]);

  const annualComputed = useMemo(() => {
    const empSource = employees.length > 0 ? employees : payrollRows.map((r) => r.employee);
    const activeEmployees = empSource.filter((e) => {
      if (!e.active) return false;
      if (bankFilter !== 'ALL' && e.bankName !== bankFilter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.nikKaryawan.toLowerCase().includes(q) &&
        !e.id.toLowerCase().includes(q) &&
        !e.bankAccount.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    const allowedIds = new Set(activeEmployees.map((e) => e.id));

    const monthlyRows: AnnualMonthSummary[] = [];
    const empMatrixMap = new Map<string, AnnualEmployeeMatrixRow>();
    const empPayrollMap = new Map<string, (PayrollRow | null)[]>();
    activeEmployees.forEach((emp) => {
      empMatrixMap.set(emp.id, {
        employee: emp,
        monthsNet: Array(12).fill(0),
        monthsDetail: MONTH_NAMES_ID.map((mName, idx) => ({
          monthIndex: idx,
          monthLabel: mName,
          period: `${selectedYear}-${String(idx + 1).padStart(2, '0')}`,
          daysWorked: 0,
          baseWage: 0,
          mealAllowance: 0,
          fixedAllowance: 0,
          overtimePay: 0,
          grossPay: 0,
          kasbonDeduction: 0,
          pph21Deducted: 0,
          bpjsDeduction: 0,
          totalDeduction: 0,
          netPay: 0,
          hasData: false,
        })),
        totalNet: 0,
        totalGross: 0,
        totalDeduction: 0,
        activeMonths: 0,
      });
      empPayrollMap.set(emp.id, Array(12).fill(null));
    });

    for (let m = 1; m <= 12; m++) {
      const p = `${selectedYear}-${String(m).padStart(2, '0')}`;
      const rows = computePayrollRows(
        p,
        empSource,
        attendance,
        kasbon,
        cateringOffDates,
        financeApprovals,
        settings,
      ).filter((r) => allowedIds.has(r.employee.id));

      const rowsWithActivity = rows.filter(
        (r) => r.grossPay > 0 || r.totalDeduction > 0 || r.netPay > 0,
      );
      const hasData = rowsWithActivity.length > 0;

      let baseWage = 0;
      let mealAllowance = 0;
      let fixedAllowance = 0;
      let overtimePay = 0;
      let grossPay = 0;
      let pph21Deducted = 0;
      let bpjsDeduction = 0;
      let totalDeduction = 0;
      let netPay = 0;

      rowsWithActivity.forEach((r) => {
        baseWage += r.baseDailyWageTotal;
        mealAllowance += r.mealAllowanceTotal;
        fixedAllowance += r.fixedAllowance;
        overtimePay += r.overtimePayTotal;
        grossPay += r.grossPay;
        pph21Deducted += r.pph21Deducted;
        bpjsDeduction += r.bpjsTotalDeduction;
        totalDeduction += r.totalDeduction;
        netPay += r.netPay;

        const mRow = empMatrixMap.get(r.employee.id);
        if (mRow) {
          mRow.monthsNet[m - 1] = r.netPay;
          if (mRow.monthsDetail) {
            mRow.monthsDetail[m - 1] = {
              monthIndex: m - 1,
              monthLabel: MONTH_NAMES_ID[m - 1],
              period: p,
              daysWorked:
                r.totalDaysPresent + r.totalDaysUnderHours + r.totalDaysSick + r.totalDaysLeave,
              baseWage: r.baseDailyWageTotal,
              mealAllowance: r.mealAllowanceTotal,
              fixedAllowance: r.fixedAllowance,
              overtimePay: r.overtimePayTotal,
              grossPay: r.grossPay,
              kasbonDeduction: r.kasbonDeduction,
              pph21Deducted: r.pph21Deducted,
              bpjsDeduction: r.bpjsTotalDeduction,
              totalDeduction: r.totalDeduction,
              netPay: r.netPay,
              hasData: true,
            };
          }
          mRow.totalNet += r.netPay;
          mRow.totalGross += r.grossPay;
          mRow.totalDeduction += r.totalDeduction;
          mRow.activeMonths += 1;
        }
        const pList = empPayrollMap.get(r.employee.id);
        if (pList) pList[m - 1] = r;
      });

      monthlyRows.push({
        period: p,
        monthLabel: MONTH_NAMES_ID[m - 1],
        shortLabel: MONTH_NAMES_ID[m - 1].slice(0, 3),
        employeeCount: rowsWithActivity.length,
        baseWage,
        mealAllowance,
        fixedAllowance,
        overtimePay,
        grossPay,
        pph21Deducted,
        bpjsDeduction,
        totalDeduction,
        netPay,
        hasData,
      });
    }

    const totals = monthlyRows.reduce(
      (acc, m) => ({
        baseWage: acc.baseWage + m.baseWage,
        mealAllowance: acc.mealAllowance + m.mealAllowance,
        fixedAllowance: acc.fixedAllowance + m.fixedAllowance,
        overtimePay: acc.overtimePay + m.overtimePay,
        grossPay: acc.grossPay + m.grossPay,
        pph21Deducted: acc.pph21Deducted + m.pph21Deducted,
        bpjsDeduction: acc.bpjsDeduction + m.bpjsDeduction,
        totalDeduction: acc.totalDeduction + m.totalDeduction,
        netPay: acc.netPay + m.netPay,
        filledMonths: acc.filledMonths + (m.hasData ? 1 : 0),
      }),
      {
        baseWage: 0,
        mealAllowance: 0,
        fixedAllowance: 0,
        overtimePay: 0,
        grossPay: 0,
        pph21Deducted: 0,
        bpjsDeduction: 0,
        totalDeduction: 0,
        netPay: 0,
        filledMonths: 0,
      },
    );

    return {
      monthlyRows,
      employeeMatrix: Array.from(empMatrixMap.values()),
      empPayrollMap,
      totals,
    };
  }, [
    selectedYear,
    employees,
    payrollRows,
    attendance,
    kasbon,
    cateringOffDates,
    financeApprovals,
    settings,
    bankFilter,
    search,
  ]);

  const activeAnnualEmp = useMemo(() => {
    if (annualComputed.employeeMatrix.length === 0) return null;
    return (
      annualComputed.employeeMatrix.find((r) => r.employee.id === selectedAnnualEmpId) ??
      annualComputed.employeeMatrix[0]
    );
  }, [annualComputed.employeeMatrix, selectedAnnualEmpId]);

  const activeAnnualEmpTotals = useMemo(() => {
    const details: AnnualEmployeeMonthDetail[] = activeAnnualEmp?.monthsDetail ?? [];
    return details.reduce(
      (acc, d) => ({
        daysWorked: acc.daysWorked + (d.hasData ? d.daysWorked : 0),
        baseWage: acc.baseWage + d.baseWage,
        mealAllowance: acc.mealAllowance + d.mealAllowance,
        fixedAllowance: acc.fixedAllowance + d.fixedAllowance,
        overtimePay: acc.overtimePay + d.overtimePay,
        grossPay: acc.grossPay + d.grossPay,
        kasbonDeduction: acc.kasbonDeduction + d.kasbonDeduction,
        pph21Deducted: acc.pph21Deducted + d.pph21Deducted,
        bpjsDeduction: acc.bpjsDeduction + d.bpjsDeduction,
        totalDeduction: acc.totalDeduction + d.totalDeduction,
        netPay: acc.netPay + d.netPay,
        filledMonths: acc.filledMonths + (d.hasData ? 1 : 0),
      }),
      {
        daysWorked: 0,
        baseWage: 0,
        mealAllowance: 0,
        fixedAllowance: 0,
        overtimePay: 0,
        grossPay: 0,
        kasbonDeduction: 0,
        pph21Deducted: 0,
        bpjsDeduction: 0,
        totalDeduction: 0,
        netPay: 0,
        filledMonths: 0,
      },
    );
  }, [activeAnnualEmp]);

  const handleExportCsv = () => {
    if (tab === 'annual') {
      if (annualMode === 'employee' && activeAnnualEmp) {
        const headers = [
          'Bulan',
          'Hari Kerja',
          'Upah Harian',
          'Uang Makan',
          'Tunjangan Tetap',
          'Lembur',
          'Bruto',
          'Kasbon',
          'PPh 21',
          'BPJS',
          'Total Potongan',
          'Gaji Bersih',
        ];
        const rows = (activeAnnualEmp.monthsDetail ?? []).map((d) => [
          `${d.monthLabel} ${selectedYear}`,
          d.hasData ? d.daysWorked : 0,
          d.baseWage,
          d.mealAllowance,
          d.fixedAllowance,
          d.overtimePay,
          d.grossPay,
          d.kasbonDeduction,
          d.pph21Deducted,
          d.bpjsDeduction,
          d.totalDeduction,
          d.netPay,
        ]);
        rows.push([
          `TOTAL ${selectedYear}`,
          activeAnnualEmpTotals.daysWorked,
          activeAnnualEmpTotals.baseWage,
          activeAnnualEmpTotals.mealAllowance,
          activeAnnualEmpTotals.fixedAllowance,
          activeAnnualEmpTotals.overtimePay,
          activeAnnualEmpTotals.grossPay,
          activeAnnualEmpTotals.kasbonDeduction,
          activeAnnualEmpTotals.pph21Deducted,
          activeAnnualEmpTotals.bpjsDeduction,
          activeAnnualEmpTotals.totalDeduction,
          activeAnnualEmpTotals.netPay,
        ]);
        downloadCsv(
          `Rekap_Gaji_${activeAnnualEmp.employee.name.replace(/\s+/g, '_')}_${selectedYear}.csv`,
          headers,
          rows,
        );
        return;
      }
      if (annualMode === 'monthly') {
        const headers = [
          'Bulan',
          'Karyawan',
          'Upah Harian',
          'Uang Makan',
          'Tunjangan Tetap',
          'Lembur',
          'Bruto',
          'PPh 21',
          'BPJS',
          'Total Potongan',
          'Gaji Bersih',
        ];
        const rows = annualComputed.monthlyRows.map((m) => [
          `${m.monthLabel} ${selectedYear}`,
          m.employeeCount,
          m.baseWage,
          m.mealAllowance,
          m.fixedAllowance,
          m.overtimePay,
          m.grossPay,
          m.pph21Deducted,
          m.bpjsDeduction,
          m.totalDeduction,
          m.netPay,
        ]);
        rows.push([
          `TOTAL ${selectedYear}`,
          '-',
          annualComputed.totals.baseWage,
          annualComputed.totals.mealAllowance,
          annualComputed.totals.fixedAllowance,
          annualComputed.totals.overtimePay,
          annualComputed.totals.grossPay,
          annualComputed.totals.pph21Deducted,
          annualComputed.totals.bpjsDeduction,
          annualComputed.totals.totalDeduction,
          annualComputed.totals.netPay,
        ]);
        downloadCsv(
          `Rekap_Gaji_Tahunan_${settings.companyName.replace(/\s+/g, '_')}_${selectedYear}.csv`,
          headers,
          rows,
        );
      } else {
        const headers = [
          'No',
          'NIK Karyawan',
          'Nama Karyawan',
          ...MONTH_NAMES_ID.map((m) => m.slice(0, 3)),
          'Total Gaji Bersih',
        ];
        const rows = annualComputed.employeeMatrix.map((r, i) => [
          i + 1,
          `'${r.employee.nikKaryawan}`,
          r.employee.name,
          ...r.monthsNet,
          r.totalNet,
        ]);
        downloadCsv(
          `Matriks_Gaji_Karyawan_${settings.companyName.replace(/\s+/g, '_')}_${selectedYear}.csv`,
          headers,
          rows,
        );
      }
      return;
    }

    const headers = ['No', 'NIK Karyawan', 'Nama Karyawan', 'Bank', 'No. Rekening', 'Gaji Bersih'];
    const rows = filtered.map((r, i) => [
      i + 1,
      `'${r.employee.nikKaryawan}`,
      r.employee.name,
      r.employee.bankName,
      `'${r.employee.bankAccount}`,
      r.netPay,
    ]);
    rows.push(['', '', 'TOTAL DANA TRANSFER', '', `${filtered.length} penerima`, totalTransfer]);
    downloadCsv(
      `Laporan_Gaji_Bank_${settings.companyName.replace(/\s+/g, '_')}_${period}.csv`,
      headers,
      rows,
    );
  };

  return (
    <div className="space-y-6">
      {/* Top KPI summary */}
      {tab === 'annual' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Gaji Bersih {selectedYear}</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-teal-800">
              {formatRupiah(annualComputed.totals.netPay)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Bruto {formatRupiah(annualComputed.totals.grossPay)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Upah Harian &amp; Tunjangan</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(annualComputed.totals.baseWage + annualComputed.totals.fixedAllowance)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tunj. {formatRupiah(annualComputed.totals.fixedAllowance)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Uang Makan &amp; Lembur</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(annualComputed.totals.mealAllowance + annualComputed.totals.overtimePay)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Makan {formatRupiah(annualComputed.totals.mealAllowance)} · Lembur{' '}
              {formatRupiah(annualComputed.totals.overtimePay)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Potongan &amp; Bulan Terisi</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-rose-700">
              - {formatRupiah(annualComputed.totals.totalDeduction)}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono">
              {annualComputed.totals.filledMonths} / 12 bulan memiliki data
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Dana Transfer Bank</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-teal-800">
              {formatRupiah(totalTransfer)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{filtered.length} rekening penerima</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Upah Harian</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(totalBase)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Diluar uang makan &amp; lembur</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Uang Makan (Terpisah)</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(totalMeal)}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Tarif {formatRupiah(settings.mealAllowanceRate)}/hari
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Kasbon &amp; Potongan</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-rose-700">
              - {formatRupiah(totalDeduction)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {totalPph21 > 0 || totalBpjs > 0
                ? [
                    totalPph21 > 0 ? `PPh 21 ${formatRupiah(totalPph21)}` : '',
                    totalBpjs > 0 ? `BPJS ${formatRupiah(totalBpjs)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'Kasbon & potongan disetujui HR'}
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setTab('bank')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'bank'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Laporan Transfer Bank
            </button>
            <button
              type="button"
              onClick={() => setTab('payroll')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'payroll'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rincian Penggajian Lengkap
            </button>
            <button
              type="button"
              onClick={() => setTab('annual')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                tab === 'annual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Rekap Tahunan (Jan–Des)</span>
            </button>
          </div>

          {tab === 'annual' && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Pilih tahun rekap gaji"
              className="h-9 px-3 text-sm font-mono font-medium bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau rekening..."
              className="h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 w-52"
            />
          </div>

          <select
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
          >
            <option value="ALL">Semua Bank</option>
            <option value="BCA">BCA</option>
            <option value="Mandiri">Mandiri</option>
            <option value="BRI">BRI</option>
            <option value="BNI">BNI</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (tab === 'annual') {
                exportAnnualPayrollExcel(
                  settings.companyName,
                  selectedYear,
                  annualComputed.monthlyRows,
                  annualComputed.employeeMatrix,
                );
              } else {
                exportBankPayrollExcel(settings.companyName, period, filtered);
              }
            }}
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {tab === 'annual' ? 'Excel Tahunan' : 'Download Excel'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Printable Report Area */}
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
                <p className="text-[11px] font-mono text-slate-500">Telp. {settings.companyPhone}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[#0B1220]">
                {tab === 'bank'
                  ? 'LAPORAN TRANSFER BANK'
                  : tab === 'annual' && annualMode === 'employee' && activeAnnualEmp
                  ? `REKAP GAJI JAN–DES ${selectedYear}`
                  : tab === 'annual'
                  ? `REKAP GAJI TAHUNAN ${selectedYear}`
                  : 'REKAPITULASI PENGGAJIAN'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {tab === 'annual' && annualMode === 'employee' && activeAnnualEmp
                  ? `${activeAnnualEmp.employee.name} (NIK ${activeAnnualEmp.employee.nikKaryawan})`
                  : tab === 'annual'
                  ? `Januari – Desember ${selectedYear}`
                  : `Periode ${formatPeriodLabel(period)}`}
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tab === 'bank'
                ? `Laporan Pembayaran Gaji untuk Bank — ${settings.companyName}`
                : tab === 'annual' && annualMode === 'employee' && activeAnnualEmp
                ? `Rekap Gaji Jan–Des ${selectedYear} — ${activeAnnualEmp.employee.name}`
                : tab === 'annual'
                ? `Rekapitulasi Gaji Per Karyawan (Januari – Desember ${selectedYear})`
                : `Rincian Perhitungan Penggajian — ${settings.companyName}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tab === 'annual' && annualMode === 'employee' && activeAnnualEmp ? (
                <>
                  NIK <span className="font-mono">{activeAnnualEmp.employee.nikKaryawan}</span> ·{' '}
                  {activeAnnualEmp.employee.position} · {activeAnnualEmpTotals.filledMonths}/12 bulan berdata · Total gaji bersih{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {formatRupiah(activeAnnualEmpTotals.netPay)}
                  </span>
                </>
              ) : tab === 'annual' ? (
                <>
                  {annualComputed.employeeMatrix.length} karyawan · {annualComputed.totals.filledMonths} dari 12 bulan memiliki data absensi · Total gaji bersih{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {formatRupiah(annualComputed.totals.netPay)}
                  </span>
                </>
              ) : (
                <>
                  Periode {formatPeriodLabel(period)} · {filtered.length} karyawan penerima · Total dana{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {formatRupiah(totalTransfer)}
                  </span>
                </>
              )}
            </p>
          </div>
          {tab === 'annual' ? (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAnnualMode('matrix')}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    annualMode === 'matrix'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Karyawan (Jan–Des)
                </button>
                <button
                  type="button"
                  onClick={() => setAnnualMode('employee')}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    annualMode === 'employee'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Rincian per Orang
                </button>
                <button
                  type="button"
                  onClick={() => setAnnualMode('monthly')}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    annualMode === 'monthly'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ringkasan Bulan
                </button>
              </div>
              {annualMode === 'employee' && annualComputed.employeeMatrix.length > 0 && (
                <select
                  aria-label="Pilih karyawan"
                  value={activeAnnualEmp?.employee.id ?? ''}
                  onChange={(e) => setSelectedAnnualEmpId(e.target.value)}
                  className="h-8 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 max-w-[220px]"
                >
                  {annualComputed.employeeMatrix.map((row) => (
                    <option key={row.employee.id} value={row.employee.id}>
                      {row.employee.name} ({row.employee.nikKaryawan})
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 no-print">
              Format final transfer mengikuti ketentuan bank perusahaan.
            </p>
          )}
        </div>

        {tab === 'annual' ? (
          annualMode === 'employee' && activeAnnualEmp ? (
            <div>
              {activeAnnualEmpTotals.filledMonths < 12 && (
                <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-100 text-xs text-slate-600 no-print flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Menampilkan rincian gaji 12 bulan (Januari–Desember {selectedYear}) untuk{' '}
                    <strong>{activeAnnualEmp.employee.name}</strong>. Bulan bertanda <strong>-</strong> belum memiliki data absensi.
                  </span>
                  <button
                    type="button"
                    onClick={() => setAnnualMode('matrix')}
                    className="font-medium text-teal-700 hover:underline whitespace-nowrap"
                  >
                    ← Kembali ke Semua Karyawan
                  </button>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 tracking-wide">
                      <th className="py-3 px-4 whitespace-nowrap">Bulan</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Hadir</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Upah Harian</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Uang Makan</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Tunjangan</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Lembur</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Bruto</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Kasbon</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">PPh 21</th>
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">BPJS</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Gaji Bersih</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeAnnualEmp.monthsDetail ?? []).map((d) => {
                      const slipRow =
                        annualComputed.empPayrollMap.get(activeAnnualEmp.employee.id)?.[
                          d.monthIndex
                        ] ?? null;
                      return (
                        <tr
                          key={d.period}
                          className={d.hasData ? 'hover:bg-slate-50/80' : 'text-slate-400'}
                        >
                          <td className="py-2.5 px-4 font-medium whitespace-nowrap">
                            {d.monthLabel} {selectedYear}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.hasData ? `${d.daysWorked} hr` : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.hasData ? formatRupiah(d.baseWage) : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.hasData ? formatRupiah(d.mealAllowance) : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.hasData ? formatRupiah(d.fixedAllowance) : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.hasData && d.overtimePay > 0 ? formatRupiah(d.overtimePay) : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                            {d.hasData ? formatRupiah(d.grossPay) : '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.kasbonDeduction > 0 ? (
                              <span className="text-rose-700">- {formatRupiah(d.kasbonDeduction)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.pph21Deducted > 0 ? (
                              <span className="text-rose-700">- {formatRupiah(d.pph21Deducted)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {d.bpjsDeduction > 0 ? (
                              <span className="text-rose-700">- {formatRupiah(d.bpjsDeduction)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                            {d.hasData ? (
                              <span className="text-teal-800">{formatRupiah(d.netPay)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                            {d.hasData && slipRow ? (
                              <button
                                type="button"
                                onClick={() => onOpenPayslip(slipRow)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md"
                              >
                                <FileText className="w-3 h-3" />
                                Slip
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">Belum ada</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                      <td className="py-3 px-4 whitespace-nowrap">TOTAL {selectedYear}</td>
                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        {activeAnnualEmpTotals.daysWorked} hr
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.baseWage)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.mealAllowance)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.fixedAllowance)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.overtimePay)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.grossPay)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                        {activeAnnualEmpTotals.kasbonDeduction > 0
                          ? `- ${formatRupiah(activeAnnualEmpTotals.kasbonDeduction)}`
                          : '-'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                        {activeAnnualEmpTotals.pph21Deducted > 0
                          ? `- ${formatRupiah(activeAnnualEmpTotals.pph21Deducted)}`
                          : '-'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                        {activeAnnualEmpTotals.bpjsDeduction > 0
                          ? `- ${formatRupiah(activeAnnualEmpTotals.bpjsDeduction)}`
                          : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                        {formatRupiah(activeAnnualEmpTotals.netPay)}
                      </td>
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : annualMode === 'monthly' ? (
            <div>
              {annualComputed.totals.filledMonths < 12 && (
                <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-100 text-xs text-slate-600 no-print">
                  Bulan yang bertanda <strong>Belum ada data</strong> akan terisi otomatis begitu file absensi X105 atau log kehadiran bulan tersebut dimasukkan.
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 tracking-wide">
                      <th className="py-3 px-4">Bulan</th>
                      <th className="py-3 px-3 text-right">Karyawan</th>
                      <th className="py-3 px-3 text-right">Upah Harian</th>
                      <th className="py-3 px-3 text-right">Uang Makan</th>
                      <th className="py-3 px-3 text-right">Tunjangan</th>
                      <th className="py-3 px-3 text-right">Lembur</th>
                      <th className="py-3 px-3 text-right">Potongan</th>
                      <th className="py-3 px-4 text-right">Gaji Bersih</th>
                      <th className="py-3 px-4 text-right no-print">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {annualComputed.monthlyRows.map((m) => {
                      const isLocked = Boolean(lockedPeriods[m.period]);
                      return (
                        <tr
                          key={m.period}
                          className={m.hasData ? 'hover:bg-slate-50/80' : 'text-slate-400'}
                        >
                          <td className="py-3 px-4 font-medium whitespace-nowrap">
                            {m.monthLabel} {selectedYear}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData ? `${m.employeeCount} org` : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData ? formatRupiah(m.baseWage) : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData ? formatRupiah(m.mealAllowance) : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData ? formatRupiah(m.fixedAllowance) : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData ? formatRupiah(m.overtimePay) : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {m.hasData && m.totalDeduction > 0 ? (
                              <span className="text-rose-700">- {formatRupiah(m.totalDeduction)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                            {m.hasData ? (
                              <span className="text-slate-900">{formatRupiah(m.netPay)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-3 px-4 text-right text-xs whitespace-nowrap no-print">
                            {m.hasData ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onSelectPeriod) onSelectPeriod(m.period);
                                  setTab('bank');
                                }}
                                className={`font-medium hover:underline ${
                                  isLocked ? 'text-amber-700' : 'text-teal-700'
                                }`}
                              >
                                {isLocked ? 'Terkunci · Buka' : 'Lihat Bulan'}
                              </button>
                            ) : (
                              <span>Belum ada data</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                      <td className="py-3.5 px-4">TOTAL {selectedYear}</td>
                      <td className="py-3.5 px-3 text-right font-mono">
                        {annualComputed.totals.filledMonths} bln
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.baseWage)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.mealAllowance)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.fixedAllowance)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.overtimePay)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                        - {formatRupiah(annualComputed.totals.totalDeduction)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.netPay)}
                      </td>
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : (
            <div>
              <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-100 text-xs text-slate-600 no-print">
                Klik nama karyawan mana pun untuk melihat rincian lengkap gaji <strong>Januari–Desember {selectedYear}</strong> (upah harian, uang makan, lembur, potongan, dan slip bulanan).
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 tracking-wide">
                      <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[190px]">
                        Karyawan
                      </th>
                      {MONTH_NAMES_ID.map((m) => (
                        <th key={m} className="py-3 px-2.5 text-right whitespace-nowrap">
                          {m.slice(0, 3)}
                        </th>
                      ))}
                      <th className="py-3 px-4 text-right whitespace-nowrap bg-slate-100/80 text-slate-800">
                        Total {selectedYear}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {annualComputed.employeeMatrix.map((row) => (
                      <tr
                        key={row.employee.id}
                        onClick={() => {
                          setSelectedAnnualEmpId(row.employee.id);
                          setAnnualMode('employee');
                        }}
                        className="hover:bg-teal-50/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4 sticky left-0 bg-white z-10 whitespace-nowrap">
                          <p className="font-semibold text-teal-800 hover:underline text-[13px]">
                            {row.employee.name}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">
                            {row.employee.nikKaryawan} · {row.employee.bankName}
                          </p>
                        </td>
                        {row.monthsNet.map((val, idx) => (
                          <td
                            key={idx}
                            className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                          >
                            {val > 0 ? (
                              <span className="text-slate-800">
                                {new Intl.NumberFormat('id-ID').format(Math.round(val))}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-teal-800 bg-slate-50/80 whitespace-nowrap">
                          {formatRupiah(row.totalNet)}
                        </td>
                      </tr>
                    ))}
                    {annualComputed.employeeMatrix.length === 0 && (
                      <tr>
                        <td colSpan={14} className="py-10 text-center text-sm text-slate-500">
                          Tidak ada karyawan yang sesuai filter pencarian.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                      <td className="py-3 px-4 sticky left-0 bg-slate-50 z-10">
                        TOTAL ({annualComputed.employeeMatrix.length} kary.)
                      </td>
                      {annualComputed.monthlyRows.map((m) => (
                        <td
                          key={m.period}
                          className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                        >
                          {m.netPay > 0
                            ? new Intl.NumberFormat('id-ID').format(Math.round(m.netPay))
                            : '-'}
                        </td>
                      ))}
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-800 bg-slate-100 whitespace-nowrap">
                        {formatRupiah(annualComputed.totals.netPay)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )
        ) : tab === 'bank' ? (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 sm:hidden no-print">
              {filtered.map((row, idx) => (
                <div key={row.employee.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 truncate">
                        {idx + 1}. {row.employee.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        NIK {row.employee.nikKaryawan} · {row.employee.department}
                      </p>
                    </div>
                    <p className="font-mono tabular-nums text-sm font-semibold text-teal-800 whitespace-nowrap">
                      {formatRupiah(row.netPay)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span className="font-mono">
                      {row.employee.bankName} · {row.employee.bankAccount}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenPayslip(row)}
                      className="font-medium text-teal-700"
                    >
                      Lihat Slip
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto print:block">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                    <th className="py-3 px-4 w-12">No.</th>
                    <th className="py-3 px-4">NIK Karyawan</th>
                    <th className="py-3 px-4">Nama Karyawan</th>
                    <th className="py-3 px-4">Bank</th>
                    <th className="py-3 px-4">No. Rekening</th>
                    <th className="py-3 px-4 text-right">Gaji Bersih</th>
                    <th className="py-3 px-4 text-right no-print">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((row, idx) => (
                    <tr key={row.employee.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {row.employee.nikKaryawan}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{row.employee.name}</p>
                        <p className="text-[11px] text-slate-500">{row.employee.department}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {row.employee.bankName}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {row.employee.bankAccount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(row.netPay)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                        <button
                          type="button"
                          onClick={() => onOpenPayslip(row)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Slip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={5} className="py-3.5 px-4">
                      TOTAL DANA TRANSFER ({filtered.length} rekening penerima)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                      {formatRupiah(totalTransfer)}
                    </td>
                    <td className="no-print" />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Bank breakdown footer */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/50 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {bankSummary.map((b) => (
                <div key={b.bank}>
                  <p className="text-xs text-slate-500">
                    {b.bank} · {b.count} rekening
                  </p>
                  <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {formatRupiah(b.total)}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Karyawan</th>
                  <th className="py-3 px-3 text-right">Hadir</th>
                  <th className="py-3 px-3 text-right">Upah Harian</th>
                  <th className="py-3 px-3 text-right">Uang Makan</th>
                  <th className="py-3 px-3 text-right">Tunjangan</th>
                  <th className="py-3 px-3 text-right">Lembur</th>
                  <th className="py-3 px-3 text-right">Potongan</th>
                  <th className="py-3 px-4 text-right">Gaji Bersih</th>
                  <th className="py-3 px-4 text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{row.employee.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        NIK {row.employee.nikKaryawan} · {row.employee.department}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.totalDaysPresent + row.totalDaysUnderHours} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatRupiah(row.baseDailyWageTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatRupiah(row.mealAllowanceTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatRupiah(row.fixedAllowance)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      <p>{formatRupiah(row.overtimePayTotal)}</p>
                      {row.totalOvertimeHours > 0 && (
                        <p className="text-[11px] text-teal-700 font-medium">
                          {row.totalOvertimeHours} jam
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                      <p>{row.totalDeduction > 0 ? `- ${formatRupiah(row.totalDeduction)}` : '-'}</p>
                      {row.pph21Deducted > 0 && (
                        <p className="text-[10px] text-slate-500">
                          PPh 21: {formatRupiah(row.pph21Deducted)}
                        </p>
                      )}
                      {row.bpjsTotalDeduction > 0 && (
                        <p className="text-[10px] text-slate-500">
                          BPJS: {formatRupiah(row.bpjsTotalDeduction)}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.netPay)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => onOpenPayslip(row)}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline"
                      >
                        Lihat Slip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Print-only 3-column Corporate Signature Block */}
        <div className="hidden print-only px-6 pt-8 pb-6 grid grid-cols-3 gap-8 text-center text-xs text-slate-600">
          <div>
            <p>Disiapkan oleh HR,</p>
            <div className="h-14" />
            <p className="border-t border-slate-300 pt-1.5 font-semibold text-slate-900">
              {settings.hrManagerName}
            </p>
          </div>
          <div>
            <p>Diperiksa Finance,</p>
            <div className="h-14" />
            <p className="border-t border-slate-300 pt-1.5 font-semibold text-slate-900">
              {settings.financeManagerName}
            </p>
          </div>
          <div>
            <p>Mengetahui Pimpinan,</p>
            <div className="h-14" />
            <p className="border-t border-slate-300 pt-1.5 font-semibold text-slate-900">
              Direksi {settings.companyName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
