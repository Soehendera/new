import React, { useMemo, useState } from 'react';
import { Plus, KeyRound, Edit2, X, Search, CheckCircle2, LogIn } from 'lucide-react';
import { BankName, Employee, PositionWageRate } from '../../types/hris';
import { DAY_NAMES_ID, formatRupiah, getAvatarTone, getInitials } from '../../utils/format';
import { RupiahInput } from '../shared/RupiahInput';

interface EmployeesViewProps {
  employees: Employee[];
  positionWageRates?: PositionWageRate[];
  onAddEmployee: (emp: Employee) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onResetPassword: (employeeId: string, newPassword: string) => void;
  onPreviewPortal: (employeeId: string) => void;
}

const EMPTY_FORM: Omit<Employee, 'id'> = {
  nikKaryawan: '',
  nikKtp: '',
  ptkpStatus: 'TK/0',
  fingerprintPin: '',
  name: '',
  position: '',
  department: 'Produksi',
  offDay: 0,
  dailyWage: 145000,
  fixedAllowance: 250000,
  bankName: BankName.BCA,
  bankAccount: '',
  username: '',
  password: '',
  phone: '',
  joinDate: '2026-12-28',
  active: true,
  wlkpReported: false,
  bpjsReported: false,
  bpjsTkNumber: '',
  bpjsKesNumber: '',
};

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  employees,
  positionWageRates = [],
  onAddEmployee,
  onUpdateEmployee,
  onResetPassword,
  onPreviewPortal,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [editing, setEditing] = useState<Employee | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Omit<Employee, 'id'>>(EMPTY_FORM);
  const [resetTarget, setResetTarget] = useState<Employee | null>(null);
  const [newPass, setNewPass] = useState('');
  const [notice, setNotice] = useState('');

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department))).sort(),
    [employees],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'ALL' && e.department !== deptFilter) return false;
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.nikKaryawan.toLowerCase().includes(q) &&
        !e.nikKtp.toLowerCase().includes(q) &&
        !e.id.toLowerCase().includes(q) &&
        !e.username.toLowerCase().includes(q) &&
        !e.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [employees, search, deptFilter]);

  const openNew = () => {
    const nextNum = employees.length + 1;
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      nikKaryawan: `202612${String(nextNum).padStart(3, '0')}`,
      fingerprintPin: String(100 + nextNum),
      password: '123456',
    });
    setShowForm(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    const { id: _id, ...rest } = emp;
    void _id;
    setForm(rest);
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.username.trim() || !form.nikKaryawan.trim()) return;

    if (editing) {
      onUpdateEmployee({ ...form, id: editing.id });
      setNotice(`Data karyawan ${form.name} (NIK ${form.nikKaryawan}) berhasil diperbarui.`);
    } else {
      const nextNum = employees.length + 1;
      const newId = `AJP-${String(nextNum).padStart(3, '0')}`;
      onAddEmployee({
        ...form,
        id: newId,
        password: form.password || '123456',
        wlkpReported: form.wlkpReported ?? false,
        bpjsReported: form.bpjsReported ?? false,
      });
      setNotice(
        `Akun ${form.name} (NIK ${form.nikKaryawan}) dibuat & otomatis masuk daftar Wajib Lapor (PPh 21, WLKP, BPJS).`,
      );
    }
    setShowForm(false);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleResetPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || newPass.trim().length < 4) return;
    onResetPassword(resetTarget.id, newPass.trim());
    setNotice(`Password akun ${resetTarget.name} berhasil direset.`);
    setResetTarget(null);
    setNewPass('');
    setTimeout(() => setNotice(''), 4000);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIK Karyawan, NIK KTP..."
              className="h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg w-72 focus:outline-none focus:border-teal-700"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
          >
            <option value="ALL">Semua Departemen</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Karyawan &amp; NIK
        </button>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <p className="text-xs font-medium text-slate-600">
            Menampilkan <strong className="font-mono text-slate-900">{filtered.length}</strong> dari{' '}
            <strong className="font-mono text-slate-900">{employees.length}</strong> data karyawan terdaftar
          </p>
        </div>

        {/* Mobile cards */}
        <div className="divide-y divide-slate-100 sm:hidden">
          {filtered.map((emp) => (
            <div key={emp.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border text-xs font-semibold flex items-center justify-center shrink-0 ${getAvatarTone(emp.id)}`}
                  >
                    {getInitials(emp.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-slate-900 truncate">{emp.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {emp.position} · {emp.department}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-medium text-slate-700 shrink-0">
                  {emp.ptkpStatus}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <div>
                  <span className="text-slate-400 font-sans block">NIK Karyawan</span>
                  <span className="font-semibold text-slate-800">{emp.nikKaryawan}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-sans block">PIN X105 / OFF</span>
                  <span className="font-semibold text-slate-800">
                    {emp.fingerprintPin} · {DAY_NAMES_ID[emp.offDay]}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-sans block">Rekening</span>
                  <span className="text-slate-800">
                    {emp.bankName} {emp.bankAccount}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 font-sans block">Upah Harian</span>
                  <span className="font-semibold text-slate-900">{formatRupiah(emp.dailyWage)}</span>
                </div>
              </div>
              <div className="flex items-center justify-end gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => onPreviewPortal(emp.id)}
                  className="font-medium text-teal-700 inline-flex items-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" /> Portal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(emp);
                    setNewPass('');
                  }}
                  className="text-slate-600 inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(emp)}
                  className="text-slate-600 inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              Tidak ada data karyawan sesuai pencarian.
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                <th className="py-3 px-5">Karyawan</th>
                <th className="py-3 px-3">NIK Karyawan</th>
                <th className="py-3 px-3">NIK KTP (16 Digit)</th>
                <th className="py-3 px-3">PTKP</th>
                <th className="py-3 px-3">OFF Bergilir</th>
                <th className="py-3 px-3 text-right">Upah Harian</th>
                <th className="py-3 px-3">Rekening Bank</th>
                <th className="py-3 px-3">PIN X105</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-5 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg border text-[11px] font-semibold flex items-center justify-center shrink-0 ${getAvatarTone(emp.id)}`}
                      >
                        {getInitials(emp.name)}
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{emp.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {emp.position} · {emp.department}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <p className="font-mono font-medium text-slate-900">{emp.nikKaryawan}</p>
                    <p className="text-[11px] font-mono text-slate-400">User: {emp.username}</p>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    {emp.nikKtp}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {emp.ptkpStatus}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <p className="text-xs font-medium text-slate-800">{DAY_NAMES_ID[emp.offDay]}</p>
                    <p className="text-[11px] text-slate-500">9 jam · Jum 9,5 jam</p>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {formatRupiah(emp.dailyWage)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <p className="text-xs font-medium text-slate-800">{emp.bankName}</p>
                    <p className="text-[11px] font-mono text-slate-500">{emp.bankAccount}</p>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    {emp.fingerprintPin}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPreviewPortal(emp.id)}
                        title="Lihat Portal Karyawan ini"
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        Portal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(emp);
                          setNewPass('');
                        }}
                        title="Reset password"
                        className="text-xs text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        title="Edit data"
                        className="text-xs text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              Tidak ada data karyawan sesuai pencarian.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 overflow-hidden my-6"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {editing ? `Edit Karyawan — ${editing.name}` : 'Tambah Karyawan & Akun Baru'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lengkapi NIK Karyawan, NIK KTP 16 digit, rekening bank, dan kredensial login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm max-h-[75vh] overflow-y-auto">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIK Karyawan (Perusahaan)
                </label>
                <input
                  type="text"
                  required
                  value={form.nikKaryawan}
                  onChange={(e) => setForm({ ...form, nikKaryawan: e.target.value })}
                  placeholder="Contoh: 202612011"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIK KTP (16 Digit)
                </label>
                <input
                  type="text"
                  required
                  maxLength={16}
                  value={form.nikKtp}
                  onChange={(e) =>
                    setForm({ ...form, nikKtp: e.target.value.replace(/[^\d]/g, '') })
                  }
                  placeholder="321602XXXXXXXXXX"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status PTKP
                </label>
                <select
                  value={form.ptkpStatus}
                  onChange={(e) => setForm({ ...form, ptkpStatus: e.target.value })}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg font-mono"
                >
                  <option value="TK/0">TK/0</option>
                  <option value="TK/1">TK/1</option>
                  <option value="K/0">K/0</option>
                  <option value="K/1">K/1</option>
                  <option value="K/2">K/2</option>
                  <option value="K/3">K/3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PIN Fingerprint X105
                </label>
                <input
                  type="text"
                  required
                  value={form.fingerprintPin}
                  onChange={(e) => setForm({ ...form, fingerprintPin: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              {positionWageRates.length > 0 && (
                <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                  <p className="text-[11px] font-medium text-slate-600">
                    Pilih Standar Gaji Jabatan (otomatis mengisi upah harian &amp; tunjangan):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {positionWageRates.map((rate) => (
                      <button
                        key={rate.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            position: prev.position.trim() ? prev.position : rate.position,
                            dailyWage: rate.dailyWage,
                            fixedAllowance: rate.fixedAllowance,
                          }))
                        }
                        className="px-2.5 py-1.5 text-[11px] font-medium bg-white hover:bg-teal-50 hover:border-teal-600 hover:text-teal-800 border border-slate-300 rounded-md transition-colors"
                      >
                        {rate.position}{' '}
                        <span className="font-mono text-slate-500">
                          {formatRupiah(rate.dailyWage)}/hr
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                <input
                  type="text"
                  required
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  placeholder="Mis. Operator Senior, Admin, Leader"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Departemen</label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Produksi">Produksi</option>
                  <option value="Gudang & Logistik">Gudang &amp; Logistik</option>
                  <option value="Quality Control">Quality Control</option>
                  <option value="Administrasi">Administrasi</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jadwal OFF Bergilir (Target kerja: 9 jam Sen–Min, 9,5 jam Jumat)
                </label>
                <select
                  value={form.offDay}
                  onChange={(e) => setForm({ ...form, offDay: Number(e.target.value) })}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  {DAY_NAMES_ID.map((day, i) => (
                    <option key={day} value={i}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Upah Harian
                </label>
                <RupiahInput
                  required
                  value={form.dailyWage}
                  onValueChange={(val) => setForm({ ...form, dailyWage: val })}
                  placeholder="145.000"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tunjangan Tetap (per bulan)
                </label>
                <RupiahInput
                  value={form.fixedAllowance}
                  onValueChange={(val) => setForm({ ...form, fixedAllowance: val })}
                  placeholder="250.000"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bank</label>
                <select
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value as BankName })}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg"
                >
                  <option value={BankName.BCA}>BCA</option>
                  <option value={BankName.MANDIRI}>Mandiri</option>
                  <option value={BankName.BRI}>BRI</option>
                  <option value={BankName.BNI}>BNI</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Rekening
                </label>
                <input
                  type="text"
                  required
                  value={form.bankAccount}
                  onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username Login
                </label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password Akun
                </label>
                <input
                  type="text"
                  required={!editing}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. BPJS Ketenagakerjaan (Opsional)
                </label>
                <input
                  type="text"
                  value={form.bpjsTkNumber || ''}
                  onChange={(e) => setForm({ ...form, bpjsTkNumber: e.target.value })}
                  placeholder="Nomor KPJ"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. BPJS Kesehatan (Opsional)
                </label>
                <input
                  type="text"
                  value={form.bpjsKesNumber || ''}
                  onChange={(e) => setForm({ ...form, bpjsKesNumber: e.target.value })}
                  placeholder="Nomor kartu JKN"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2 bg-teal-50/70 border border-teal-200/80 rounded-lg px-3.5 py-2.5 text-xs text-teal-900">
                Setiap karyawan baru otomatis terdaftar di daftar <strong>PPh 21 &amp; Wajib Lapor</strong> untuk verifikasi NIK/NPWP 16 digit, WLKP Kemnaker, BPJS, dan bukti potong bulanan.
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                {editing ? 'Simpan Perubahan' : 'Simpan Karyawan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPass}
            className="w-full max-w-sm bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Reset Password</h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <p className="text-slate-600">
                Password baru untuk <strong>{resetTarget.name}</strong> (NIK{' '}
                <span className="font-mono">{resetTarget.nikKaryawan}</span>).
              </p>
              <input
                type="text"
                required
                minLength={4}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
