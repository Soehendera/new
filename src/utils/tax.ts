import * as XLSX from 'xlsx';
import {
  CompanySettings,
  Employee,
  PayrollRow,
  TaxCategory,
  TaxReportRecord,
} from '../types/hris';
import { downloadCsv, formatPeriodLabel } from './format';

/**
 * Tabel Tarif Efektif Rata-rata (TER) Bulanan PPh Pasal 21
 * Berdasarkan Lampiran PP Nomor 58 Tahun 2023.
 * Setiap baris: [batas atas bruto bulanan (Rp), tarif efektif (%)].
 */
const TER_BRACKETS: Record<TaxCategory, ReadonlyArray<[number, number]>> = {
  A: [
    [5_400_000, 0],
    [5_650_000, 0.25],
    [5_950_000, 0.5],
    [6_300_000, 0.75],
    [6_750_000, 1],
    [7_500_000, 1.25],
    [8_550_000, 1.5],
    [9_650_000, 2],
    [10_050_000, 2.5],
    [10_350_000, 3],
    [10_700_000, 3.5],
    [11_050_000, 4],
    [11_400_000, 4.5],
    [11_800_000, 5],
    [12_250_000, 5.5],
    [12_750_000, 6],
    [13_300_000, 6.5],
    [13_900_000, 7],
    [14_550_000, 7.5],
    [15_300_000, 8],
    [16_150_000, 8.5],
    [17_100_000, 9],
    [18_200_000, 9.5],
    [19_450_000, 10],
    [20_900_000, 11],
    [22_600_000, 12],
    [24_600_000, 13],
    [26_900_000, 14],
    [29_600_000, 15],
    [33_700_000, 16],
    [38_700_000, 17],
    [45_400_000, 18],
    [54_000_000, 19],
    [64_700_000, 20],
    [78_500_000, 21],
    [96_500_000, 22],
    [119_500_000, 23],
    [149_500_000, 24],
    [189_500_000, 25],
    [244_500_000, 26],
    [319_500_000, 27],
    [422_000_000, 28],
    [565_000_000, 29],
    [772_000_000, 30],
    [1_065_000_000, 31],
    [1_415_000_000, 32],
    [1_450_000_000, 33],
    [Infinity, 34],
  ],
  B: [
    [6_200_000, 0],
    [6_500_000, 0.25],
    [6_850_000, 0.5],
    [7_300_000, 0.75],
    [7_900_000, 1],
    [8_900_000, 1.25],
    [10_350_000, 1.5],
    [11_750_000, 2],
    [12_200_000, 2.5],
    [12_600_000, 3],
    [13_000_000, 3.5],
    [13_400_000, 4],
    [13_850_000, 4.5],
    [14_300_000, 5],
    [14_850_000, 5.5],
    [15_450_000, 6],
    [16_100_000, 6.5],
    [16_850_000, 7],
    [17_650_000, 7.5],
    [18_550_000, 8],
    [19_600_000, 8.5],
    [20_750_000, 9],
    [22_100_000, 9.5],
    [23_650_000, 10],
    [25_450_000, 11],
    [27_600_000, 12],
    [30_100_000, 13],
    [33_000_000, 14],
    [36_350_000, 15],
    [41_300_000, 16],
    [47_400_000, 17],
    [55_600_000, 18],
    [66_000_000, 19],
    [79_100_000, 20],
    [95_900_000, 21],
    [117_800_000, 22],
    [145_900_000, 23],
    [182_400_000, 24],
    [231_000_000, 25],
    [298_000_000, 26],
    [389_000_000, 27],
    [514_000_000, 28],
    [688_000_000, 29],
    [940_000_000, 30],
    [1_300_000_000, 31],
    [1_725_000_000, 32],
    [1_770_000_000, 33],
    [Infinity, 34],
  ],
  C: [
    [6_600_000, 0],
    [6_950_000, 0.25],
    [7_350_000, 0.5],
    [7_800_000, 0.75],
    [8_500_000, 1],
    [9_600_000, 1.25],
    [11_050_000, 1.5],
    [12_550_000, 2],
    [13_050_000, 2.5],
    [13_450_000, 3],
    [13_850_000, 3.5],
    [14_300_000, 4],
    [14_750_000, 4.5],
    [15_250_000, 5],
    [15_850_000, 5.5],
    [16_500_000, 6],
    [17_200_000, 6.5],
    [18_000_000, 7],
    [18_900_000, 7.5],
    [19_900_000, 8],
    [21_000_000, 8.5],
    [22_200_000, 9],
    [23_600_000, 9.5],
    [25_300_000, 10],
    [27_200_000, 11],
    [29_500_000, 12],
    [32_200_000, 13],
    [35_300_000, 14],
    [38_900_000, 15],
    [44_200_000, 16],
    [50_800_000, 17],
    [59_500_000, 18],
    [70_500_000, 19],
    [84_600_000, 20],
    [102_600_000, 21],
    [126_000_000, 22],
    [156_000_000, 23],
    [195_000_000, 24],
    [247_000_000, 25],
    [318_500_000, 26],
    [415_500_000, 27],
    [549_000_000, 28],
    [735_000_000, 29],
    [1_004_000_000, 30],
    [1_390_000_000, 31],
    [1_845_000_000, 32],
    [1_890_000_000, 33],
    [Infinity, 34],
  ],
};

