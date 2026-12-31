import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Save } from 'lucide-react';
import {
  CompanySettings,
  ComputedAttendanceRow,
  MealReason,
  PayrollRow,
} from '../../types/hris';
import {
  DAY_NAMES_ID,
  MONTH_NAMES_ID,
  formatDateId,
  formatPeriodLabel,
  formatPeriodRangeLabel,
  formatRupiah,
  getDatesInPeriodRange,
  getMealReasonLabel,
} from '../../utils/format';
import { RupiahInput } from '../shared/RupiahInput';

interface MealAllowanceViewProps {
  period: string;
  payrollRows: PayrollRow[];
  attendanceRows: ComputedAttendanceRow[];
  cateringOffDates: string[];
  settings: CompanySettings;
  isPeriodLocked?: boolean;
  onUpdateSettings: (partial: Partial<CompanySettings>) => void;
  onToggleCateringOff: (dateStr: string) => void;
  onToggleMealApproval: (recordId: string) => void;
  onApproveAllMeals: (period: string, approved: boolean, cutoffEndDay?: number) => void;
}

export const MealAllowanceView: React.FC<MealAllowanceViewProps> = ({
  period,
  payrollRows,
  attendanceRows,
  cateringOffDates,
  settings,
  isPeriodLocked = false,
  onUpdateSettings,
  onToggleCateringOff,
  onToggleMealApproval,
  onApproveAllMeals,
}) => {
  const [rateInput, setRateInput] = useState(String(settings.mealAllowanceRate));
  const [cutoffInput, setCutoffInput] = useState(settings.mealCutoffTime);
  const [savedNotice, setSavedNotice] = useState('');
  const [historyTab, setHistoryTab] = useState<'recap' | 'history'>('recap');

  const days = useMemo(
    () => getDatesInPeriodRange(period, settings.payrollCutoffEndDay),
    [period, settings.payrollCutoffEndDay],
  );
  const isCrossMonth = Boolean(settings.payrollCutoffEndDay && settings.payrollCutoffEndDay > 0);
  const cateringOffSet = useMemo(() => new Set(cateringOffDates), [cateringOffDates]);
  const periodCateringOffCount = days.filter((d) => cateringOffSet.has(d)).length;

  const eligibleRows = useMemo(
    () => attendanceRows.filter((r) => r.mealReason !== MealReason.NONE),
    [attendanceRows],
  );
  const totalMealAmount = payrollRows.reduce((s, r) => s + r.mealAllowanceTotal, 0);
  const totalApprovedAmount = payrollRows.reduce((s, r) => s + r.approvedMealTotal, 0);
  const unapprovedCount = eligibleRows.filter((r) => !r.mealApproved).length;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const numericRate = Math.max(0, Number(rateInput.replace(/[^\d]/g, '')) || 0);
    onUpdateSettings({
      mealAllowanceRate: numericRate,
      mealCutoffTime: cutoffInput || '12:00',
    });
    setRateInput(String(numericRate));
    setSavedNotice(
      `Nominal uang makan diperbarui ke ${formatRupiah(numericRate)} per hari. Semua slip gaji otomatis terhitung ulang.`,
    );
    setTimeout(() => setSavedNotice(''), 4000);
  };

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Top Grid: Config + Official Rule Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pengaturan Nominal Uang Makan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dihitung terpisah dari upah harian agar transparan pada slip gaji.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nominal per Orang / Hari
                </label>
                <RupiahInput
                  value={rateInput}
                  onValueChange={(val) => setRateInput(String(val))}
                  placeholder="25.000"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Batas Jam Masuk Otomatis
                </label>
                <input
                  type="time"
                  value={cutoffInput}
                  onChange={(e) => setCutoffInput(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Total bulan ini:{' '}
              <strong className="font-mono text-slate-900">{formatRupiah(totalMealAmount)}</strong>
            </span>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Nominal
            </button>
          </div>
        </form>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Aturan Pemberian Uang Makan Otomatis
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Diterapkan langsung saat absensi diimpor atau catering libur dicentang.
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Kondisi Kehadiran</th>
                  <th className="py-2.5 px-4">Ketentuan</th>
                  <th className="py-2.5 px-6 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3.5 px-6 font-medium text-slate-900">
                    Masuk kerja setelah pukul {settings.mealCutoffTime}
                  </td>
                  <td className="py-3.5 px-4 text-emerald-700 font-medium text-xs">
                    Otomatis diberikan
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                    {formatRupiah(settings.mealAllowanceRate)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-6 font-medium text-slate-900">
                    Masuk kerja ≤ {settings.mealCutoffTime}, catering libur (dicentang Admin)
                  </td>
                  <td className="py-3.5 px-4 text-emerald-700 font-medium text-xs">
                    Diberikan
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                    {formatRupiah(settings.mealAllowanceRate)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-6 font-medium text-slate-900">
                    Masuk kerja ≤ {settings.mealCutoffTime}, catering tersedia
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 text-xs">
                    Tidak diberikan
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-500">
                    Rp 0
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Checklist Catering Libur */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Checklist Catering Libur — Masuk ≤ {settings.mealCutoffTime} ({formatPeriodLabel(period)})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rentang <span className="font-mono">{formatPeriodRangeLabel(period, settings.payrollCutoffEndDay)}</span> · Klik tanggal ketika catering libur agar karyawan masuk pagi (≤ {settings.mealCutoffTime}) otomatis menerima uang makan.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-teal-800 font-medium whitespace-nowrap">
            {periodCateringOffCount} hari catering libur
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10 gap-2">
          {days.map((dateStr) => {
            const active = cateringOffSet.has(dateStr);
            const dayNum = Number(dateStr.slice(8, 10));
            const monthShort = MONTH_NAMES_ID[Number(dateStr.slice(5, 7)) - 1]?.slice(0, 3) ?? '';
            const dt = new Date(
              Number(dateStr.slice(0, 4)),
              Number(dateStr.slice(5, 7)) - 1,
              dayNum,
            );
            const dayShort = DAY_NAMES_ID[dt.getDay()].slice(0, 3);
            return (
              <button
                key={dateStr}
                type="button"
                disabled={isPeriodLocked}
                onClick={() => onToggleCateringOff(dateStr)}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  isPeriodLocked ? 'cursor-not-allowed opacity-70 ' : ''
                }${
                  active
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-teal-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-sm font-mono tabular-nums font-semibold ${
                      active ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {dayNum}
                    {isCrossMonth && (
                      <span
                        className={`ml-0.5 text-[9px] font-sans font-normal ${
                          active ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        {monthShort}
                      </span>
                    )}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                </div>
                <p className={`text-[11px] mt-0.5 ${active ? 'text-teal-100' : 'text-slate-500'}`}>
                  {active ? 'Libur' : dayShort}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recap & Approval History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            <button
              type="button"
              onClick={() => setHistoryTab('recap')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                historyTab === 'recap'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Bulanan per Karyawan
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('history')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                historyTab === 'history'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat &amp; Persetujuan HR ({unapprovedCount} menunggu)
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Disetujui: {formatRupiah(totalApprovedAmount)} / {formatRupiah(totalMealAmount)}
            </span>
            <button
              type="button"
              disabled={isPeriodLocked}
              onClick={() => onApproveAllMeals(period, true, settings.payrollCutoffEndDay)}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
            >
              Setujui Semua HR
            </button>
          </div>
        </div>

        {historyTab === 'recap' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Karyawan</th>
                  <th className="py-3 px-3 text-right">Masuk &gt; {settings.mealCutoffTime}</th>
                  <th className="py-3 px-3 text-right">Catering Libur</th>
                  <th className="py-3 px-3 text-right">Total Hari Makan</th>
                  <th className="py-3 px-3 text-right">Disetujui HR</th>
                  <th className="py-3 px-6 text-right">Total Uang Makan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {payrollRows.map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6">
                      <p className="font-medium text-slate-900">{row.employee.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        NIK {row.employee.nikKaryawan} · {row.employee.department}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.mealDaysAfterNoon} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.mealDaysCateringOff} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {row.totalMealDays} hr
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatRupiah(row.approvedMealTotal)}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(row.mealAllowanceTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Tanggal</th>
                  <th className="py-3 px-3">Karyawan</th>
                  <th className="py-3 px-3 text-right">Jam Masuk</th>
                  <th className="py-3 px-3">Alasan Uang Makan</th>
                  <th className="py-3 px-3 text-right">Nominal</th>
                  <th className="py-3 px-6 text-right">Persetujuan Admin HR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {eligibleRows.slice(0, 80).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-6 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {formatDateId(row.date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{row.employeeName}</span>
                      <span className="ml-2 text-[11px] text-slate-500 font-mono">
                        {payrollRows.find((p) => p.employee.id === row.employeeId)?.employee.nikKaryawan || row.employeeId}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.clockIn}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {getMealReasonLabel(row.mealReason)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatRupiah(row.mealAllowance)}
                    </td>
                    <td className="py-2.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isPeriodLocked}
                        onClick={() => onToggleMealApproval(row.id)}
                        className={`text-xs font-medium ${
                          isPeriodLocked
                            ? 'text-slate-400 cursor-not-allowed'
                            : row.mealApproved
                            ? 'text-emerald-700 hover:underline'
                            : 'text-amber-700 hover:underline'
                        }`}
                      >
                        {row.mealApproved ? 'Disetujui HR' : 'Setujui'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
