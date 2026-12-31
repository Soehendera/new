import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { CompanySettings } from '../../types/hris';
import { formatDateId, formatRupiah, MONTH_NAMES_ID } from '../../utils/format';
import { AnnualA1Summary } from '../../utils/tax';
import { BrandMark } from './BrandMark';

interface FormA1ModalProps {
  summary: AnnualA1Summary;
  settings: CompanySettings;
  onClose: () => void;
}

export const FormA1Modal: React.FC<FormA1ModalProps> = ({
  summary,
  settings,
  onClose,
}) => {
  const { employee } = summary;
  const startMonthLabel = MONTH_NAMES_ID[summary.startMonth - 1] || String(summary.startMonth);
  const endMonthLabel = MONTH_NAMES_ID[summary.endMonth - 1] || String(summary.endMonth);
  const isOverpaid = summary.diffAmount < 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 truncate">
              Bukti Potong 1721-A1 (BPA1) — {employee.name}
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              {summary.isResignedThisYear
                ? `Masa Pajak Terakhir (Resign ${formatDateId(employee.resignDate || '')})`
                : `Tahun Pajak ${summary.year}`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup formulir 1721-A1"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 bg-slate-100/70 max-h-[82vh] overflow-y-auto">
          <div className="bg-white text-slate-900 p-6 sm:p-8 border border-slate-200 rounded-xl print-area">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#0B1220]">
              <div className="flex items-start gap-3">
                <BrandMark variant="light" size="md" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 leading-tight">
                    {settings.companyName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 max-w-sm">
                    {settings.companyAddress}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    NPWP Pemotong: {settings.companyNpwp || '-'}
                  </p>
                </div>
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-sm font-semibold text-[#0B1220] tracking-wide">
                  FORMULIR 1721-A1 / BPA1
                </p>
                <p className="text-xs font-medium text-slate-700 mt-0.5">
                  Bukti Pemotongan PPh Pasal 21 Pegawai Tetap
                </p>
                <p className="text-[11px] font-mono text-slate-600 mt-1">
                  No: {employee.a1Number || 'DRAF / BELUM DITERBITKAN'}
                </p>
                <p className="mt-1 text-xs font-medium">
                  {employee.a1Reported ? (
                    <span className="text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Sudah Dilapor ({employee.a1ReportedDate ? formatDateId(employee.a1ReportedDate) : '-'})
                    </span>
                  ) : (
                    <span className="text-amber-700">
                      {summary.isResignedThisYear ? 'Wajib Lapor — Karyawan Resign' : 'Draf · Belum Dilapor'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 py-4 border-b border-slate-200 text-[13px]">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">NIK Karyawan</span>
                <span className="font-mono font-semibold text-slate-900">{employee.nikKaryawan}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Masa Perolehan</span>
                <span className="font-mono font-medium text-slate-900 text-right">
                  {startMonthLabel.slice(0, 3)} – {endMonthLabel.slice(0, 3)} {summary.year} ({summary.monthsWorked} bln)
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">NIK / NPWP (16 Digit)</span>
                <span className="font-mono tabular-nums text-slate-800">{employee.nikKtp}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Status PTKP</span>
                <span className="font-mono font-semibold text-slate-900">{employee.ptkpStatus}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Nama Lengkap</span>
                <span className="font-semibold text-slate-900 text-right">{employee.name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Status Pegawai</span>
                <span className="font-medium text-slate-900 text-right">
                  {summary.isResignedThisYear
                    ? `Resign · ${formatDateId(employee.resignDate || '')}`
                    : 'Aktif'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Jabatan / Dept.</span>
                <span className="text-slate-800 text-right">
                  {employee.position} · {employee.department}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Keterangan</span>
                <span className="text-slate-800 text-right">
                  {summary.isResignedThisYear
                    ? employee.resignReason || 'Berhenti Bekerja'
                    : 'Penghitungan Tahunan Desember'}
                </span>
              </div>
            </div>

            {/* Rincian Perhitungan Pasal 17 */}
            <div className="py-5 space-y-2.5 text-[13px]">
              <h4 className="text-xs font-semibold text-[#0B1220] pb-2 border-b border-slate-200">
                RINCIAN PENGHASILAN &amp; PENGHITUNGAN PPh PASAL 21 (TARIF PROGRESIF PASAL 17)
              </h4>

              <div className="flex justify-between gap-4 py-1">
                <div>
                  <span className="text-slate-800">1. Jumlah Penghasilan Bruto</span>
                  <span className="block text-[11px] text-slate-500">
                    Tercatat aplikasi ({summary.recordedMonthsCount} bln): {formatRupiah(summary.recordedGrossTotal)}
                    {summary.priorGross > 0 && ` + Bulan sebelumnya: ${formatRupiah(summary.priorGross)}`}
                  </span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                  {formatRupiah(summary.annualGross)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1">
                <div>
                  <span className="text-slate-800">2. Pengurangan: Biaya Jabatan</span>
                  <span className="block text-[11px] text-slate-500">
                    5% × Bruto, maks. Rp 500.000/bln ({summary.monthsWorked} bln bekerja)
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  - {formatRupiah(summary.biayaJabatan)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-t border-slate-200 font-medium">
                <span className="text-slate-900">3. Jumlah Penghasilan Neto</span>
                <span className="font-mono tabular-nums text-slate-900 whitespace-nowrap">
                  {formatRupiah(summary.netIncome)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1">
                <span className="text-slate-800">
                  4. Penghasilan Tidak Kena Pajak (PTKP {employee.ptkpStatus})
                </span>
                <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  - {formatRupiah(summary.ptkpAnnual)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-t border-slate-200 font-medium">
                <span className="text-slate-900">
                  5. Penghasilan Kena Pajak (PKP, dibulatkan ribuan ke bawah)
                </span>
                <span className="font-mono tabular-nums text-slate-900 whitespace-nowrap">
                  {formatRupiah(summary.pkp)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-t border-slate-300 font-semibold">
                <span className="text-slate-900">
                  6. PPh Pasal 21 Terutang (Pasal 17 UU HPP)
                </span>
                <span className="font-mono tabular-nums text-teal-800 whitespace-nowrap">
                  {formatRupiah(summary.pph21Pasal17)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1">
                <div>
                  <span className="text-slate-800">
                    7. PPh Pasal 21 yang Telah Dipotong Sebelumnya (TER)
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Tercatat aplikasi: {formatRupiah(summary.recordedPph21Withheld)}
                    {summary.priorTaxWithheld > 0 && ` + Bulan sebelumnya: ${formatRupiah(summary.priorTaxWithheld)}`}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  - {formatRupiah(summary.totalWithheld)}
                </span>
              </div>
            </div>

            {/* Net Diff Band */}
            <div className="p-4 bg-[var(--brand-dark)] text-white rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-teal-300">
                  {summary.diffAmount === 0
                    ? '8. Status Pajak Masa Terakhir (Nihil)'
                    : isOverpaid
                    ? '8. PPh Pasal 21 Lebih Potong (Dikembalikan ke Karyawan)'
                    : '8. PPh Pasal 21 Kurang Potong (Dilunasi pada Masa Terakhir)'}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Selisih angka 6 − angka 7 sesuai rekonsiliasi Pasal 17 PMK 168/2023.
                </p>
              </div>
              <p className="text-xl font-semibold font-mono tabular-nums whitespace-nowrap">
                {isOverpaid
                  ? `(${formatRupiah(Math.abs(summary.diffAmount))})`
                  : formatRupiah(summary.diffAmount)}
              </p>
            </div>

            {/* Signatures */}
            <div className="mt-8 grid grid-cols-2 gap-10 text-center text-xs text-slate-600">
              <div>
                <p>Penerima Penghasilan,</p>
                <div className="h-14" />
                <p className="border-t border-slate-300 pt-1.5 font-semibold text-slate-900">
                  {employee.name}
                </p>
              </div>
              <div>
                <p>Pemotong Pajak ({settings.companyName}),</p>
                <div className="h-14" />
                <p className="border-t border-slate-300 pt-1.5 font-semibold text-slate-900">
                  {settings.financeManagerName}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
