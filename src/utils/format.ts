import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  ComplaintCategory,
  Employee,
  MealReason,
  ParsedX105Row,
  PayrollRow,
  ComputedAttendanceRow,
} from '../types/hris';

export const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(amount));
}

export function formatPeriodLabel(period: string): string {
  const [yearStr, monthStr] = period.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  if (!year || monthIdx < 0 || monthIdx > 11) return period;
  return `${MONTH_NAMES_ID[monthIdx]} ${year}`;
}

export function formatDateId(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || month < 0 || month > 11 || !day) return dateStr;
  return `${day} ${MONTH_NAMES_ID[month].slice(0, 3)} ${year}`;
}

export function formatDateWithDayId(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const d = new Date(year, month, day);
  return `${DAY_NAMES_ID[d.getDay()].slice(0, 3)}, ${day} ${MONTH_NAMES_ID[month].slice(0, 3)}`;
}

export function isFridayDate(dateStr: string): boolean {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return false;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return dt.getDay() === 5;
}

export function getRequiredHoursForDate(
  dateStr: string,
  regularHours = 9,
  fridayHours = 9.5,
): number {
  return isFridayDate(dateStr) ? fridayHours : regularHours;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'KP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function timeToMinutes(timeStr: string): number | null {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) return null;
  const [h, m] = timeStr.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Total elapsed attendance duration from clock-in to clock-out.
 * Target perusahaan: 9 jam (Senin-Kamis, Sabtu-Minggu), 9.5 jam (Jumat).
 */
export function calculateWorkHours(clockIn: string, clockOut: string): number {
  const start = timeToMinutes(clockIn);
  const end = timeToMinutes(clockOut);
  if (start === null || end === null) return 0;
  let diff = end - start;
  if (diff < 0) diff += 24 * 60; // crosses midnight
  return Math.max(0, Math.round((diff / 60) * 100) / 100);
}

export function getStatusLabel(status: AttendanceStatus): string {
  switch (status) {
    case AttendanceStatus.PRESENT:
      return 'Hadir';
    case AttendanceStatus.UNDER_HOURS:
      return 'Kurang Jam';
    case AttendanceStatus.PERMIT:
      return 'Izin';
    case AttendanceStatus.SICK:
      return 'Sakit';
    case AttendanceStatus.LEAVE:
      return 'Cuti';
    case AttendanceStatus.OFF:
      return 'OFF';
    case AttendanceStatus.ABSENT:
      return 'Tidak Hadir';
  }
}

export function getComplaintCategoryLabel(cat: ComplaintCategory): string {
  switch (cat) {
    case 'LUPA_MASUK':
      return 'Lupa Absen Masuk';
    case 'LUPA_PULANG':
      return 'Lupa Absen Pulang';
    case 'SALAH_JAM':
      return 'Koreksi Jam Kerja';
    case 'LEMBUR':
      return 'Pengajuan Lembur';
    case 'LAINNYA':
      return 'Lainnya';
  }
}

export function getDatesBetween(startDate: string, endDate: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return [];
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const limit = new Date(ey, em - 1, ed);
  if (cursor > limit) return [startDate];
  const dates: string[] = [];
  let guard = 0;
  while (cursor <= limit && guard < 31) {
    const yy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${yy}-${mm}-${dd}`);
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function getMealReasonLabel(reason: MealReason): string {
  switch (reason) {
    case MealReason.AFTER_NOON:
      return 'Masuk > 12.00';
    case MealReason.CATERING_OFF:
      return 'Catering Libur (≤ 12.00)';
    case MealReason.NONE:
      return 'Tidak Ada';
  }
}

export function getDaysInPeriod(period: string): string[] {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return [];
  const total = new Date(y, m, 0).getDate();
  const list: string[] = [];
  for (let d = 1; d <= total; d++) {
    list.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return list;
}

export function getPeriodDateRange(
  period: string,
  cutoffEndDay?: number,
): { startDate: string; endDate: string; isCustom: boolean } {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) {
    return { startDate: `${period}-01`, endDate: `${period}-31`, isCustom: false };
  }
  const mm = String(m).padStart(2, '0');
  const lastDay = new Date(y, m, 0).getDate();
  const cutoff = Number(cutoffEndDay) || 0;

  if (cutoff <= 0 || cutoff >= 29) {
    return {
      startDate: `${y}-${mm}-01`,
      endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
      isCustom: false,
    };
  }

  const endDay = Math.min(cutoff, lastDay);
  const endDate = `${y}-${mm}-${String(endDay).padStart(2, '0')}`;

  const prevMonth = m === 1 ? 12 : m - 1;
  const prevYear = m === 1 ? y - 1 : y;
  const prevLastDay = new Date(prevYear, prevMonth, 0).getDate();
  const startDay = cutoff + 1;

  if (startDay > prevLastDay) {
    return {
      startDate: `${y}-${mm}-01`,
      endDate,
      isCustom: true,
    };
  }

  const startDate = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
  return { startDate, endDate, isCustom: true };
}

export function isDateInPeriod(
  dateStr: string,
  period: string,
  cutoffEndDay?: number,
): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const cutoff = Number(cutoffEndDay) || 0;
  if (cutoff <= 0 || cutoff >= 29) {
    return dateStr.startsWith(period);
  }
  const { startDate, endDate } = getPeriodDateRange(period, cutoff);
  return dateStr >= startDate && dateStr <= endDate;
}

export function getDatesInPeriodRange(period: string, cutoffEndDay?: number): string[] {
  const { startDate, endDate, isCustom } = getPeriodDateRange(period, cutoffEndDay);
  if (!isCustom) return getDaysInPeriod(period);

  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const limit = new Date(ey, em - 1, ed);
  const dates: string[] = [];
  let guard = 0;

  while (cursor <= limit && guard < 62) {
    const yy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${yy}-${mm}-${dd}`);
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function formatPeriodRangeLabel(period: string, cutoffEndDay?: number): string {
  const { startDate, endDate } = getPeriodDateRange(period, cutoffEndDay);
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (!sy || !ey || sm < 1 || sm > 12 || em < 1 || em > 12) return formatPeriodLabel(period);

  const sMonth = MONTH_NAMES_ID[sm - 1].slice(0, 3);
  const eMonth = MONTH_NAMES_ID[em - 1].slice(0, 3);

  if (sy === ey && sm === em) {
    return `${sd} – ${ed} ${eMonth} ${ey}`;
  }
  if (sy === ey) {
    return `${sd} ${sMonth} – ${ed} ${eMonth} ${ey}`;
  }
  return `${sd} ${sMonth} ${sy} – ${ed} ${eMonth} ${ey}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function terbilangRupiah(value: number): string {
  const n = Math.floor(Math.max(0, Number.isFinite(value) ? value : 0));
  if (n === 0) return 'Nol rupiah';
  const units = [
    '',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];
  const spell = (num: number): string => {
    if (num < 12) return units[num];
    if (num < 20) return `${units[num - 10]} belas`;
    if (num < 100) return `${units[Math.floor(num / 10)]} puluh${num % 10 ? ` ${spell(num % 10)}` : ''}`;
    if (num < 200) return `seratus${num - 100 ? ` ${spell(num - 100)}` : ''}`;
    if (num < 1000) return `${units[Math.floor(num / 100)]} ratus${num % 100 ? ` ${spell(num % 100)}` : ''}`;
    if (num < 2000) return `seribu${num - 1000 ? ` ${spell(num - 1000)}` : ''}`;
    if (num < 1_000_000) return `${spell(Math.floor(num / 1000))} ribu${num % 1000 ? ` ${spell(num % 1000)}` : ''}`;
    if (num < 1_000_000_000) return `${spell(Math.floor(num / 1_000_000))} juta${num % 1_000_000 ? ` ${spell(num % 1_000_000)}` : ''}`;
    return `${spell(Math.floor(num / 1_000_000_000))} miliar${num % 1_000_000_000 ? ` ${spell(num % 1_000_000_000)}` : ''}`;
  };
  const words = spell(n).replace(/\s+/g, ' ').trim();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} rupiah`;
}

export function getAvatarTone(key: string): string {
  const tones = [
    'bg-slate-100 text-slate-700 border-slate-200',
    'bg-teal-50 text-teal-800 border-teal-200/80',
    'bg-sky-50 text-sky-800 border-sky-200/80',
    'bg-indigo-50 text-indigo-800 border-indigo-200/80',
    'bg-stone-100 text-stone-700 border-stone-200',
  ];
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 997;
  return tones[h % tones.length];
}

export function exportBankPayrollExcel(
  companyName: string,
  period: string,
  rows: PayrollRow[],
): void {
  const totalTransfer = rows.reduce((sum, r) => sum + r.netPay, 0);

  const bankData: Record<string, string | number>[] = rows.map((row, index) => ({
    No: index + 1,
    'NIK Karyawan': row.employee.nikKaryawan,
    'Nama Karyawan': row.employee.name,
    Bank: row.employee.bankName,
    'No. Rekening': row.employee.bankAccount,
    'Gaji Bersih (Rp)': row.netPay,
  }));

  bankData.push({
    No: '',
    'NIK Karyawan': '',
    'Nama Karyawan': 'TOTAL DANA TRANSFER',
    Bank: '',
    'No. Rekening': `${rows.length} Penerima`,
    'Gaji Bersih (Rp)': totalTransfer,
  });

  const detailData = rows.map((row, index) => ({
    No: index + 1,
    'NIK Karyawan': row.employee.nikKaryawan,
    'NIK KTP': row.employee.nikKtp,
    'Nama Karyawan': row.employee.name,
    Departemen: row.employee.department,
    PTKP: row.employee.ptkpStatus,
    'Hari Hadir': row.totalDaysPresent + row.totalDaysUnderHours,
    'Hari Kurang Jam': row.totalDaysUnderHours,
    Sakit: row.totalDaysSick,
    Cuti: row.totalDaysLeave,
    Izin: row.totalDaysPermit,
    'Hari OFF': row.totalDaysOff,
    'Tidak Hadir': row.totalDaysAbsent,
    'Upah Harian Total (Rp)': row.baseDailyWageTotal,
    'Uang Makan (Rp)': row.mealAllowanceTotal,
    'Tunjangan Tetap (Rp)': row.fixedAllowance,
    'Lembur (Rp)': row.overtimePayTotal,
    'Potongan BPJS (Rp)': row.bpjsTotalDeduction,
    'Total Potongan (Rp)': row.totalDeduction,
    'Gaji Bersih (Rp)': row.netPay,
  }));

  const wb = XLSX.utils.book_new();
  const wsBank = XLSX.utils.json_to_sheet(bankData);
  wsBank['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 26 },
    { wch: 12 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBank, 'Transfer Bank');

  const wsDetail = XLSX.utils.json_to_sheet(detailData);
  wsDetail['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 20 },
    { wch: 24 },
    { wch: 18 },
    { wch: 8 },
    { wch: 11 },
    { wch: 15 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 10 },
    { wch: 12 },
    { wch: 20 },
    { wch: 17 },
    { wch: 19 },
    { wch: 14 },
    { wch: 18 },
    { wch: 19 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Rincian Payroll');

  const safeCompany = companyName.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `Laporan_Gaji_Bank_${safeCompany}_${period}.xlsx`);
}

export interface AnnualMonthSummary {
  period: string;
  monthLabel: string;
  shortLabel: string;
  employeeCount: number;
  baseWage: number;
  mealAllowance: number;
  fixedAllowance: number;
  overtimePay: number;
  grossPay: number;
  pph21Deducted: number;
  bpjsDeduction: number;
  totalDeduction: number;
  netPay: number;
  hasData: boolean;
}

export interface AnnualEmployeeMonthDetail {
  monthIndex: number;
  monthLabel: string;
  period: string;
  daysWorked: number;
  baseWage: number;
  mealAllowance: number;
  fixedAllowance: number;
  overtimePay: number;
  grossPay: number;
  kasbonDeduction: number;
  pph21Deducted: number;
  bpjsDeduction: number;
  totalDeduction: number;
  netPay: number;
  hasData: boolean;
}

export interface AnnualEmployeeMatrixRow {
  employee: Employee;
  monthsNet: number[];
  monthsDetail?: AnnualEmployeeMonthDetail[];
  totalNet: number;
  totalGross: number;
  totalDeduction: number;
  activeMonths: number;
}

export function exportAnnualPayrollExcel(
  companyName: string,
  year: string,
  monthlyRows: AnnualMonthSummary[],
  employeeMatrix: AnnualEmployeeMatrixRow[],
): void {
  const sumMonths = monthlyRows.reduce(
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
    },
  );

  const monthSheet: Record<string, string | number>[] = monthlyRows.map((m) => ({
    Bulan: `${m.monthLabel} ${year}`,
    'Jml Karyawan': m.employeeCount,
    'Upah Harian (Rp)': m.baseWage,
    'Uang Makan (Rp)': m.mealAllowance,
    'Tunjangan Tetap (Rp)': m.fixedAllowance,
    'Lembur (Rp)': m.overtimePay,
    'Total Bruto (Rp)': m.grossPay,
    'PPh 21 (Rp)': m.pph21Deducted,
    'BPJS (Rp)': m.bpjsDeduction,
    'Total Potongan (Rp)': m.totalDeduction,
    'Gaji Bersih (Rp)': m.netPay,
  }));

  monthSheet.push({
    Bulan: `TOTAL ${year}`,
    'Jml Karyawan': '-',
    'Upah Harian (Rp)': sumMonths.baseWage,
    'Uang Makan (Rp)': sumMonths.mealAllowance,
    'Tunjangan Tetap (Rp)': sumMonths.fixedAllowance,
    'Lembur (Rp)': sumMonths.overtimePay,
    'Total Bruto (Rp)': sumMonths.grossPay,
    'PPh 21 (Rp)': sumMonths.pph21Deducted,
    'BPJS (Rp)': sumMonths.bpjsDeduction,
    'Total Potongan (Rp)': sumMonths.totalDeduction,
    'Gaji Bersih (Rp)': sumMonths.netPay,
  });

  const matrixSheet: Record<string, string | number>[] = employeeMatrix.map((row, idx) => {
    const entry: Record<string, string | number> = {
      No: idx + 1,
      'NIK Karyawan': row.employee.nikKaryawan,
      'Nama Karyawan': row.employee.name,
      Departemen: row.employee.department,
      Bank: row.employee.bankName,
    };
    MONTH_NAMES_ID.forEach((mName, i) => {
      entry[mName.slice(0, 3)] = row.monthsNet[i] || 0;
    });
    entry['Total Bruto (Rp)'] = row.totalGross;
    entry['Total Potongan (Rp)'] = row.totalDeduction;
    entry['Total Gaji Bersih (Rp)'] = row.totalNet;
    return entry;
  });

  const totalMatrixRow: Record<string, string | number> = {
    No: '',
    'NIK Karyawan': '',
    'Nama Karyawan': `TOTAL SETAHUN ${year}`,
    Departemen: '',
    Bank: `${employeeMatrix.length} Karyawan`,
  };
  MONTH_NAMES_ID.forEach((mName, i) => {
    totalMatrixRow[mName.slice(0, 3)] = employeeMatrix.reduce((s, r) => s + (r.monthsNet[i] || 0), 0);
  });
  totalMatrixRow['Total Bruto (Rp)'] = employeeMatrix.reduce((s, r) => s + r.totalGross, 0);
  totalMatrixRow['Total Potongan (Rp)'] = employeeMatrix.reduce((s, r) => s + r.totalDeduction, 0);
  totalMatrixRow['Total Gaji Bersih (Rp)'] = employeeMatrix.reduce((s, r) => s + r.totalNet, 0);
  matrixSheet.push(totalMatrixRow);

  const detailSheet: Record<string, string | number>[] = [];
  employeeMatrix.forEach((row) => {
    (row.monthsDetail ?? []).forEach((d) => {
      detailSheet.push({
        'NIK Karyawan': row.employee.nikKaryawan,
        'Nama Karyawan': row.employee.name,
        Departemen: row.employee.department,
        Bulan: `${d.monthLabel} ${year}`,
        'Hari Kerja': d.hasData ? d.daysWorked : 0,
        'Upah Harian (Rp)': d.baseWage,
        'Uang Makan (Rp)': d.mealAllowance,
        'Tunjangan Tetap (Rp)': d.fixedAllowance,
        'Lembur (Rp)': d.overtimePay,
        'Bruto (Rp)': d.grossPay,
        'Kasbon (Rp)': d.kasbonDeduction,
        'PPh 21 (Rp)': d.pph21Deducted,
        'BPJS (Rp)': d.bpjsDeduction,
        'Total Potongan (Rp)': d.totalDeduction,
        'Gaji Bersih (Rp)': d.netPay,
      });
    });
  });

  const wb = XLSX.utils.book_new();
  const wsMatrix = XLSX.utils.json_to_sheet(matrixSheet);
  wsMatrix['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 10 },
    ...Array.from({ length: 12 }, () => ({ wch: 14 })),
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Matriks Karyawan');

  if (detailSheet.length > 0) {
    const wsDetail = XLSX.utils.json_to_sheet(detailSheet);
    wsDetail['!cols'] = [
      { wch: 15 },
      { wch: 24 },
      { wch: 16 },
      { wch: 16 },
      { wch: 11 },
      { wch: 16 },
      { wch: 15 },
      { wch: 18 },
      { wch: 14 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail per Karyawan');
  }

  const wsMonth = XLSX.utils.json_to_sheet(monthSheet);
  wsMonth['!cols'] = [
    { wch: 18 },
    { wch: 13 },
    { wch: 18 },
    { wch: 16 },
    { wch: 19 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 18 },
    { wch: 19 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMonth, 'Rekap per Bulan');

  const safeCompany = companyName.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `Rekap_Gaji_Tahunan_${safeCompany}_${year}.xlsx`);
}

export function exportAttendanceExcel(
  companyName: string,
  period: string,
  summaryRows: PayrollRow[],
  dailyRows: ComputedAttendanceRow[],
): void {
  const empNikMap = new Map<string, string>();
  summaryRows.forEach((r) => empNikMap.set(r.employee.id, r.employee.nikKaryawan));

  const summarySheet = summaryRows.map((row, idx) => ({
    No: idx + 1,
    'NIK Karyawan': row.employee.nikKaryawan,
    'NIK KTP': row.employee.nikKtp,
    'Nama Karyawan': row.employee.name,
    Departemen: row.employee.department,
    'Target Jam Total': Number(row.totalRequiredHours.toFixed(1)),
    'Jam Aktual Total': Number(row.totalWorkHours.toFixed(1)),
    'Total Lembur (Jam)': Number(row.totalOvertimeHours.toFixed(1)),
    'Upah Lembur (Rp)': row.overtimePayTotal,
    'Hari Hadir': row.totalDaysPresent + row.totalDaysUnderHours,
    'Hari Kurang Jam': row.totalDaysUnderHours,
    'Total Kurang (Menit)': row.totalShortMinutes,
    Sakit: row.totalDaysSick,
    Cuti: row.totalDaysLeave,
    Izin: row.totalDaysPermit,
    'Hari OFF': row.totalDaysOff,
    'Tidak Hadir': row.totalDaysAbsent,
    'Uang Makan (Rp)': row.mealAllowanceTotal,
    'Total Upah Harian (Rp)': row.baseDailyWageTotal,
  }));

  const detailSheet = dailyRows.map((r) => ({
    Tanggal: r.date,
    Hari: DAY_NAMES_ID[
      new Date(Number(r.date.slice(0, 4)), Number(r.date.slice(5, 7)) - 1, Number(r.date.slice(8, 10))).getDay()
    ],
    'NIK Karyawan': empNikMap.get(r.employeeId) || r.employeeId,
    'Nama Karyawan': r.employeeName,
    Departemen: r.department,
    'Jam Masuk': r.clockIn || '-',
    'Jam Pulang': r.clockOut || '-',
    'Target Jam': r.requiredHours || '-',
    'Jam Aktual': r.workHours || '-',
    'Lembur (Jam)': r.overtimeHours || 0,
    'Status Lembur':
      r.overtimeHours > 0
        ? r.overtimeStatus === 'DISETUJUI'
          ? 'Disetujui Admin'
          : r.overtimeStatus === 'DITOLAK'
          ? 'Ditolak'
          : 'Menunggu Admin'
        : '-',
    'Lembur Dibayar (Jam)': r.overtimeApprovedHours || 0,
    'Upah Lembur (Rp)': r.overtimePay || 0,
    Status: getStatusLabel(r.status),
    'Kurang (Menit)': r.shortMinutes,
    'Keterangan Uang Makan': getMealReasonLabel(r.mealReason),
    'Uang Makan (Rp)': r.mealAllowance,
    'Upah Harian (Rp)': r.dailyWageEarned,
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summarySheet);
  wsSummary['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 20 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
    { wch: 17 },
    { wch: 17 },
    { wch: 11 },
    { wch: 15 },
    { wch: 19 },
    { wch: 10 },
    { wch: 12 },
    { wch: 17 },
    { wch: 21 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Bulanan');

  const wsDetail = XLSX.utils.json_to_sheet(detailSheet);
  wsDetail['!cols'] = [
    { wch: 12 },
    { wch: 10 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 13 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 24 },
    { wch: 17 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Log Harian');

  const safeCompany = companyName.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `Rekap_Absensi_${safeCompany}_${period}.xlsx`);
}

export function parseX105FileContent(content: string, employees: Employee[]): ParsedX105Row[] {
  const byPin = new Map<string, Employee>();
  const byId = new Map<string, Employee>();
  employees.forEach((emp) => {
    byPin.set(emp.fingerprintPin.trim(), emp);
    byId.set(emp.id.trim().toUpperCase(), emp);
    if (emp.nikKaryawan) byId.set(emp.nikKaryawan.trim().toUpperCase(), emp);
  });

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const looksLikeAttlog = lines.some(
    (line) => /\t/.test(line) && /\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(line),
  );

  if (looksLikeAttlog) {
    const grouped = new Map<string, { pin: string; date: string; times: string[]; raw: string }>();
    for (const line of lines) {
      const parts = line.split(/\t+/).map((p) => p.trim());
      if (parts.length < 2) continue;
      const pin = parts[0];
      const dtMatch = parts[1].match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/);
      if (!dtMatch) continue;
      const [, date, hm] = dtMatch;
      const key = `${pin}::${date}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.times.push(hm);
      } else {
        grouped.set(key, { pin, date, times: [hm], raw: line });
      }
    }

    return Array.from(grouped.values()).map((entry) => {
      const sorted = [...entry.times].sort();
      const clockIn = sorted[0] ?? '';
      const clockOut = sorted.length > 1 ? sorted[sorted.length - 1] : '';
      const emp = byPin.get(entry.pin) ?? byId.get(entry.pin.toUpperCase()) ?? null;
      return {
        rawLine: entry.raw,
        pin: entry.pin,
        employeeId: emp?.id ?? null,
        employeeName: emp?.name ?? null,
        date: entry.date,
        clockIn,
        clockOut,
        matched: Boolean(emp),
        error: emp ? undefined : `PIN/NIK "${entry.pin}" tidak ditemukan di data karyawan`,
      };
    });
  }

  const results: ParsedX105Row[] = [];
  for (const line of lines) {
    const parts = line.split(/[,;]/).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length < 3) continue;
    if (/^(pin|id|userid|user|nik|karyawan)/i.test(parts[0])) continue;

    const pin = parts[0];
    const date = parts[1];
    const clockIn = parts[2]?.slice(0, 5) ?? '';
    const clockOut = parts[3]?.slice(0, 5) ?? '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      results.push({
        rawLine: line,
        pin,
        employeeId: null,
        employeeName: null,
        date,
        clockIn,
        clockOut,
        matched: false,
        error: `Format tanggal "${date}" harus YYYY-MM-DD`,
      });
      continue;
    }

    const emp = byPin.get(pin) ?? byId.get(pin.toUpperCase()) ?? null;
    results.push({
      rawLine: line,
      pin,
      employeeId: emp?.id ?? null,
      employeeName: emp?.name ?? null,
      date,
      clockIn,
      clockOut,
      matched: Boolean(emp),
      error: emp ? undefined : `PIN/NIK "${pin}" tidak ditemukan di data karyawan`,
    });
  }

  return results;
}

export function downloadSampleX105File(employees: Employee[], period: string): void {
  const sampleEmps = employees.slice(0, 3);
  const sampleDate = `${period}-26`; // Jumat -> 9.5 jam contoh
  const lines = [
    '# Format CSV Fingerprint X105 (tanpa shift, target 9 jam / Jumat 9.5 jam)',
    'PIN,Tanggal,Masuk,Pulang',
    ...sampleEmps.map((e, i) =>
      i === 1
        ? `${e.fingerprintPin},${sampleDate},13:00,22:30`
        : `${e.fingerprintPin},${sampleDate},08:00,17:30`,
    ),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Contoh_Export_X105_${period}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
