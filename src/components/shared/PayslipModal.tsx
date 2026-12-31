import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { CompanySettings, PayrollRow } from '../../types/hris';
import {
  formatPeriodLabel,
  formatPeriodRangeLabel,
  formatRupiah,
  terbilangRupiah,
} from '../../utils/format';
import { BrandMark } from './BrandMark';

interface PayslipDocumentProps {
  payroll: PayrollRow;
  settings: CompanySettings;
}

export const PayslipDocument: React.FC<PayslipDocumentProps> = ({ payroll, settings }) => {
  const totalWorkedDays = payroll.totalDaysPresent + payroll.totalDaysUnderHours;
  const totalPaidDays = totalWorkedDays + payroll.totalDaysSick + payroll.totalDaysLeave;

  return (
    <div className="bg-white text-slate-900 p-6 sm:p-9 border border-slate-200 rounded-xl print-area">
      {/* Corporate Letterhead */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#0B1220]">
        <div className="flex items-start gap-3.5">
          <BrandMark variant="light" size="md" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 leading-tight">
              {settings.companyName}
            </h2>
            <p className="mt-1 text-xs text-slate-600 max-w-sm leading-relaxed">
              {settings.companyAddress}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
              Telp. {settings.companyPhone}
            </p>
          </div>
        </div>
        <div className="sm:text-right shrink-0">
          <p className="text-sm font-semibold tracking-wide text-[#0B1220]">
            SLIP GAJI KARYAWAN
          </p>
          <p className="mt-0.5 text-sm font-medium text-slate-700">
            Periode {formatPeriodLabel(payroll.period)}
          </p>
          <p className="text-[11px] font-mono text-slate-500">
            {formatPeriodRangeLabel(payroll.period, settings.payrollCutoffEndDay)}
          </p>
          <p className="mt-1.5 text-xs font-medium">
            <span className="text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Slip Gaji Resmi
            </span>
          </p>
        </div>
      </div>

      {/* Employee identity & Attendance summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-2 py-5 border-b border-slate-200 text-[13px]">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">NIK Karyawan</span>
          <span className="font-mono font-semibold text-slate-900">
            {payroll.employee.nikKaryawan}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Total Hari Kerja</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {totalWorkedDays} hari
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">NIK KTP (16 Digit)</span>
          <span className="font-mono tabular-nums text-slate-800">{payroll.employee.nikKtp}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Total Hari OFF</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {payroll.totalDaysOff} hari
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Nama Lengkap</span>
          <span className="font-semibold text-slate-900 text-right">{payroll.employee.name}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Alpa / Kurang Jam</span>
          <span className="font-mono tabular-nums text-slate-900">
            {payroll.totalDaysAbsent} hr · {payroll.totalDaysUnderHours} hr ({payroll.totalShortMinutes} mnt)
          </span>
        </div>
        {(payroll.totalDaysSick > 0 ||
          payroll.totalDaysLeave > 0 ||
          payroll.totalDaysPermit > 0) && (
          <div className="flex justify-between gap-4 sm:col-span-2">
            <span className="text-slate-500">Sakit / Cuti / Izin</span>
            <span className="font-mono tabular-nums text-slate-900">
              {payroll.totalDaysSick} sakit · {payroll.totalDaysLeave} cuti · {payroll.totalDaysPermit} izin
            </span>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Jabatan / Dept.</span>
          <span className="text-slate-800 text-right">
            {payroll.employee.position} · {payroll.employee.department}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Jam Aktual / Target</span>
          <span className="font-mono tabular-nums text-slate-900">
            {payroll.totalWorkHours.toFixed(1)} / {payroll.totalRequiredHours.toFixed(1)} jam
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Status PTKP</span>
          <span className="font-mono text-slate-800">{payroll.employee.ptkpStatus}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Total Lembur</span>
          <span className="font-mono tabular-nums font-semibold text-teal-800">
            {payroll.totalOvertimeHours} jam
          </span>
        </div>
        <div className="flex justify-between gap-4 sm:col-span-2 pt-1.5 border-t border-slate-100">
          <span className="text-slate-500">Rekening Transfer</span>
          <span className="font-mono text-slate-900 text-right">
            {payroll.employee.bankName} · {payroll.employee.bankAccount}
          </span>
        </div>
      </div>

      {/* Earnings & Deductions ledger */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-6 border-b border-slate-200 text-[13px]">
        <div>
          <h3 className="text-xs font-semibold text-[#0B1220] pb-2 mb-3 border-b border-slate-200">
            A. Rincian Pendapatan
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between gap-3">
              <div>
                <p className="text-slate-800">Upah Harian</p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {totalPaidDays} hari × {formatRupiah(payroll.employee.dailyWage)}
                  {payroll.totalDaysSick + payroll.totalDaysLeave > 0
                    ? ` (termasuk ${payroll.totalDaysSick + payroll.totalDaysLeave} hr sakit/cuti)`
                    : ''}
                </p>
              </div>
              <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                {formatRupiah(payroll.baseDailyWageTotal)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <div>
                <p className="text-slate-800">Uang Makan (Terpisah)</p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {payroll.mealDaysAfterNoon} hr &gt;12.00 · {payroll.mealDaysCateringOff} hr catering libur × {formatRupiah(settings.mealAllowanceRate)}
                </p>
              </div>
              <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                {formatRupiah(payroll.mealAllowanceTotal)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <p className="text-slate-800">Tunjangan Tetap</p>
              <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                {formatRupiah(payroll.fixedAllowance)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <div>
                <p className="text-slate-800">Upah Lembur (Disetujui Admin)</p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {payroll.totalOvertimeHours} jam × {formatRupiah(settings.overtimeRatePerHour)}
                </p>
              </div>
              <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                {formatRupiah(payroll.overtimePayTotal)}
              </span>
            </div>

            <div className="pt-3 border-t border-slate-300 flex justify-between gap-3 font-semibold text-slate-900">
              <span>Total Pendapatan (A)</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                {formatRupiah(payroll.grossPay)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-[#0B1220] pb-2 mb-3 border-b border-slate-200">
              B. Kasbon &amp; Potongan
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between gap-3">
                <p className="text-slate-800">Potongan Kasbon Disetujui</p>
                <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                  {formatRupiah(payroll.kasbonDeduction)}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <p className="text-slate-800">Potongan Lainnya</p>
                <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                  {formatRupiah(payroll.otherDeduction)}
                </span>
              </div>

              {payroll.bpjsTotalDeduction > 0 && (
                <div className="flex justify-between gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-slate-800">Iuran BPJS Karyawan</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      JHT {formatRupiah(payroll.bpjsJhtDeduction)} · JP{' '}
                      {formatRupiah(payroll.bpjsJpDeduction)} · Kes{' '}
                      {formatRupiah(payroll.bpjsKesDeduction)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                    {formatRupiah(payroll.bpjsTotalDeduction)}
                  </span>
                </div>
              )}

              <div className="flex justify-between gap-3 pt-2 border-t border-slate-100">
                <div>
                  <p className="text-slate-800">
                    PPh 21 TER{' '}
                    <span className="text-[11px] font-mono text-slate-500">
                      (Kat. {payroll.terCategory} · {payroll.terRate}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {payroll.pph21Scheme === 'POTONG_GAJI'
                      ? 'Ditanggung karyawan (potong gaji bersih)'
                      : 'Ditanggung perusahaan (tidak memotong gaji)'}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                  {payroll.pph21Scheme === 'POTONG_GAJI'
                    ? formatRupiah(payroll.pph21Deducted)
                    : `${formatRupiah(payroll.pph21Amount)} (PT)`}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-6 border-t border-slate-300 flex justify-between gap-3 font-semibold text-slate-900">
            <span>Total Potongan (B)</span>
            <span className="font-mono tabular-nums text-rose-700 whitespace-nowrap">
              - {formatRupiah(payroll.totalDeduction)}
            </span>
          </div>
        </div>
      </div>

      {/* Take Home Pay Band with Terbilang */}
      <div className="mt-5 p-5 bg-[var(--brand-dark)] text-white rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-teal-300 font-medium">
            Gaji Bersih Diterima (A − B)
          </p>
          <p className="mt-1 text-xs text-slate-300 italic">
            Terbilang: {terbilangRupiah(payroll.netPay)}
          </p>
        </div>
        <p className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums text-white whitespace-nowrap">
          {formatRupiah(payroll.netPay)}
        </p>
      </div>

      {/* Signatures */}
      <div className="mt-8 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
        <div>
          <p>Disiapkan oleh HR,</p>
          <div className="h-14 flex items-end justify-center pb-1">
            <span className="text-[11px] text-slate-400 font-mono">Dokumen Resmi HR</span>
          </div>
          <p className="border-t border-slate-300 pt-1.5 font-medium text-slate-900">
            {settings.hrManagerName}
          </p>
        </div>
        <div>
          <p>Mengetahui Finance,</p>
          <div className="h-14" />
          <p className="border-t border-slate-300 pt-1.5 font-medium text-slate-900">
            {settings.financeManagerName}
          </p>
        </div>
        <div>
          <p>Diterima Karyawan,</p>
          <div className="h-14" />
          <p className="border-t border-slate-300 pt-1.5 font-medium text-slate-900">
            {payroll.employee.name}
          </p>
        </div>
      </div>

      <p className="mt-6 text-[11px] text-slate-400 text-center">
        Dokumen ini dicetak dari sistem HRIS &amp; Payroll Pro {settings.companyName} dan bersifat rahasia pribadi karyawan.
      </p>
    </div>
  );
};

interface PayslipModalProps {
  payroll: PayrollRow;
  settings: CompanySettings;
  onClose: () => void;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({ payroll, settings, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 truncate">
              Slip Gaji — {payroll.employee.name}
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              NIK {payroll.employee.nikKaryawan} · {formatPeriodLabel(payroll.period)} ({formatPeriodRangeLabel(payroll.period, settings.payrollCutoffEndDay)})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup slip gaji"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 bg-slate-100/70 max-h-[82vh] overflow-y-auto">
          <PayslipDocument payroll={payroll} settings={settings} />
        </div>
      </div>
    </div>
  );
};
