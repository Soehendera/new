import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { ApprovalStatus, Employee, KasbonRequest } from '../../types/hris';
import { formatDateId, formatPeriodLabel, formatRupiah } from '../../utils/format';
import { RupiahInput } from '../shared/RupiahInput';

interface KasbonViewProps {
  period: string;
  employees: Employee[];
  kasbon: KasbonRequest[];
  isPeriodLocked?: boolean;
  onAddKasbon: (request: KasbonRequest) => void;
  onUpdateKasbonStatus: (id: string, status: ApprovalStatus) => void;
}

export const KasbonView: React.FC<KasbonViewProps> = ({
  period,
  employees,
  kasbon,
  isPeriodLocked = false,
  onAddKasbon,
  onUpdateKasbonStatus,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [empId, setEmpId] = useState(employees[0]?.id ?? '');
  const [type, setType] = useState<'KASBON' | 'POTONGAN_LAIN'>('KASBON');
  const [amount, setAmount] = useState('250000');
  const [reason, setReason] = useState('');

  const empMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const periodItems = useMemo(
    () =>
      kasbon
        .filter((k) => k.period === period)
        .filter((k) => statusFilter === 'ALL' || k.status === statusFilter),
    [kasbon, period, statusFilter],
  );

  const totalApproved = kasbon
    .filter((k) => k.period === period && k.status === ApprovalStatus.APPROVED)
    .reduce((s, k) => s + k.amount, 0);
  const totalPending = kasbon
    .filter((k) => k.period === period && k.status === ApprovalStatus.PENDING)
    .reduce((s, k) => s + k.amount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Number(amount.replace(/[^\d]/g, '')) || 0);
    if (!empId || num <= 0 || !reason.trim()) return;
    onAddKasbon({
      id: `${type === 'KASBON' ? 'KSB' : 'POT'}-${Date.now().toString().slice(-6)}`,
      employeeId: empId,
      period,
      requestDate: new Date().toISOString().slice(0, 10),
      amount: num,
      reason: reason.trim(),
      type,
      status: ApprovalStatus.APPROVED,
      note: 'Ditambahkan oleh Admin HR',
    });
    setReason('');
    setAmount('250000');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Potongan Disetujui</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(totalApproved)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Otomatis memotong slip {formatPeriodLabel(period)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Menunggu Persetujuan HR</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {formatRupiah(totalPending)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Belum mengurangi gaji bersih</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Catat Potongan Manual</p>
            <p className="mt-1 text-sm text-slate-700">Kasbon atau potongan lain</p>
          </div>
          <button
            type="button"
            disabled={isPeriodLocked}
            onClick={() => setShowAdd(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            {(
              [
                ['ALL', 'Semua'],
                [ApprovalStatus.PENDING, 'Menunggu'],
                [ApprovalStatus.APPROVED, 'Disetujui'],
                [ApprovalStatus.REJECTED, 'Ditolak'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">{periodItems.length} catatan</p>
        </div>

        {/* Mobile cards */}
        <div className="divide-y divide-slate-100 sm:hidden">
          {periodItems.map((item) => {
            const emp = empMap.get(item.employeeId);
            return (
              <div key={item.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-slate-900 truncate">
                      {emp?.name || item.employeeId}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      NIK {emp?.nikKaryawan || '-'} · {formatDateId(item.requestDate)}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 whitespace-nowrap">
                    {formatRupiah(item.amount)}
                  </p>
                </div>
                <p className="text-xs text-slate-600">
                  {item.type === 'KASBON' ? 'Kasbon' : 'Potongan Lain'} · {item.reason}
                </p>
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-xs">
                  <span
                    className={`font-medium ${
                      item.status === ApprovalStatus.APPROVED
                        ? 'text-emerald-700'
                        : item.status === ApprovalStatus.PENDING
                        ? 'text-amber-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {item.status === ApprovalStatus.APPROVED
                      ? 'Disetujui'
                      : item.status === ApprovalStatus.PENDING
                      ? 'Menunggu'
                      : 'Ditolak'}
                  </span>
                  {item.status === ApprovalStatus.PENDING && !isPeriodLocked && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onUpdateKasbonStatus(item.id, ApprovalStatus.APPROVED)}
                        className="font-medium text-teal-700"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateKasbonStatus(item.id, ApprovalStatus.REJECTED)}
                        className="font-medium text-rose-700"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                  {item.status === ApprovalStatus.PENDING && isPeriodLocked && (
                    <span className="text-slate-400">Periode terkunci</span>
                  )}
                </div>
              </div>
            );
          })}
          {periodItems.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada pengajuan kasbon atau potongan pada filter ini.
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Tanggal</th>
                <th className="py-3 px-3">Karyawan</th>
                <th className="py-3 px-3">Jenis</th>
                <th className="py-3 px-3">Keterangan</th>
                <th className="py-3 px-3 text-right">Nominal</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periodItems.map((item) => {
                const emp = empMap.get(item.employeeId);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDateId(item.requestDate)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{emp?.name || item.employeeId}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        NIK {emp?.nikKaryawan || '-'}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {item.type === 'KASBON' ? 'Kasbon' : 'Potongan Lain'}
                    </td>
                    <td className="py-3 px-3 text-slate-700 max-w-xs truncate">{item.reason}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                      {item.status === ApprovalStatus.APPROVED && (
                        <span className="text-emerald-700">Disetujui</span>
                      )}
                      {item.status === ApprovalStatus.PENDING && (
                        <span className="text-amber-700">Menunggu</span>
                      )}
                      {item.status === ApprovalStatus.REJECTED && (
                        <span className="text-rose-700">Ditolak</span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap space-x-2">
                      {item.status === ApprovalStatus.PENDING && !isPeriodLocked ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateKasbonStatus(item.id, ApprovalStatus.APPROVED)
                            }
                            className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateKasbonStatus(item.id, ApprovalStatus.REJECTED)
                            }
                            className="text-xs font-medium text-rose-700 hover:text-rose-900 hover:underline"
                          >
                            Tolak
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {isPeriodLocked && item.status === ApprovalStatus.PENDING
                            ? 'Terkunci'
                            : 'Selesai'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {periodItems.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada pengajuan kasbon atau potongan pada filter ini.
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Tambah Kasbon / Potongan
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Karyawan</label>
                <select
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nikKaryawan} — {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as 'KASBON' | 'POTONGAN_LAIN')}
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="KASBON">Kasbon</option>
                    <option value="POTONGAN_LAIN">Potongan Lain</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal
                  </label>
                  <RupiahInput
                    required
                    value={amount}
                    onValueChange={(val) => setAmount(String(val))}
                    placeholder="250.000"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alasan / Keterangan
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  placeholder="Contoh: Kasbon kebutuhan keluarga"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Simpan &amp; Setujui
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
