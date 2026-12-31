import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { Employee } from '../types/hris';
import { BrandMark } from './shared/BrandMark';
import { PWAInstallButton } from './shared/PWAInstallButton';

interface LoginViewProps {
  companyName: string;
  employees: Employee[];
  onLogin: (username: string, password: string) => { ok: boolean; error?: string };
  onGoogleLogin?: () => Promise<{ ok: boolean; error?: string }>;
  onQuickAdmin: () => void;
  onQuickEmployee: (employeeId: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  companyName,
  employees,
  onLogin,
  onGoogleLogin,
  onQuickAdmin,
  onQuickEmployee,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onLogin(username, password);
    if (!res.ok) {
      setError(res.error || 'Gagal masuk. Periksa kembali kredensial Anda.');
    } else {
      setError('');
    }
  };

  const handleGoogleClick = async () => {
    if (!onGoogleLogin || googleLoading) return;
    setGoogleLoading(true);
    setError('');
    const res = await onGoogleLogin();
    setGoogleLoading(false);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const sampleEmployees = employees.slice(0, 3);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] grid grid-cols-1 lg:grid-cols-12 items-stretch transition-colors duration-200">
      {/* Left column: Refined corporate showcase */}
      <div className="lg:col-span-6 bg-[var(--brand-dark)] text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle architectural hairline grid */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <BrandMark variant="dark" size="md" />
            <div>
              <p className="text-base font-semibold tracking-tight leading-tight">
                HRIS &amp; Payroll Pro
              </p>
              <p className="text-xs text-slate-400">{companyName}</p>
            </div>
          </div>

          <div className="mt-16 max-w-lg">
            <p className="text-xs font-medium text-teal-400 tracking-wide">
              Sistem Administrasi Kepegawaian &amp; Penggajian
            </p>
            <h1 className="mt-3 text-3xl lg:text-[40px] font-semibold leading-[1.15] tracking-tight text-balance">
              Kontrol absensi, NIK karyawan, dan penggajian dalam satu tempat.
            </h1>
            <p className="mt-5 text-[15px] text-slate-300 leading-relaxed">
              Setiap karyawan dapat masuk menggunakan NIK Karyawan atau username pribadi untuk memeriksa kehadiran fingerprint, jadwal OFF bergilir, rincian uang makan, serta mengunduh slip gaji PDF resmi.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-12 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-white">NIK &amp; KTP</p>
            <p className="mt-1 text-xs text-slate-400">Identitas lengkap &amp; status PTKP</p>
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-white">X105</p>
            <p className="mt-1 text-xs text-slate-400">Validasi PIN log .DAT &amp; .CSV</p>
          </div>
          <div>
            <p className="text-xl font-semibold font-mono tabular-nums text-white">Bank &amp; PDF</p>
            <p className="mt-1 text-xs text-slate-400">Excel transfer bank &amp; slip terbilang</p>
          </div>
        </div>
      </div>

      {/* Right column: Clean authentication card */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-2xl p-8">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Masuk ke Sistem
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Gunakan NIK Karyawan, username, atau akun Admin HR &amp; Finance.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                NIK Karyawan / Username
              </label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                placeholder="Contoh: 202303001 atau admin"
                autoComplete="username"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-700 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  className="w-full h-11 pl-3.5 pr-11 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-700 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Masuk ke Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {onGoogleLogin && (
              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={googleLoading}
                className="w-full h-11 px-4 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{googleLoading ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
              </button>
            )}
          </form>

          <div className="mt-7 pt-6 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Akses cepat akun terdaftar</span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onQuickAdmin}
                className="w-full px-3.5 py-2.5 text-left bg-slate-50/70 border border-slate-200 hover:border-teal-600 rounded-lg transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    Admin HR &amp; Finance
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Kelola absensi, uang makan &amp; penggajian
                  </p>
                </div>
                <span className="text-xs font-medium text-teal-700 whitespace-nowrap shrink-0">
                  Masuk
                </span>
              </button>

              {sampleEmployees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onQuickEmployee(emp.id)}
                  className="w-full px-3.5 py-2.5 text-left bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {emp.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums truncate">
                      NIK {emp.nikKaryawan} · {emp.department}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
                    Portal
                  </span>
                </button>
              ))}
            </div>

            <PWAInstallButton variant="login" className="mt-4" />
          </div>
        </div>
      </div>
    </div>
  );
};