export const VALID_PTKP_LIST = [
  'TK/0',
  'TK/1',
  'TK/2',
  'TK/3',
  'K/0',
  'K/1',
  'K/2',
  'K/3',
] as const;

/** Nominal PTKP setahun penuh (PMK 101/2016 & UU HPP) */
export const PTKP_ANNUAL_MAP: Record<string, number> = {
  'TK/0': 54_000_000,
  'TK/1': 58_500_000,
  'TK/2': 63_000_000,
  'TK/3': 67_500_000,
  'K/0': 58_500_000,
  'K/1': 63_000_000,
  'K/2': 67_500_000,
  'K/3': 72_000_000,
};

export interface AnnualA1Summary {
  employee: Employee;
  year: number;
  startMonth: number;
  endMonth: number;
  monthsWorked: number;
  isResignedThisYear: boolean;
  recordedMonthsCount: number;
  recordedGrossTotal: number;
  recordedPph21Withheld: number;
  priorGross: number;
  priorTaxWithheld: number;
  annualGross: number;
  biayaJabatan: number;
  netIncome: number;
  ptkpAnnual: number;
  pkp: number;
  pph21Pasal17: number;
  totalWithheld: number;
  /** Positif = Kurang Potong, Negatif = Lebih Potong (dikembalikan ke karyawan) */
  diffAmount: number;
}

/** Hitung PPh 21 tahunan menggunakan tarif progresif Pasal 17 UU HPP */
export function computePasal17Tax(pkp: number): number {
  const safePkp = Math.max(0, Math.floor(pkp / 1000) * 1000);
  if (safePkp <= 0) return 0;

  let remaining = safePkp;
  let tax = 0;

  const layers: ReadonlyArray<[number, number]> = [
    [60_000_000, 0.05],
    [190_000_000, 0.15], // 60jt s.d. 250jt
    [250_000_000, 0.25], // 250jt s.d. 500jt
    [4_500_000_000, 0.3], // 500jt s.d. 5M
    [Infinity, 0.35], // > 5M
  ];

  for (const [cap, rate] of layers) {
    if (remaining <= 0) break;
    const slice = Math.min(remaining, cap);
    tax += slice * rate;
    remaining -= slice;
  }

  return Math.round(tax);
}

/**
 * Hitung Formulir 1721-A1 / BPA1 untuk karyawan aktif (Masa Desember)
 * maupun karyawan yang resign di pertengahan bulan/tahun (Masa Terakhir).
 */
