import {
  ApprovalStatus,
  AttendanceRecord,
  AttendanceStatus,
  CompanySettings,
  ComputedAttendanceRow,
  Employee,
  KasbonRequest,
  MealReason,
  PayrollRow,
} from '../types/hris';
import {
  calculateWorkHours,
  getRequiredHoursForDate,
  isDateInPeriod,
  timeToMinutes,
} from './format';
import { computePph21Ter } from './tax';

export function computeMealEligibility(
  record: AttendanceRecord,
  cateringOffSet: Set<string>,
  settings: CompanySettings,
): { reason: MealReason; amount: number } {
  if (
    record.status !== AttendanceStatus.PRESENT &&
    record.status !== AttendanceStatus.UNDER_HOURS
  ) {
    return { reason: MealReason.NONE, amount: 0 };
  }

  const inMinutes = timeToMinutes(record.clockIn);
  const cutoffMinutes = timeToMinutes(settings.mealCutoffTime) ?? 12 * 60;

  // Rule 1: Masuk kerja setelah pukul 12:00 -> Otomatis diberikan uang makan
  if (inMinutes !== null && inMinutes > cutoffMinutes) {
    return { reason: MealReason.AFTER_NOON, amount: settings.mealAllowanceRate };
  }

  // Rule 2: Masuk <= 12:00 dan catering libur -> Diberikan uang makan
  if (cateringOffSet.has(record.date)) {
    return { reason: MealReason.CATERING_OFF, amount: settings.mealAllowanceRate };
  }

  // Rule 3: Masuk <= 12:00 dan catering tersedia -> Tidak diberikan
  return { reason: MealReason.NONE, amount: 0 };
}

