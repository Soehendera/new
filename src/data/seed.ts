import {
  ApprovalStatus,
  AttendanceComplaint,
  AttendanceRecord,
  AttendanceStatus,
  BankName,
  CompanySettings,
  Employee,
  HrisState,
  KasbonRequest,
  LeaveRequest,
} from '../types/hris';
import { getDaysInPeriod } from '../utils/format';

export const AVAILABLE_PERIODS = ['2026-12', '2026-11'];
export const DEFAULT_PERIOD = '2026-12';

export const DEFAULT_POSITION_WAGE_RATES = [
  { id: 'pos-operator', position: 'Operator', dailyWage: 145000, fixedAllowance: 250000 },
  { id: 'pos-leader', position: 'Leader', dailyWage: 155000, fixedAllowance: 400000 },
  { id: 'pos-admin', position: 'Admin', dailyWage: 150000, fixedAllowance: 350000 },
  { id: 'pos-gudang', position: 'Staf Gudang', dailyWage: 140000, fixedAllowance: 250000 },
  { id: 'pos-qc', position: 'Inspector QC', dailyWage: 148000, fixedAllowance: 300000 },
  { id: 'pos-teknisi', position: 'Teknisi', dailyWage: 160000, fixedAllowance: 400000 },
];

export const DEFAULT_SETTINGS: CompanySettings = {
  companyName: 'PT Arva Jaya Perkasa',
  companyAddress: 'Jl. Raya Industri Jababeka Blok C-14, Cikarang, Bekasi 17530',
  companyPhone: '(021) 8934-5520',
  hrManagerName: 'Rina Kusuma',
  financeManagerName: 'Hendra Wijaya',
  mealAllowanceRate: 25000,
  mealCutoffTime: '12:00',
  workHoursRegular: 9,
  workHoursFriday: 9.5,
  shortHourToleranceMinutes: 5,
  overtimeRatePerHour: 22000,
  adminUsername: 'admin',
  adminPassword: 'admin123',
  companyNpwp: '0123456789012000',
  pph21Scheme: 'POTONG_GAJI',
  payrollCutoffEndDay: 0,
  positionWageRates: DEFAULT_POSITION_WAGE_RATES,
  bpjsDeductionEnabled: false,
  bpjsJhtRate: 2,
  bpjsJpRate: 1,
  bpjsKesRate: 1,
  bpjsSalaryCapKes: 12000000,
  bpjsSalaryCapJp: 10547400,
};