export function computeAnnualA1(
  employee: Employee,
  year: number,
  recordedMonthlyRows: { period: string; grossPay: number; pph21Amount: number }[],
): AnnualA1Summary {
  const joinYear = employee.joinDate ? Number(employee.joinDate.slice(0, 4)) : 0;
  const joinMonth = employee.joinDate ? Number(employee.joinDate.slice(5, 7)) : 1;
  const startMonth = joinYear === year && joinMonth >= 1 && joinMonth <= 12 ? joinMonth : 1;

  const resignYear = employee.resignDate ? Number(employee.resignDate.slice(0, 4)) : 0;
  const resignMonth = employee.resignDate ? Number(employee.resignDate.slice(5, 7)) : 12;
  const isResignedThisYear = Boolean(employee.resignDate) && resignYear === year;
  const endMonth = isResignedThisYear && resignMonth >= 1 && resignMonth <= 12 ? resignMonth : 12;

  const monthsWorked = Math.max(1, endMonth - startMonth + 1);

  const yearRows = recordedMonthlyRows.filter(
    (r) => r.period.startsWith(`${year}-`) && Number(r.period.slice(5, 7)) <= endMonth,
  );
  const recordedMonthsCount = yearRows.length;
  const recordedGrossTotal = yearRows.reduce((s, r) => s + r.grossPay, 0);
  const recordedPph21Withheld = yearRows.reduce((s, r) => s + r.pph21Amount, 0);

  const priorGross = Math.max(0, employee.ytdPriorGross || 0);
  const priorTaxWithheld = Math.max(0, employee.ytdPriorTax || 0);

  const annualGross = recordedGrossTotal + priorGross;
  // Biaya Jabatan resmi: 5% bruto, maks. Rp 500.000/bulan bekerja (maks Rp 6.000.000/tahun)
  const maxBiayaJabatan = Math.min(6_000_000, monthsWorked * 500_000);
  const biayaJabatan = Math.min(Math.round(annualGross * 0.05), maxBiayaJabatan);

  const netIncome = Math.max(0, annualGross - biayaJabatan);
  const ptkpAnnual =
    PTKP_ANNUAL_MAP[(employee.ptkpStatus || 'TK/0').trim().toUpperCase()] ?? 54_000_000;
  // PKP dibulatkan ke bawah ribuan penuh sesuai aturan DJP
  const pkp = Math.max(0, Math.floor((netIncome - ptkpAnnual) / 1000) * 1000);
  const pph21Pasal17 = computePasal17Tax(pkp);
  const totalWithheld = recordedPph21Withheld + priorTaxWithheld;
  const diffAmount = pph21Pasal17 - totalWithheld;

  return {
    employee,
    year,
    startMonth,
    endMonth,
    monthsWorked,
    isResignedThisYear,
    recordedMonthsCount,
    recordedGrossTotal,
    recordedPph21Withheld,
    priorGross,
    priorTaxWithheld,
    annualGross,
    biayaJabatan,
    netIncome,
    ptkpAnnual,
    pkp,
    pph21Pasal17,
    totalWithheld,
    diffAmount,
  };
}

export function getTerCategory(ptkpStatus: string): TaxCategory {
  const norm = (ptkpStatus || 'TK/0').trim().toUpperCase();
  if (norm === 'K/3') return 'C';
  if (norm === 'TK/2' || norm === 'TK/3' || norm === 'K/1' || norm === 'K/2') {
    return 'B';
  }
  return 'A';
}

export function getTerRate(grossMonthly: number, category: TaxCategory): number {
  const safeGross = Math.max(0, Number.isFinite(grossMonthly) ? grossMonthly : 0);
  const brackets = TER_BRACKETS[category];
  for (const [maxAmount, rate] of brackets) {
    if (safeGross <= maxAmount) return rate;
  }
  return 34;
}

export function computePph21Ter(
  grossMonthly: number,
  ptkpStatus: string,
): { category: TaxCategory; rate: number; amount: number } {
  const category = getTerCategory(ptkpStatus);
  const rate = getTerRate(grossMonthly, category);
  const amount = Math.round((Math.max(0, grossMonthly) * rate) / 100);
  return { category, rate, amount };
}

export function isValidNik16(nik: string): boolean {
  return /^\d{16}$/.test((nik || '').trim());
}

export function getEmployeeMandatoryIssues(
  emp: Employee,
  report?: TaxReportRecord,
): string[] {
  const issues: string[] = [];
  if (!isValidNik16(emp.nikKtp)) {
    issues.push('NIK/NPWP belum 16 digit');
  }
  if (!VALID_PTKP_LIST.includes((emp.ptkpStatus || '').toUpperCase() as (typeof VALID_PTKP_LIST)[number])) {
    issues.push('Status PTKP belum valid');
  }
  if (!emp.wlkpReported) {
    issues.push('WLKP Kemnaker belum dilapor');
  }
  if (!emp.bpjsReported) {
    issues.push('BPJS belum didaftarkan/dilapor');
  }
  if (!report || report.status !== 'SUDAH_LAPOR') {
    issues.push('PPh 21 periode ini belum dilapor');
  }
  if (emp.resignDate && !emp.a1Reported) {
    issues.push('1721-A1 Resign belum dilapor');
  }
  return issues;
}

