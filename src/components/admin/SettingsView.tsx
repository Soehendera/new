import React, { useState } from 'react';
import {
  Save,
  RotateCcw,
  CheckCircle2,
  Lock,
  Unlock,
  CalendarRange,
  Plus,
  Trash2,
  Briefcase,
  RefreshCw,
  ShieldCheck,
  Download,
  Upload,
  Type,
  Palette,
  Eye,
  EyeOff,
} from 'lucide-react';
import { CompanySettings, Employee, HrisState, PositionWageRate } from '../../types/hris';
import { formatPeriodLabel, formatPeriodRangeLabel, formatRupiah } from '../../utils/format';
import { RupiahInput } from '../shared/RupiahInput';

interface SettingsViewProps {
  settings: CompanySettings;
  fullState?: HrisState;
  employees?: Employee[];
  availablePeriods?: string[];
  currentPeriod?: string;
  lockedPeriods?: Record<string, boolean>;
  onToggleLockPeriod?: (period: string) => void;
  onAddPeriod?: (period: string) => boolean;
  onImportBackup?: (state: HrisState) => void;
  onApplyPositionWage?: (positionKeyword: string, dailyWage: number, fixedAllowance: number) => void;
  onUpdateSettings: (partial: Partial<CompanySettings>) => void;
  onResetDemoData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  fullState,
  employees = [],
  availablePeriods = [],
  currentPeriod = '2026-12',
  lockedPeriods = {},
  onToggleLockPeriod,
  onAddPeriod,
  onImportBackup,
  onApplyPositionWage,
  onUpdateSettings,
  onResetDemoData,
}) => {
  const [form, setForm] = useState<CompanySettings>(settings);
  const [saved, setSaved] = useState(false);
  const [applyNotice, setApplyNotice] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [newPeriodInput, setNewPeriodInput] = useState('2027-01');
  const [confirmReset, setConfirmReset] = useState(false);
  const [newPosName, setNewPosName] = useState('');
  const [newPosDaily, setNewPosDaily] = useState(145000);
  const [newPosAllow, setNewPosAllow] = useState(250000);
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const wageRates = form.positionWageRates ?? [];

  const updateWageRate = (id: string, partial: Partial<PositionWageRate>) => {
    setForm((prev) => ({
      ...prev,
      positionWageRates: (prev.positionWageRates ?? []).map((r) =>
        r.id === id ? { ...r, ...partial } : r,
      ),
    }));
  };

  const addWageRate = () => {
    const clean = newPosName.trim();
    if (!clean) return;
    const nextItem: PositionWageRate = {
      id: `pos-${Date.now()}`,
      position: clean,
      dailyWage: Math.max(0, newPosDaily),
      fixedAllowance: Math.max(0, newPosAllow),
    };
    const nextList = [...(form.positionWageRates ?? []), nextItem];
    setForm((prev) => ({ ...prev, positionWageRates: nextList }));
    onUpdateSettings({ positionWageRates: nextList });
    setNewPosName('');
    setNewPosDaily(145000);
    setNewPosAllow(250000);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const removeWageRate = (id: string) => {
    const nextList = (form.positionWageRates ?? []).filter((r) => r.id !== id);
    setForm((prev) => ({ ...prev, positionWageRates: nextList }));
  };

  const handleApplyToEmployees = (rate: PositionWageRate) => {
    if (!onApplyPositionWage) return;
    const needle = rate.position.trim().toLowerCase();
    const matched = employees.filter((e) => e.position.toLowerCase().includes(needle));
    onUpdateSettings({ positionWageRates: form.positionWageRates });
    if (matched.length === 0) {
      setApplyNotice(`Tidak ada karyawan dengan jabatan mengandung "${rate.position}".`);
    } else {
      onApplyPositionWage(rate.position, rate.dailyWage, rate.fixedAllowance);
      setApplyNotice(
        `Standar ${rate.position} (${formatRupiah(rate.dailyWage)}/hari) diterapkan ke ${matched.length} karyawan.`,
      );
    }
    setTimeout(() => setApplyNotice(''), 4500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 3500);
  };

  const handleExportBackup = () => {
    if (!fullState) return;
    const payload = JSON.stringify(fullState, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Backup_HRIS_${settings.companyName.replace(/\s+/g, '_')}_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupNotice({ ok: true, text: 'File backup JSON berhasil diunduh ke perangkat Anda.' });
    setTimeout(() => setBackupNotice(null), 4000);
  };

  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportBackup) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as HrisState;
        if (
          !parsed ||
          !Array.isArray(parsed.employees) ||
          !Array.isArray(parsed.attendance) ||
          !parsed.settings
        ) {
          setBackupNotice({
            ok: false,
            text: 'Format file backup tidak valid. Pastikan memilih file JSON hasil backup aplikasi ini.',
          });
          return;
        }
        onImportBackup(parsed);
        setForm(parsed.settings);
        setBackupNotice({
          ok: true,
          text: `Data berhasil dipulihkan (${parsed.employees.length} karyawan, ${parsed.attendance.length} log absensi).`,
        });
        setTimeout(() => setBackupNotice(null), 5000);
      } catch {
        setBackupNotice({
          ok: false,
          text: 'Gagal membaca file JSON. Pastikan file tidak rusak.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleAddNewPeriod = () => {
    if (!onAddPeriod || !/^\d{4}-\d{2}$/.test(newPeriodInput)) return;
    onAddPeriod(newPeriodInput);
    setApplyNotice(`Periode ${formatPeriodLabel(newPeriodInput)} berhasil ditambahkan ke daftar periode.`);
    setTimeout(() => setApplyNotice(''), 4000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      {saved && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Pengaturan perusahaan berhasil disimpan.</span>
        </div>
      )}
      {applyNotice && (
        <div className="px-4 py-3 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{applyNotice}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Identitas Perusahaan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ditampilkan pada kop slip gaji PDF dan laporan gaji transfer bank.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Perusahaan</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
            <input
              type="text"
              value={form.companyAddress}
              onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon</label>
            <input
              type="text"
              value={form.companyPhone}
              onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tarif Lembur / Jam
            </label>
            <RupiahInput
              value={form.overtimeRatePerHour}
              onValueChange={(val) => setForm({ ...form, overtimeRatePerHour: val })}
              placeholder="22.000"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Penanggung Jawab HR
            </label>
            <input
              type="text"
              value={form.hrManagerName}
              onChange={(e) => setForm({ ...form, hrManagerName: e.target.value })}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Penanggung Jawab Finance
            </label>
            <input
              type="text"
              value={form.financeManagerName}
              onChange={(e) => setForm({ ...form, financeManagerName: e.target.value })}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Target Durasi Kerja Harian (Tanpa Shift)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Jam masuk fleksibel; sistem menilai pemenuhan durasi total dari scan masuk hingga pulang.
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sen–Kam, Sab–Min (jam)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={form.workHoursRegular}
                onChange={(e) =>
                  setForm({ ...form, workHoursRegular: Number(e.target.value) || 9 })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Khusus Hari Jumat (jam)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={form.workHoursFriday}
                onChange={(e) =>
                  setForm({ ...form, workHoursFriday: Number(e.target.value) || 9.5 })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Toleransi Kurang Jam (mnt)
              </label>
              <input
                type="number"
                min="0"
                value={form.shortHourToleranceMinutes}
                onChange={(e) =>
                  setForm({ ...form, shortHourToleranceMinutes: Number(e.target.value) || 0 })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 space-y-4">
          <div className="flex items-start gap-2.5">
            <Briefcase className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Standar Gaji Harian per Jabatan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur upah per hari &amp; tunjangan tetap untuk tiap jabatan (mis. Operator, Admin, Leader). Otomatis terisi saat tambah karyawan baru, atau tekan <strong>Terapkan</strong> untuk memperbarui karyawan yang sudah ada.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2 text-[11px] font-semibold text-slate-500">
              <div className="col-span-3">Jabatan</div>
              <div className="col-span-3">Upah / Hari</div>
              <div className="col-span-3">Tunjangan Tetap / Bln</div>
              <div className="col-span-3 text-right">Aksi</div>
            </div>

            {wageRates.map((rate) => {
              const matchedCount = employees.filter((e) =>
                e.position.toLowerCase().includes(rate.position.trim().toLowerCase()),
              ).length;
              return (
                <div
                  key={rate.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 bg-slate-50/70 border border-slate-200/80 rounded-lg"
                >
                  <div className="sm:col-span-3">
                    <label className="sm:hidden block text-[11px] text-slate-500 mb-1">
                      Jabatan
                    </label>
                    <input
                      type="text"
                      value={rate.position}
                      onChange={(e) => updateWageRate(rate.id, { position: e.target.value })}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg font-medium text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="sm:hidden block text-[11px] text-slate-500 mb-1">
                      Upah / Hari
                    </label>
                    <RupiahInput
                      value={rate.dailyWage}
                      onValueChange={(val) => updateWageRate(rate.id, { dailyWage: val })}
                      className="bg-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="sm:hidden block text-[11px] text-slate-500 mb-1">
                      Tunjangan Tetap / Bln
                    </label>
                    <RupiahInput
                      value={rate.fixedAllowance}
                      onValueChange={(val) => updateWageRate(rate.id, { fixedAllowance: val })}
                      className="bg-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                    {onApplyPositionWage && (
                      <button
                        type="button"
                        onClick={() => handleApplyToEmployees(rate)}
                        title={`Terapkan ke ${matchedCount} karyawan jabatan ${rate.position}`}
                        className="px-2.5 h-9 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Terapkan ({matchedCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeWageRate(rate.id)}
                      aria-label={`Hapus jabatan ${rate.position}`}
                      className="h-9 w-9 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Add new position rate row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end p-2.5 bg-white border border-dashed border-slate-300 rounded-lg">
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">Tambah Jabatan Baru</label>
                <input
                  type="text"
                  value={newPosName}
                  onChange={(e) => setNewPosName(e.target.value)}
                  placeholder="Mis. Supervisor"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">Upah / Hari</label>
                <RupiahInput
                  value={newPosDaily}
                  onValueChange={setNewPosDaily}
                  placeholder="145.000"
                  className="text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">Tunjangan Tetap</label>
                <RupiahInput
                  value={newPosAllow}
                  onValueChange={setNewPosAllow}
                  placeholder="250.000"
                  className="text-sm"
                />
              </div>
              <div className="sm:col-span-3 flex sm:justify-end">
                <button
                  type="button"
                  disabled={!newPosName.trim()}
                  onClick={addWageRate}
                  className="w-full sm:w-auto px-3.5 h-10 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100">
          <div className="flex items-start gap-2.5">
            <CalendarRange className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Periode Tutup Buku (Cut-off Penggajian)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur rentang tanggal absensi, uang makan, lembur, dan PPh 21 yang masuk ke setiap periode gaji.
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Tutup Buku Bulanan
              </label>
              <select
                value={form.payrollCutoffEndDay ?? 0}
                onChange={(e) =>
                  setForm({ ...form, payrollCutoffEndDay: Number(e.target.value) || 0 })
                }
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
              >
                <option value={0}>Akhir Bulan Kalender (tgl 1 s.d. akhir bulan)</option>
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Setiap Tanggal {day} ({day === 28 ? '29/1 s.d. 28' : `${day + 1} bln lalu s.d. ${day}`})
                  </option>
                ))}
              </select>
            </div>
            <div className="h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Contoh {formatPeriodLabel(currentPeriod)}</span>
              <span className="text-xs font-mono font-semibold text-teal-800 whitespace-nowrap">
                {formatPeriodRangeLabel(currentPeriod, form.payrollCutoffEndDay)}
              </span>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Jika memilih tanggal <strong className="font-mono text-slate-700">25</strong>, maka gaji Desember dihitung dari absensi <strong className="font-mono text-slate-700">26 Nov s.d. 25 Des</strong>. Semua laporan, slip gaji, dan pajak ikut menyesuaikan otomatis.
          </p>
        </div>

        <div className="pt-5 border-t border-slate-100">
          <div className="flex items-start gap-2.5">
            <Type className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Tampilan Font Aplikasi
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih jenis huruf korporat untuk seluruh layar, tabel payroll, laporan bank, dan slip gaji PDF.
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <select
              aria-label="Pilih font aplikasi"
              value={form.appFont ?? 'inter'}
              onChange={(e) => {
                const nextFont = e.target.value as NonNullable<CompanySettings['appFont']>;
                const updated = { ...form, appFont: nextFont };
                setForm(updated);
                onUpdateSettings(updated);
                document.documentElement.dataset.font = nextFont;
              }}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="inter">Inter — Korporat Modern (Rekomendasi)</option>
              <option value="ibm">IBM Plex Sans — Finansial &amp; Perbankan</option>
              <option value="jakarta">Plus Jakarta Sans — Bersih &amp; Ramah</option>
              <option value="dm">DM Sans — Minimalis Elegan</option>
              <option value="manrope">Manrope — Eksekutif Modern</option>
            </select>
            <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium">Contoh Nominal &amp; Nama</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                Rp 4.850.000
              </span>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center gap-2 mb-2.5">
              <Palette className="w-4 h-4 text-teal-700 shrink-0" />
              <p className="text-xs font-semibold text-slate-800">Tema Warna Aplikasi</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {(
                [
                  { id: 'teal', label: 'Toska Korporat', accent: '#0F5C56', dark: '#0F2326' },
                  { id: 'blue', label: 'Biru Eksekutif', accent: '#1E437D', dark: '#0E1C33' },
                  { id: 'emerald', label: 'Hijau Zamrud', accent: '#125E3F', dark: '#0B2018' },
                  { id: 'indigo', label: 'Indigo Modern', accent: '#373E83', dark: '#151833' },
                  { id: 'purple', label: 'Ungu Elegan', accent: '#5C3B80', dark: '#1D132B' },
                  { id: 'maroon', label: 'Marun Resmi', accent: '#722634', dark: '#250F15' },
                ] as const
              ).map((preset) => {
                const active = (form.appTheme ?? 'teal') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const updated = { ...form, appTheme: preset.id };
                      setForm(updated);
                      onUpdateSettings(updated);
                      document.documentElement.dataset.theme = preset.id;
                    }}
                    className={`px-3 py-2.5 rounded-lg border text-left transition-all flex items-center gap-2.5 ${
                      active
                        ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700/30'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                      <span
                        className="w-4 h-4 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: preset.dark }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </span>
                    <span className="text-[11px] font-medium text-slate-800 leading-tight truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Pajak PPh 21 &amp; NPWP Perusahaan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Dipakai pada rekap PPh 21 TER (PP 58/2023) dan ekspor CSV Coretax DJP.
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NPWP Pemotong (16 Digit)
              </label>
              <input
                type="text"
                maxLength={16}
                value={form.companyNpwp || ''}
                onChange={(e) =>
                  setForm({ ...form, companyNpwp: e.target.value.replace(/[^\d]/g, '') })
                }
                placeholder="0123456789012000"
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Skema Perhitungan PPh 21
              </label>
              <select
                value={form.pph21Scheme || 'POTONG_GAJI'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pph21Scheme: e.target.value as CompanySettings['pph21Scheme'],
                  })
                }
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
              >
                <option value="POTONG_GAJI">Ditanggung Karyawan (Potong Gaji Bersih)</option>
                <option value="DITANGGUNG">Ditanggung Perusahaan (Tidak potong gaji)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Potongan Iuran BPJS Karyawan Otomatis
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jika diaktifkan, iuran porsi karyawan (JHT, JP, Kesehatan) otomatis dipotong di slip gaji khusus karyawan yang terdaftar BPJS.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer shrink-0 select-none">
              <input
                type="checkbox"
                checked={Boolean(form.bpjsDeductionEnabled)}
                onChange={(e) =>
                  setForm({ ...form, bpjsDeductionEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-teal-700 rounded"
              />
              <span>{form.bpjsDeductionEnabled ? 'Aktif' : 'Nonaktif'}</span>
            </label>
          </div>

          {form.bpjsDeductionEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  JHT Karyawan (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={form.bpjsJhtRate ?? 2}
                  onChange={(e) =>
                    setForm({ ...form, bpjsJhtRate: Number(e.target.value) || 0 })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  JP Karyawan (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={form.bpjsJpRate ?? 1}
                  onChange={(e) =>
                    setForm({ ...form, bpjsJpRate: Number(e.target.value) || 0 })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  BPJS Kes Karyawan (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={form.bpjsKesRate ?? 1}
                  onChange={(e) =>
                    setForm({ ...form, bpjsKesRate: Number(e.target.value) || 0 })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Atas Upah BPJS Kes
                  </label>
                  <RupiahInput
                    value={form.bpjsSalaryCapKes ?? 12000000}
                    onValueChange={(val) => setForm({ ...form, bpjsSalaryCapKes: val })}
                    placeholder="12.000.000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Atas Upah BPJS JP
                  </label>
                  <RupiahInput
                    value={form.bpjsSalaryCapJp ?? 10547400}
                    onValueChange={(val) => setForm({ ...form, bpjsSalaryCapJp: val })}
                    placeholder="10.547.400"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pt-5 border-t border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">Keamanan Akun Admin</h3>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Username Admin
              </label>
              <input
                type="text"
                value={form.adminUsername}
                onChange={(e) => setForm({ ...form, adminUsername: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Admin
              </label>
              <div className="relative">
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                  autoComplete="new-password"
                  className="w-full h-10 pl-3 pr-10 border border-slate-300 rounded-lg tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((v) => !v)}
                  aria-label={showAdminPassword ? 'Sembunyikan password admin' : 'Tampilkan password admin'}
                  className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {availablePeriods.length > 0 && onToggleLockPeriod && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Status Tutup Buku / Kunci Periode
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Periode yang dikunci bersifat hanya baca. Anda juga dapat menambahkan periode bulan baru.
              </p>
            </div>
            {onAddPeriod && (
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="month"
                  value={newPeriodInput}
                  onChange={(e) => setNewPeriodInput(e.target.value)}
                  className="h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddNewPeriod}
                  className="h-9 px-3 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Bulan
                </button>
              </div>
            )}
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {availablePeriods.map((p) => {
              const isLocked = Boolean(lockedPeriods[p]);
              return (
                <div
                  key={p}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {formatPeriodLabel(p)}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          isLocked ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {isLocked ? '· Tutup Buku (Terkunci)' : '· Aktif (Terbuka)'}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      Rentang: {formatPeriodRangeLabel(p, settings.payrollCutoffEndDay)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleLockPeriod(p)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isLocked
                        ? 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        Buka Kunci
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Tutup Buku
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {fullState && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Backup &amp; Pulihkan Data (JSON)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Simpan cadangan seluruh data karyawan, absensi, izin, komplain, kasbon, dan pengaturan ke komputer/HP agar aman saat ganti perangkat.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Backup
              </button>
              {onImportBackup && (
                <label className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pulihkan File
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportBackupFile}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
          {backupNotice && (
            <div
              className={`px-3.5 py-2.5 text-xs rounded-lg border ${
                backupNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {backupNotice.text}
            </div>
          )}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Reset Data Simulasi</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Kembalikan seluruh data karyawan, absensi, uang makan, dan kasbon ke contoh awal.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setConfirmReset(false);
              }}
              className="px-3.5 py-2 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ya, Reset Data
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ke Awal
          </button>
        )}
      </div>
    </div>
  );
};
