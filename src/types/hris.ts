export enum UserRole {
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
}

export enum AttendanceStatus {
  PRESENT = 'HADIR',
  UNDER_HOURS = 'KURANG_JAM',
  PERMIT = 'IZIN',
  SICK = 'SAKIT',
  LEAVE = 'CUTI',
  OFF = 'OFF',
  ABSENT = 'TIDAK_HADIR',
}

export type LeaveType = 'IZIN' | 'SAKIT' | 'CUTI';

export type ComplaintCategory =
  | 'LUPA_MASUK'
  | 'LUPA_PULANG'
  | 'SALAH_JAM'
  | 'LEMBUR'
  | 'LAINNYA';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  /** Format: YYYY-MM-DD */
  startDate: string;
  /** Format: YYYY-MM-DD */
  endDate: string;
  reason: string;
  status: ApprovalStatus;
  requestDate: string;
  adminNote?: string;
}

export interface AttendanceComplaint {
  id: string;
  employeeId: string;
  /** Format: YYYY-MM-DD */
  date: string;
  category: ComplaintCategory;
  requestedClockIn?: string;
  requestedClockOut?: string;
  requestedOvertimeHours?: number;
  reason: string;
  status: ApprovalStatus;
  requestDate: string;
  adminNote?: string;
}

export enum ApprovalStatus {
  PENDING = 'MENUNGGU',
  APPROVED = 'DISETUJUI',
  REJECTED = 'DITOLAK',
}

export enum BankName {
  BCA = 'BCA',
  MANDIRI = 'Mandiri',
  BRI = 'BRI',
  BNI = 'BNI',
}

export enum MealReason {
  NONE = 'NONE',
  AFTER_NOON = 'MASUK_SETELAH_12',
  CATERING_OFF = 'CATERING_LIBUR',
}

export type TaxCategory = 'A' | 'B' | 'C';
export type TaxScheme = 'DITANGGUNG' | 'POTONG_GAJI';
export type TaxReportStatus = 'BELUM_LAPOR' | 'SUDAH_LAPOR';

export interface TaxReportRecord {
  status: TaxReportStatus;
  buktiPotongNo?: string;
  reportedDate?: string;
  note?: string;
}

export interface Employee {
  id: string;
  /** Nomor Induk Karyawan resmi perusahaan */
  nikKaryawan: string;
  /** Nomor Induk Kependudukan (KTP 16 digit) */
  nikKtp: string;
  /** Status pajak PTKP (mis. TK/0, K/0, K/1, K/2) */
  ptkpStatus: string;
  fingerprintPin: string;
  name: string;
  position: string;
  department: string;
  /** 0 = Minggu, 1 = Senin, ..., 6 = Sabtu */
  offDay: number;
  dailyWage: number;
  fixedAllowance: number;
  bankName: BankName;
  bankAccount: string;
  username: string;
  password: string;
  phone: string;
  joinDate: string;
  active: boolean;
  /** Wajib Lapor Ketenagakerjaan (WLKP Kemnaker / karyawan baru masuk) */
  wlkpReported?: boolean;
  /** Status kepesertaan BPJS Ketenagakerjaan & Kesehatan */
  bpjsReported?: boolean;
  bpjsTkNumber?: string;
  bpjsKesNumber?: string;
  /** Tanggal berhenti kerja / resign (YYYY-MM-DD) — memicu wajib lapor 1721-A1 Masa Terakhir */
  resignDate?: string;
  resignReason?: string;
  /** Status pelaporan Bukti Potong 1721-A1 / BPA1 */
  a1Reported?: boolean;
  a1Number?: string;
  a1ReportedDate?: string;
  /** Akumulasi bruto & PPh 21 dari bulan sebelumnya di luar data aplikasi (misal Jan–Okt) */
  ytdPriorGross?: number;
  ytdPriorTax?: number;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  /** Format: YYYY-MM-DD */
  date: string;
  /** Format: HH:mm or empty if OFF / ABSENT */
  clockIn: string;
  /** Format: HH:mm or empty if OFF / ABSENT */
  clockOut: string;
  status: AttendanceStatus;
  overtimeHours: number;
  /** Status persetujuan lembur oleh Admin (hanya DISETUJUI yang dibayar) */
  overtimeStatus?: ApprovalStatus;
  mealApproved: boolean;
  note?: string;
}

export interface KasbonRequest {
  id: string;
  employeeId: string;
  /** Period YYYY-MM where deduction applies */
  period: string;
  requestDate: string;
  amount: number;
  reason: string;
  type: 'KASBON' | 'POTONGAN_LAIN';
  status: ApprovalStatus;
  note?: string;
}

export interface PositionWageRate {
  id: string;
  /** Nama atau kategori jabatan (mis. Operator, Admin, Leader) */
  position: string;
  dailyWage: number;
  fixedAllowance: number;
}