export function computeAttendanceRows(
  records: AttendanceRecord[],
  employees: Employee[],
  cateringOffDates: string[],
  settings: CompanySettings,
  period?: string,
): ComputedAttendanceRow[] {
  const empMap = new Map<string, Employee>();
  employees.forEach((e) => empMap.set(e.id, e));
  const cateringOffSet = new Set(cateringOffDates);

  return records
    .filter(
      (r) =>
        (!period || isDateInPeriod(r.date, period, settings.payrollCutoffEndDay)) &&
        empMap.has(r.employeeId),
    )
    .map((r) => {
      const emp = empMap.get(r.employeeId)!;
      const workedBase =
        r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.UNDER_HOURS;
      const requiredHours = workedBase
        ? getRequiredHoursForDate(r.date, settings.workHoursRegular, settings.workHoursFriday)
        : 0;
      const workHours = workedBase ? calculateWorkHours(r.clockIn, r.clockOut) : 0;

      const requiredMinutes = Math.round(requiredHours * 60);
      const actualMinutes = Math.round(workHours * 60);
      const rawShort = workedBase ? Math.max(0, requiredMinutes - actualMinutes) : 0;
      const shortMinutes = rawShort > settings.shortHourToleranceMinutes ? rawShort : 0;

      const effectiveStatus =
        workedBase && shortMinutes > 0
          ? AttendanceStatus.UNDER_HOURS
          : workedBase
          ? AttendanceStatus.PRESENT
          : r.status;

      // Auto-calculate overtime if actual duration exceeds required 9h / Friday 9.5h by >= 30 mins
      const autoOvertime =
        workedBase && actualMinutes - requiredMinutes >= 30
          ? Math.round(((actualMinutes - requiredMinutes) / 60) * 2) / 2
          : 0;
      const effectiveOvertime = Math.max(r.overtimeHours || 0, autoOvertime);
      const effectiveOvertimeStatus =
        effectiveOvertime > 0
          ? (r.overtimeStatus ?? ApprovalStatus.PENDING)
          : ApprovalStatus.PENDING;
      const worked =
        effectiveStatus === AttendanceStatus.PRESENT ||
        effectiveStatus === AttendanceStatus.UNDER_HOURS;
      const overtimeApprovedHours =
        worked && effectiveOvertime > 0 && effectiveOvertimeStatus === ApprovalStatus.APPROVED
          ? effectiveOvertime
          : 0;

      const meal = computeMealEligibility(
        { ...r, status: effectiveStatus },
        cateringOffSet,
        settings,
      );
      const isPaidLeaveOrSick =
        effectiveStatus === AttendanceStatus.SICK || effectiveStatus === AttendanceStatus.LEAVE;
      const dailyWageEarned = worked || isPaidLeaveOrSick ? emp.dailyWage : 0;
      const overtimePay = worked
        ? Math.round(overtimeApprovedHours * settings.overtimeRatePerHour)
        : 0;

      return {
        ...r,
        status: effectiveStatus,
        overtimeHours: effectiveOvertime,
        overtimeStatus: effectiveOvertimeStatus,
        overtimeApprovedHours,
        employeeName: emp.name,
        department: emp.department,
        requiredHours,
        workHours,
        shortMinutes,
        mealReason: meal.reason,
        mealAllowance: meal.amount,
        dailyWageEarned,
        overtimePay,
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return a.employeeId.localeCompare(b.employeeId);
    });
}

export function computePayrollRows(
  period: string,
  employees: Employee[],
  attendance: AttendanceRecord[],
  kasbon: KasbonRequest[],
  cateringOffDates: string[],
  financeApprovals: Record<string, boolean>,
  settings: CompanySettings,
): PayrollRow[] {
  const computed = computeAttendanceRows(
    attendance,
    employees,
    cateringOffDates,
    settings,
    period,
  );

  return employees
    .filter((e) => e.active)
    .map((emp) => {
      const empRows = computed.filter((r) => r.employeeId === emp.id);
      const totalDaysPresent = empRows.filter((r) => r.status === AttendanceStatus.PRESENT).length;
      const totalDaysUnderHours = empRows.filter(
        (r) => r.status === AttendanceStatus.UNDER_HOURS,
      ).length;
      const totalDaysPermit = empRows.filter((r) => r.status === AttendanceStatus.PERMIT).length;
      const totalDaysSick = empRows.filter((r) => r.status === AttendanceStatus.SICK).length;
      const totalDaysLeave = empRows.filter((r) => r.status === AttendanceStatus.LEAVE).length;
      const totalDaysOff = empRows.filter((r) => r.status === AttendanceStatus.OFF).length;
      const totalDaysAbsent = empRows.filter((r) => r.status === AttendanceStatus.ABSENT).length;
      const totalRequiredHours = empRows.reduce((s, r) => s + r.requiredHours, 0);
      const totalWorkHours = empRows.reduce((s, r) => s + r.workHours, 0);
      const totalShortMinutes = empRows.reduce((s, r) => s + r.shortMinutes, 0);
      const totalOvertimeHours = empRows.reduce((s, r) => s + r.overtimeApprovedHours, 0);
      const pendingOvertimeHours = empRows
        .filter((r) => r.overtimeHours > 0 && r.overtimeStatus === ApprovalStatus.PENDING)
        .reduce((s, r) => s + r.overtimeHours, 0);

      const mealDaysAfterNoon = empRows.filter((r) => r.mealReason === MealReason.AFTER_NOON).length;
      const mealDaysCateringOff = empRows.filter(
        (r) => r.mealReason === MealReason.CATERING_OFF,
      ).length;
      const totalMealDays = mealDaysAfterNoon + mealDaysCateringOff;
      const mealAllowanceTotal = empRows.reduce((s, r) => s + r.mealAllowance, 0);
      const approvedMealTotal = empRows
        .filter((r) => r.mealApproved)
        .reduce((s, r) => s + r.mealAllowance, 0);

      const baseDailyWageTotal = empRows.reduce((s, r) => s + r.dailyWageEarned, 0);
      const overtimePayTotal = empRows.reduce((s, r) => s + r.overtimePay, 0);
      const fixedAllowance = empRows.length > 0 ? emp.fixedAllowance : 0;

      const empDeductions = kasbon.filter(
        (k) =>
          k.employeeId === emp.id &&
          k.period === period &&
          k.status === ApprovalStatus.APPROVED,
      );
      const kasbonDeduction = empDeductions
        .filter((k) => k.type === 'KASBON')
        .reduce((s, k) => s + k.amount, 0);
      const otherDeduction = empDeductions
        .filter((k) => k.type === 'POTONGAN_LAIN')
        .reduce((s, k) => s + k.amount, 0);

      const grossPay = baseDailyWageTotal + mealAllowanceTotal + fixedAllowance + overtimePayTotal;

      // Optional BPJS employee deductions (only when enabled in Settings & employee registered)
      const bpjsBase = baseDailyWageTotal + fixedAllowance;
      const shouldDeductBpjs = Boolean(
        settings.bpjsDeductionEnabled && emp.bpjsReported && empRows.length > 0,
      );
      const bpjsJhtDeduction = shouldDeductBpjs
        ? Math.round(bpjsBase * ((settings.bpjsJhtRate ?? 2) / 100))
        : 0;
      const bpjsJpDeduction = shouldDeductBpjs
        ? Math.round(
            Math.min(bpjsBase, settings.bpjsSalaryCapJp ?? 10547400) *
              ((settings.bpjsJpRate ?? 1) / 100),
          )
        : 0;
      const bpjsKesDeduction = shouldDeductBpjs
        ? Math.round(
            Math.min(bpjsBase, settings.bpjsSalaryCapKes ?? 12000000) *
              ((settings.bpjsKesRate ?? 1) / 100),
          )
        : 0;
      const bpjsTotalDeduction = bpjsJhtDeduction + bpjsJpDeduction + bpjsKesDeduction;

      const pph21Scheme = settings.pph21Scheme || 'POTONG_GAJI';
      const pph21 = computePph21Ter(grossPay, emp.ptkpStatus);
      const pph21Deducted = pph21Scheme === 'POTONG_GAJI' ? pph21.amount : 0;

      const totalDeduction =
        kasbonDeduction + otherDeduction + pph21Deducted + bpjsTotalDeduction;
      const netPay = Math.max(0, grossPay - totalDeduction);

      return {
        employee: emp,
        period,
        totalDaysPresent,
        totalDaysUnderHours,
        totalDaysPermit,
        totalDaysSick,
        totalDaysLeave,
        totalDaysOff,
        totalDaysAbsent,
        totalRequiredHours: Math.round(totalRequiredHours * 10) / 10,
        totalWorkHours: Math.round(totalWorkHours * 10) / 10,
        totalShortMinutes,
        totalOvertimeHours: Math.round(totalOvertimeHours * 10) / 10,
        pendingOvertimeHours: Math.round(pendingOvertimeHours * 10) / 10,
        mealDaysAfterNoon,
        mealDaysCateringOff,
        totalMealDays,
        mealAllowanceTotal,
        approvedMealTotal,
        baseDailyWageTotal,
        fixedAllowance,
        overtimePayTotal,
        grossPay,
        kasbonDeduction,
        otherDeduction,
        bpjsJhtDeduction,
        bpjsJpDeduction,
        bpjsKesDeduction,
        bpjsTotalDeduction,
        terCategory: pph21.category,
        terRate: pph21.rate,
        pph21Amount: pph21.amount,
        pph21Deducted,
        pph21Scheme,
        totalDeduction,
        netPay,
        financeApproved: Boolean(financeApprovals[`${period}::${emp.id}`]),
      };
    });
}