export function exportPph21Excel(
  settings: CompanySettings,
  period: string,
  rows: PayrollRow[],
  taxReports: Record<string, TaxReportRecord>,
): void {
  const totalGross = rows.reduce((s, r) => s + r.grossPay, 0);
  const totalPph21 = rows.reduce((s, r) => s + r.pph21Amount, 0);

  const taxSheet: Record<string, string | number>[] = rows.map((row, idx) => {
    const rec = taxReports[`${period}::${row.employee.id}`];
    return {
      No: idx + 1,
      'Periode': formatPeriodLabel(period),
      'NIK Karyawan': row.employee.nikKaryawan,
      'NIK KTP / NPWP (16 Digit)': row.employee.nikKtp,
      'Nama Karyawan': row.employee.name,
      Departemen: row.employee.department,
      'Status PTKP': row.employee.ptkpStatus,
      'Kategori TER': `TER ${row.terCategory}`,
      'Penghasilan Bruto (Rp)': row.grossPay,
      'Tarif TER (%)': row.terRate,
      'PPh 21 Terutang (Rp)': row.pph21Amount,
      'Skema Pajak': row.pph21Scheme === 'POTONG_GAJI' ? 'Potong Gaji' : 'Ditanggung Perusahaan',
      'Status Lapor': rec?.status === 'SUDAH_LAPOR' ? 'Sudah Dilapor' : 'Belum Dilapor',
      'No. Bukti Potong': rec?.buktiPotongNo || '-',
      'Tgl Lapor': rec?.reportedDate || '-',
    };
  });

  taxSheet.push({
    No: '',
    'Periode': '',
    'NIK Karyawan': '',
    'NIK KTP / NPWP (16 Digit)': '',
    'Nama Karyawan': 'TOTAL KESELURUHAN',
    Departemen: `${rows.length} Karyawan`,
    'Status PTKP': '',
    'Kategori TER': '',
    'Penghasilan Bruto (Rp)': totalGross,
    'Tarif TER (%)': '',
    'PPh 21 Terutang (Rp)': totalPph21,
    'Skema Pajak': '',
    'Status Lapor': '',
    'No. Bukti Potong': '',
    'Tgl Lapor': '',
  });

  const complianceSheet = rows.map((row, idx) => {
    const emp = row.employee;
    const rec = taxReports[`${period}::${emp.id}`];
    const issues = getEmployeeMandatoryIssues(emp, rec);
    return {
      No: idx + 1,
      'NIK Karyawan': emp.nikKaryawan,
      'Nama Karyawan': emp.name,
      Departemen: emp.department,
      'Tgl Masuk': emp.joinDate,
      'NIK/NPWP 16 Digit': isValidNik16(emp.nikKtp) ? 'Valid' : 'Perlu Dilengkapi',
      'Status PTKP': emp.ptkpStatus,
      'WLKP Kemnaker': emp.wlkpReported ? 'Sudah Dilapor' : 'Belum Dilapor',
      'BPJS TK & Kes': emp.bpjsReported ? 'Sudah Dilapor' : 'Belum Dilapor',
      'No. BPJS TK': emp.bpjsTkNumber || '-',
      'No. BPJS Kes': emp.bpjsKesNumber || '-',
      'Lapor PPh 21': rec?.status === 'SUDAH_LAPOR' ? 'Sudah Dilapor' : 'Belum Dilapor',
      'Kelengkapan': issues.length === 0 ? 'Lengkap' : `${issues.length} Belum Selesai`,
      'Catatan Kekurangan': issues.length === 0 ? '-' : issues.join('; '),
    };
  });

  const wb = XLSX.utils.book_new();
  const wsTax = XLSX.utils.json_to_sheet(taxSheet);
  wsTax['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 15 },
    { wch: 24 },
    { wch: 24 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 21 },
    { wch: 13 },
    { wch: 20 },
    { wch: 22 },
    { wch: 15 },
    { wch: 20 },
    { wch: 13 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTax, 'Rekap PPh 21 TER');

  const wsComp = XLSX.utils.json_to_sheet(complianceSheet);
  wsComp['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 12 },
    { wch: 18 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(wb, wsComp, 'Wajib Lapor Karyawan');

  const safeCompany = settings.companyName.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `PPh21_WajibLapor_${safeCompany}_${period}.xlsx`);
}

export function exportCoretaxCsv(
  settings: CompanySettings,
  period: string,
  rows: PayrollRow[],
  taxReports: Record<string, TaxReportRecord>,
): void {
  const [yearStr, monthStr] = period.split('-');
  const headers = [
    'Masa Pajak',
    'Tahun Pajak',
    'NPWP Pemotong',
    'NIK/NPWP Penerima (16 Digit)',
    'Nama Penerima',
    'Status PTKP',
    'Kategori TER',
    'Kode Objek Pajak',
    'Penghasilan Bruto',
    'Tarif TER (%)',
    'PPh 21 Dipotong',
    'Skema',
    'No Bukti Potong',
    'Status Lapor',
  ];

  const dataRows = rows.map((row) => {
    const rec = taxReports[`${period}::${row.employee.id}`];
    return [
      Number(monthStr) || monthStr,
      yearStr,
      `'${settings.companyNpwp || ''}`,
      `'${row.employee.nikKtp}`,
      row.employee.name,
      row.employee.ptkpStatus,
      row.terCategory,
      '21-100-01',
      row.grossPay,
      row.terRate,
      row.pph21Amount,
      row.pph21Scheme === 'POTONG_GAJI' ? 'Potong Gaji' : 'Ditanggung Perusahaan',
      rec?.buktiPotongNo || '',
      rec?.status === 'SUDAH_LAPOR' ? 'Sudah Dilapor' : 'Belum Dilapor',
    ];
  });

  const safeCompany = settings.companyName.replace(/\s+/g, '_');
  downloadCsv(`Coretax_eBupot21_${safeCompany}_${period}.csv`, headers, dataRows);
}

export function exportA1Excel(
  settings: CompanySettings,
  year: number,
  summaries: AnnualA1Summary[],
): void {
  const rows: Record<string, string | number>[] = summaries.map((s, idx) => ({
    No: idx + 1,
    'No. 1721-A1': s.employee.a1Number || '-',
    'NIK Karyawan': s.employee.nikKaryawan,
    'NIK KTP / NPWP (16 Digit)': s.employee.nikKtp,
    'Nama Karyawan': s.employee.name,
    Status: s.isResignedThisYear
      ? `Resign (${s.employee.resignDate})`
      : 'Aktif (Tahunan)',
    'Masa Perolehan': `${String(s.startMonth).padStart(2, '0')} - ${String(s.endMonth).padStart(2, '0')} / ${year}`,
    PTKP: s.employee.ptkpStatus,
    'Bruto Akumulasi (Rp)': s.annualGross,
    'Biaya Jabatan (Rp)': s.biayaJabatan,
    'Penghasilan Neto (Rp)': s.netIncome,
    'PTKP Setahun (Rp)': s.ptkpAnnual,
    'PKP (Rp)': s.pkp,
    'PPh 21 Pasal 17 (Rp)': s.pph21Pasal17,
    'PPh 21 Sudah Dipotong TER (Rp)': s.totalWithheld,
    'Kurang / (Lebih) Potong (Rp)': s.diffAmount,
    'Status Lapor A1': s.employee.a1Reported ? 'Sudah Dilapor' : 'Belum Dilapor',
    'Tgl Lapor A1': s.employee.a1ReportedDate || '-',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 20 },
    { wch: 15 },
    { wch: 23 },
    { wch: 24 },
    { wch: 20 },
    { wch: 16 },
    { wch: 8 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 20 },
    { wch: 25 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, `1721-A1 ${year}`);

  const safeCompany = settings.companyName.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `Formulir_1721-A1_BPA1_${safeCompany}_${year}.xlsx`);
}