export interface CompanySettings {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  hrManagerName: string;
  financeManagerName: string;
  mealAllowanceRate: number;
  /** HH:mm threshold; clock-in strictly after this qualifies for automatic meal allowance */
  mealCutoffTime: string;
  /** Target durasi kerja harian Senin-Kamis, Sabtu-Minggu (jam) */
  workHoursRegular: number;
  /** Target durasi kerja khusus hari Jumat (jam) */
  workHoursFriday: number;
  /** Toleransi kekurangan menit sebelum ditandai Kurang Jam */
  shortHourToleranceMinutes: number;
  overtimeRatePerHour: number;
  adminUsername: string;
  adminPassword: string;
  /** NPWP Perusahaan / Pemotong (16 digit) */
  companyNpwp?: string;
  /** Skema PPh 21: DITANGGUNG (tidak memotong gaji) atau POTONG_GAJI */
  pph21Scheme?: TaxScheme;
  /** Tanggal tutup buku penggajian (0/undefined = akhir bulan kalender, 1..28 = tanggal cut-off misal 25 berarti 26 bln lalu s.d. 25 bln ini) */
  payrollCutoffEndDay?: number;
  /** Standar upah harian & tunjangan tetap per jabatan */
  positionWageRates?: PositionWageRate[];
  /** Potongan iuran BPJS karyawan otomatis di slip gaji (opsional) */
  bpjsDeductionEnabled?: boolean;
  /** Persentase JHT porsi karyawan (default 2%) */
  bpjsJhtRate?: number;
  /** Persentase JP porsi karyawan (default 1%) */
  bpjsJpRate?: number;
  /** Persentase BPJS Kesehatan porsi karyawan (default 1%) */
  bpjsKesRate?: number;
  /** Batas atas dasar upah BPJS Kesehatan (default Rp 12.000.000) */
  bpjsSalaryCapKes?: number;
  /** Batas atas dasar upah BPJS JP (default Rp 10.547.400) */
  bpjsSalaryCapJp?: number;
  /** Pilihan font antarmuka aplikasi */
  appFont?: 'inter' | 'jakarta' | 'ibm' | 'dm' | 'manrope';
  /** Pilihan tema warna utama aplikasi */
  appTheme?: 'teal' | 'blue' | 'emerald' | 'indigo' | 'purple' | 'maroon';
}

export interface ComputedAttendanceRow extends AttendanceRecord {
  employeeName: string;
  department: string;
  requiredHours: number;
  workHours: number;
  shortMinutes: number;
  mealReason: MealReason;
  mealAllowance: number;
  dailyWageEarned: number;
  overtimeStatus: ApprovalStatus;
  overtimeApprovedHours: number;
  overtimePay: number;
}

export interface PayrollRow {
  employee: Employee;
  period: string;
  totalDaysPresent: number;
  totalDaysUnderHours: number;
  totalDaysPermit: number;
  totalDaysSick: number;
  totalDaysLeave: number;
  totalDaysOff: number;
  totalDaysAbsent: number;
  totalRequiredHours: number;
  totalWorkHours: number;
  totalShortMinutes: number;
  totalOvertimeHours: number;
  pendingOvertimeHours: number;
  mealDaysAfterNoon: number;
  mealDaysCateringOff: number;
  totalMealDays: number;
  mealAllowanceTotal: number;
  approvedMealTotal: number;
  baseDailyWageTotal: number;
  fixedAllowance: number;
  overtimePayTotal: number;
  grossPay: number;
  kasbonDeduction: number;
  otherDeduction: number;
  bpjsJhtDeduction: number;
  bpjsJpDeduction: number;
  bpjsKesDeduction: number;
  bpjsTotalDeduction: number;
  /** PPh 21 TER kategori (A/B/C) & tarif persen bulanan */
  terCategory: TaxCategory;
  terRate: number;
  pph21Amount: number;
  /** Nilai PPh 21 yang benar-benar memotong gaji bersih (0 jika DITANGGUNG) */
  pph21Deducted: number;
  pph21Scheme: TaxScheme;
  totalDeduction: number;
  netPay: number;
  financeApproved: boolean;
}

export interface AuthSession {
  role: UserRole;
  employeeId?: string;
  username: string;
  displayName: string;
}

export interface HrisState {
  employees: Employee[];
  attendance: AttendanceRecord[];
  kasbon: KasbonRequest[];
  /** Dates in YYYY-MM-DD format where morning catering (<= 12:00) is OFF */
  cateringOffDates: string[];
  /** Map of `${period}::${employeeId}` -> boolean for Finance final payslip approval */
  financeApprovals: Record<string, boolean>;
  /** Map of `${period}::${employeeId}` -> status pelaporan PPh 21 & bukti potong */
  taxReports?: Record<string, TaxReportRecord>;
  /** Map of `${period}` -> boolean untuk periode tutup buku / terkunci (read-only) */
  lockedPeriods?: Record<string, boolean>;
  /** Daftar pengajuan Izin / Sakit / Cuti dari karyawan */
  leaveRequests?: LeaveRequest[];
  /** Daftar pengajuan komplain / koreksi absen & lembur dari karyawan */
  attendanceComplaints?: AttendanceComplaint[];
  /** Periode bulan tambahan yang dibuat Admin (YYYY-MM) */
  customPeriods?: string[];
  settings: CompanySettings;
}

export interface ParsedX105Row {
  rawLine: string;
  pin: string;
  employeeId: string | null;
  employeeName: string | null;
  date: string;
  clockIn: string;
  clockOut: string;
  matched: boolean;
  error?: string;
}