const SEED_EMPLOYEES: Employee[] = [
  {
    id: 'AJP-001',
    nikKaryawan: '202303001',
    nikKtp: '3216021403940001',
    ptkpStatus: 'K/1',
    fingerprintPin: '101',
    name: 'Budi Santoso',
    position: 'Operator Senior',
    department: 'Produksi',
    offDay: 0,
    dailyWage: 145000,
    fixedAllowance: 350000,
    bankName: BankName.BCA,
    bankAccount: '5420819204',
    username: 'budi',
    password: '123456',
    phone: '0812-8840-1120',
    joinDate: '2023-03-14',
    active: true,
  },
  {
    id: 'AJP-002',
    nikKaryawan: '202207002',
    nikKtp: '3216055207910004',
    ptkpStatus: 'K/0',
    fingerprintPin: '102',
    name: 'Siti Rahmawati',
    position: 'Leader Line B',
    department: 'Produksi',
    offDay: 1,
    dailyWage: 155000,
    fixedAllowance: 400000,
    bankName: BankName.MANDIRI,
    bankAccount: '1560004829103',
    username: 'siti',
    password: '123456',
    phone: '0813-2291-4401',
    joinDate: '2022-07-01',
    active: true,
  },
  {
    id: 'AJP-003',
    nikKaryawan: '202311003',
    nikKtp: '3216082011950002',
    ptkpStatus: 'TK/0',
    fingerprintPin: '103',
    name: 'Agus Pratama',
    position: 'Staf Gudang',
    department: 'Gudang & Logistik',
    offDay: 2,
    dailyWage: 140000,
    fixedAllowance: 250000,
    bankName: BankName.BRI,
    bankAccount: '034101048291502',
    username: 'agus',
    password: '123456',
    phone: '0856-9102-7745',
    joinDate: '2023-11-20',
    active: true,
  },
  {
    id: 'AJP-004',
    nikKaryawan: '202401004',
    nikKtp: '3216015001970003',
    ptkpStatus: 'TK/0',
    fingerprintPin: '104',
    name: 'Dewi Lestari',
    position: 'Inspector QC',
    department: 'Quality Control',
    offDay: 3,
    dailyWage: 150000,
    fixedAllowance: 300000,
    bankName: BankName.BCA,
    bankAccount: '5420938172',
    username: 'dewi',
    password: '123456',
    phone: '0819-3302-5190',
    joinDate: '2024-01-10',
    active: true,
  },
  {
    id: 'AJP-005',
    nikKaryawan: '202404005',
    nikKtp: '3216090804980005',
    ptkpStatus: 'K/0',
    fingerprintPin: '105',
    name: 'Rizky Hidayat',
    position: 'Operator Mesin',
    department: 'Produksi',
    offDay: 0,
    dailyWage: 140000,
    fixedAllowance: 250000,
    bankName: BankName.BNI,
    bankAccount: '0884910275',
    username: 'rizky',
    password: '123456',
    phone: '0821-7750-1928',
    joinDate: '2024-04-08',
    active: true,
  },
  {
    id: 'AJP-006',
    nikKaryawan: '202202006',
    nikKtp: '3216045502930002',
    ptkpStatus: 'K/1',
    fingerprintPin: '106',
    name: 'Nurul Aini',
    position: 'Admin Operasional',
    department: 'Administrasi',
    offDay: 0,
    dailyWage: 155000,
    fixedAllowance: 450000,
    bankName: BankName.BCA,
    bankAccount: '5420771839',
    username: 'nurul',
    password: '123456',
    phone: '0812-1044-6621',
    joinDate: '2022-02-15',
    active: true,
  },
  {
    id: 'AJP-007',
    nikKaryawan: '202305007',
    nikKtp: '3216062205920007',
    ptkpStatus: 'K/2',
    fingerprintPin: '107',
    name: 'Dedi Kurniawan',
    position: 'Operator Forklift',
    department: 'Gudang & Logistik',
    offDay: 4,
    dailyWage: 148000,
    fixedAllowance: 300000,
    bankName: BankName.MANDIRI,
    bankAccount: '1560009182736',
    username: 'dedi',
    password: '123456',
    phone: '0857-8823-0912',
    joinDate: '2023-05-22',
    active: true,
  },
  {
    id: 'AJP-008',
    nikKaryawan: '202406008',
    nikKtp: '3216034306990001',
    ptkpStatus: 'TK/0',
    fingerprintPin: '108',
    name: 'Maya Puspita',
    position: 'Staf QC Akhir',
    department: 'Quality Control',
    offDay: 5,
    dailyWage: 142000,
    fixedAllowance: 275000,
    bankName: BankName.BRI,
    bankAccount: '034101059382509',
    username: 'maya',
    password: '123456',
    phone: '0813-6619-2834',
    joinDate: '2024-06-03',
    active: true,
  },
  {
    id: 'AJP-009',
    nikKaryawan: '202110009',
    nikKtp: '3216071210890006',
    ptkpStatus: 'K/2',
    fingerprintPin: '109',
    name: 'Fajar Nugroho',
    position: 'Teknisi Maintenance',
    department: 'Produksi',
    offDay: 6,
    dailyWage: 160000,
    fixedAllowance: 400000,
    bankName: BankName.BCA,
    bankAccount: '5420512908',
    username: 'fajar',
    password: '123456',
    phone: '0811-9482-3310',
    joinDate: '2021-10-12',
    active: true,
  },
  {
    id: 'AJP-010',
    nikKaryawan: '202308010',
    nikKtp: '3216025908960003',
    ptkpStatus: 'TK/0',
    fingerprintPin: '110',
    name: 'Putri Handayani',
    position: 'Staf Administrasi',
    department: 'Administrasi',
    offDay: 0,
    dailyWage: 145000,
    fixedAllowance: 300000,
    bankName: BankName.BNI,
    bankAccount: '0912837465',
    username: 'putri',
    password: '123456',
    phone: '0822-4410-8932',
    joinDate: '2023-08-19',
    active: true,
  },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function minutesToHHMM(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const CATERING_OFF_DATES = [
  '2026-12-05',
  '2026-12-12',
  '2026-12-19',
  '2026-12-26',
  '2026-11-07',
  '2026-11-21',
];

function buildSeedAttendance(): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const periods = [
    { period: '2026-11', maxDay: 30 },
    { period: '2026-12', maxDay: 28 },
  ];

  // Employees who typically arrive after 12:00 (still same 9h / Friday 9.5h duration rule!)
  const afternoonArrivals = new Set(['AJP-002', 'AJP-004', 'AJP-007', 'AJP-009']);

  for (const { period, maxDay } of periods) {
    const days = getDaysInPeriod(period).slice(0, maxDay);
    for (const emp of SEED_EMPLOYEES) {
      for (const date of days) {
        const dayNum = Number(date.split('-')[2]);
        const dt = new Date(
          Number(date.slice(0, 4)),
          Number(date.slice(5, 7)) - 1,
          dayNum,
        );
        const weekday = dt.getDay();
        const isFriday = weekday === 5;
        const requiredMin = isFriday ? 9.5 * 60 : 9 * 60; // 570 mins Friday, 540 mins others
        const seed = hashSeed(`${emp.id}-${date}`);

        // Rotating OFF day
        if (weekday === emp.offDay) {
          records.push({
            id: `ATT-${emp.id}-${date}`,
            employeeId: emp.id,
            date,
            clockIn: '',
            clockOut: '',
            status: AttendanceStatus.OFF,
            overtimeHours: 0,
            mealApproved: true,
          });
          continue;
        }

        // Occasional unexcused absence
        if (seed % 37 === 0 && emp.id !== 'AJP-001' && dayNum < 26) {
          records.push({
            id: `ATT-${emp.id}-${date}`,
            employeeId: emp.id,
            date,
            clockIn: '',
            clockOut: '',
            status: AttendanceStatus.ABSENT,
            overtimeHours: 0,
            mealApproved: false,
            note: 'Tanpa keterangan',
          });
          continue;
        }

        // Flexible clock-in (no shifts!): either morning (~07:50-08:30) or after 12:00 (~12:50-13:30)
        const entersAfterNoon =
          afternoonArrivals.has(emp.id) ||
          (emp.id === 'AJP-001' && (dayNum === 9 || dayNum === 17));

        const inMin = entersAfterNoon
          ? 12 * 60 + 50 + (seed % 35) // 12:50 - 13:24 (note: >12:00 triggers meal allowance)
          : 7 * 60 + 52 + (seed % 25); // 07:52 - 08:16

        // Occasional short day (< 9h or < 9.5h Friday)
        const isShortDay = seed % 13 === 0;
        const hasOvertime = !isShortDay && seed % 7 === 0;

        let durationMin = requiredMin + (seed % 9); // meets 9h / 9.5h comfortably
        let overtimeHours = 0;

        if (isShortDay) {
          durationMin = requiredMin - (25 + (seed % 45)); // 25–69 min short
        } else if (hasOvertime) {
          durationMin = requiredMin + 90; // +1.5h overtime
          overtimeHours = 1.5;
        }

        const outMin = inMin + durationMin;

        records.push({
          id: `ATT-${emp.id}-${date}`,
          employeeId: emp.id,
          date,
          clockIn: minutesToHHMM(inMin),
          clockOut: minutesToHHMM(outMin),
          status: isShortDay ? AttendanceStatus.UNDER_HOURS : AttendanceStatus.PRESENT,
          overtimeHours,
          overtimeStatus:
            overtimeHours > 0
              ? period === '2026-11' || dayNum <= 18
                ? ApprovalStatus.APPROVED
                : ApprovalStatus.PENDING
              : undefined,
          mealApproved: period === '2026-11' || dayNum <= 22,
          note:
            emp.id === 'AJP-001' && (dayNum === 9 || dayNum === 17)
              ? 'Masuk siang (di atas 12.00)'
              : undefined,
        });
      }
    }
  }

  return records;
}

const SEED_KASBON: KasbonRequest[] = [
  {
    id: 'KSB-2026-001',
    employeeId: 'AJP-001',
    period: '2026-12',
    requestDate: '2026-12-08',
    amount: 300000,
    reason: 'Keperluan biaya sekolah anak',
    type: 'KASBON',
    status: ApprovalStatus.APPROVED,
    note: 'Potong otomatis payroll Desember',
  },
  {
    id: 'KSB-2026-002',
    employeeId: 'AJP-003',
    period: '2026-12',
    requestDate: '2026-12-11',
    amount: 250000,
    reason: 'Servis kendaraan operasional harian',
    type: 'KASBON',
    status: ApprovalStatus.APPROVED,
  },
  {
    id: 'KSB-2026-003',
    employeeId: 'AJP-005',
    period: '2026-12',
    requestDate: '2026-12-20',
    amount: 400000,
    reason: 'Biaya kesehatan keluarga',
    type: 'KASBON',
    status: ApprovalStatus.PENDING,
  },
  {
    id: 'KSB-2026-004',
    employeeId: 'AJP-007',
    period: '2026-12',
    requestDate: '2026-12-23',
    amount: 200000,
    reason: 'Kebutuhan rumah tangga mendesak',
    type: 'KASBON',
    status: ApprovalStatus.PENDING,
  },
  {
    id: 'POT-2026-001',
    employeeId: 'AJP-008',
    period: '2026-12',
    requestDate: '2026-12-14',
    amount: 75000,
    reason: 'Penggantian ID Card & lanyard baru',
    type: 'POTONGAN_LAIN',
    status: ApprovalStatus.APPROVED,
  },
  {
    id: 'KSB-2026-005',
    employeeId: 'AJP-002',
    period: '2026-11',
    requestDate: '2026-11-10',
    amount: 350000,
    reason: 'Kasbon bulanan',
    type: 'KASBON',
    status: ApprovalStatus.APPROVED,
  },
];

export function createSeedState(): HrisState {
  const financeApprovals: Record<string, boolean> = {};
  const taxReports: NonNullable<HrisState['taxReports']> = {};

  const seededEmployeesWithCompliance = SEED_EMPLOYEES.map((emp, idx) => {
    const isPendingNewHire = emp.id === 'AJP-008' || emp.id === 'AJP-005';
    return {
      ...emp,
      wlkpReported: !isPendingNewHire,
      bpjsReported: emp.id !== 'AJP-008',
      bpjsTkNumber: emp.id === 'AJP-008' ? '' : `2304${String(1001200 + idx * 137)}`,
      bpjsKesNumber: emp.id === 'AJP-008' ? '' : `0002849${String(100120 + idx * 83)}`,
    };
  });

  seededEmployeesWithCompliance.forEach((emp, idx) => {
    financeApprovals[`2026-11::${emp.id}`] = true;
    taxReports[`2026-11::${emp.id}`] = {
      status: 'SUDAH_LAPOR',
      buktiPotongNo: `21-202611-${String(idx + 1).padStart(4, '0')}`,
      reportedDate: '2026-12-10',
    };
  });
  financeApprovals['2026-12::AJP-001'] = true;
  financeApprovals['2026-12::AJP-002'] = true;
  financeApprovals['2026-12::AJP-006'] = true;
  taxReports['2026-12::AJP-001'] = {
    status: 'SUDAH_LAPOR',
    buktiPotongNo: '21-202612-0001',
    reportedDate: '2026-12-27',
  };
  taxReports['2026-12::AJP-002'] = {
    status: 'SUDAH_LAPOR',
    buktiPotongNo: '21-202612-0002',
    reportedDate: '2026-12-27',
  };

  const seedLeaves: LeaveRequest[] = [
    {
      id: 'IZN-2026-001',
      employeeId: 'AJP-003',
      type: 'SAKIT',
      startDate: '2026-12-28',
      endDate: '2026-12-28',
      reason: 'Demam tinggi, surat keterangan klinik menyusul',
      status: ApprovalStatus.PENDING,
      requestDate: '2026-12-28',
    },
    {
      id: 'IZN-2026-002',
      employeeId: 'AJP-006',
      type: 'CUTI',
      startDate: '2026-12-29',
      endDate: '2026-12-30',
      reason: 'Cuti tahunan keperluan keluarga',
      status: ApprovalStatus.PENDING,
      requestDate: '2026-12-24',
    },
  ];

  const seedComplaints: AttendanceComplaint[] = [
    {
      id: 'KMP-2026-001',
      employeeId: 'AJP-001',
      date: '2026-12-19',
      category: 'LEMBUR',
      requestedOvertimeHours: 2,
      reason: 'Bantu penyelesaian packing target kirim akhir minggu',
      status: ApprovalStatus.PENDING,
      requestDate: '2026-12-20',
    },
    {
      id: 'KMP-2026-002',
      employeeId: 'AJP-004',
      date: '2026-12-22',
      category: 'LUPA_PULANG',
      requestedClockOut: '22:15',
      reason: 'Lupa scan fingerprint saat pulang karena buru-buru hujan',
      status: ApprovalStatus.PENDING,
      requestDate: '2026-12-23',
    },
  ];

  return {
    employees: seededEmployeesWithCompliance,
    attendance: buildSeedAttendance(),
    kasbon: SEED_KASBON,
    cateringOffDates: CATERING_OFF_DATES,
    financeApprovals,
    taxReports,
    lockedPeriods: {},
    leaveRequests: seedLeaves,
    attendanceComplaints: seedComplaints,
    customPeriods: [],
    settings: DEFAULT_SETTINGS,
  };
}
