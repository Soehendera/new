import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  AlertCircle,
  Power,
} from 'lucide-react';
import { auth, authFetch, signInWithGoogle } from '../../lib/firebase';
import type { AttendanceRecord, Employee } from '../../types/hris';

interface CloudDevice {
  id: number;
  serialNumber: string;
  name: string;
  location: string;
  active: boolean;
  hasToken: boolean;
  lastSeenAt: string | null;
  lastIp: string | null;
  lastPushCount: number;
}

interface CloudPunchLog {
  id: number;
  serialNumber: string;
  pin: string;
  employeeKey: string | null;
  employeeName: string | null;
  punchTime: string;
  punchDate: string;
  verifyMode: string;
  statusCode: string;
  syncedToAttendance: boolean;
}

interface StatusPayload {
  devices: CloudDevice[];
  logs: CloudPunchLog[];
  syncedRecords?: AttendanceRecord[];
}

interface CloudFingerprintPanelProps {
  employees: Employee[];
  onSyncRecords: (records: AttendanceRecord[]) => void;
  onNotify?: (message: string) => void;
}

function getDefaultPunchTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
}

function formatRelativeSeen(iso: string | null): { label: string; isOnline: boolean } {
  if (!iso) return { label: 'Belum pernah terhubung', isOnline: false };
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs)) return { label: 'Waktu tidak valid', isOnline: false };
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 5) {
    return {
      label: diffMin < 1 ? 'Online baru saja' : `Online (${diffMin} mnt lalu)`,
      isOnline: true,
    };
  }
  if (diffMin < 60) {
    return { label: `Terakhir aktif ${diffMin} menit lalu`, isOnline: false };
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return { label: `Terakhir aktif ${diffHour} jam lalu`, isOnline: false };
  }
  const dateStr = new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return { label: `Terakhir ${dateStr}`, isOnline: false };
}

function verifyModeLabel(code: string): string {
  switch (code) {
    case '1':
      return 'Sidik Jari';
    case '3':
      return 'PIN';
    case '4':
      return 'Kartu';
    case '15':
      return 'Wajah';
    default:
      return 'Biometrik';
  }
}

export const CloudFingerprintPanel: React.FC<CloudFingerprintPanelProps> = ({
  employees,
  onSyncRecords,
  onNotify,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [devices, setDevices] = useState<CloudDevice[]>([]);
  const [logs, setLogs] = useState<CloudPunchLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<'host' | 'url' | null>(null);

  // Register device form
  const [snInput, setSnInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [savingDevice, setSavingDevice] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyDeviceId, setBusyDeviceId] = useState<number | null>(null);

  // Resync & Simulator
  const [resyncing, setResyncing] = useState(false);
  const [simSn, setSimSn] = useState('');
  const [simPin, setSimPin] = useState('');
  const [simTime, setSimTime] = useState(getDefaultPunchTime);
  const [simulating, setSimulating] = useState(false);

  const activeEmployeesWithPin = useMemo(
    () => employees.filter((e) => e.fingerprintPin && e.fingerprintPin.trim().length > 0),
    [employees],
  );

  const serverHost = typeof window !== 'undefined' ? window.location.host : '';
  const serverProtocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const serverPort = serverProtocol === 'https:' ? '443' : '80';
  const pushUrl = `${serverProtocol}//${serverHost}/iclock/cdata`;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!simPin && activeEmployeesWithPin.length > 0) {
      setSimPin(activeEmployeesWithPin[0].fingerprintPin);
    }
  }, [activeEmployeesWithPin, simPin]);

  useEffect(() => {
    if (!simSn && devices.length > 0) {
      const firstActive = devices.find((d) => d.active) ?? devices[0];
      setSimSn(firstActive.serialNumber);
    }
  }, [devices, simSn]);

  const loadStatus = useCallback(
    async (pushToStore = true) => {
      if (!auth.currentUser) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await authFetch('/api/fingerprint/status');
        const data = (await res.json()) as StatusPayload & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat status mesin cloud.');
        }
        setDevices(data.devices ?? []);
        setLogs(data.logs ?? []);
        if (pushToStore && data.syncedRecords && data.syncedRecords.length > 0) {
          onSyncRecords(data.syncedRecords);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi server Cloud X105.');
      } finally {
        setLoading(false);
      }
    },
    [onSyncRecords],
  );

  useEffect(() => {
    if (firebaseUser) {
      void loadStatus(true);
    }
  }, [firebaseUser, loadStatus]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setErrorMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau jendela pop-up diblokir browser.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleCopy = async (key: 'host' | 'url', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setErrorMsg('Tidak dapat menyalin otomatis. Silakan salin manual.');
    }
  };

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDevice(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/fingerprint/devices', {
        method: 'POST',
        body: JSON.stringify({
          serialNumber: snInput,
          name: nameInput,
          location: locationInput,
          token: tokenInput || undefined,
        }),
      });
      const data = (await res.json()) as { device?: CloudDevice; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mendaftarkan mesin.');
      }
      setSnInput('');
      setNameInput('');
      setLocationInput('');
      setTokenInput('');
      await loadStatus(false);
      if (data.device) {
        setSimSn(data.device.serialNumber);
        onNotify?.(`Mesin ${data.device.name} (${data.device.serialNumber}) siap menerima push ADMS.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan mesin.');
    } finally {
      setSavingDevice(false);
    }
  };

  const handleToggleActive = async (device: CloudDevice) => {
    setBusyDeviceId(device.id);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/fingerprint/devices/${device.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !device.active }),
      });
      const data = (await res.json()) as { ok?: boolean; active?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah status mesin.');
      }
      setDevices((prev) =>
        prev.map((d) => (d.id === device.id ? { ...d, active: !d.active } : d)),
      );
      onNotify?.(
        `Mesin ${device.serialNumber} ${!device.active ? 'diaktifkan' : 'dinonaktifkan'}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status mesin.');
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleDeleteDevice = async (device: CloudDevice) => {
    setBusyDeviceId(device.id);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/fingerprint/devices/${device.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus mesin.');
      }
      setConfirmDeleteId(null);
      setDevices((prev) => prev.filter((d) => d.id !== device.id));
      setLogs((prev) => prev.filter((l) => l.serialNumber !== device.serialNumber));
      onNotify?.(`Mesin ${device.serialNumber} berhasil dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus mesin.');
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleResync = async () => {
    setResyncing(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/fingerprint/resync', { method: 'POST' });
      const data = (await res.json()) as StatusPayload & {
        matched?: number;
        syncedDays?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyinkronkan ulang log.');
      }
      setDevices(data.devices ?? []);
      setLogs(data.logs ?? []);
      if (data.syncedRecords && data.syncedRecords.length > 0) {
        onSyncRecords(data.syncedRecords);
      }
      onNotify?.(
        `Sinkron ulang selesai: ${data.matched ?? 0} scan cocok (${data.syncedDays ?? 0} hari absensi diperbarui).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan ulang log.');
    } finally {
      setResyncing(false);
    }
  };

  const handleSimulatePunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimulating(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/fingerprint/test-punch', {
        method: 'POST',
        body: JSON.stringify({
          serialNumber: simSn,
          pin: simPin,
          punchTime: simTime,
        }),
      });
      const data = (await res.json()) as StatusPayload & {
        result?: { received: number; inserted: number; matched: number; syncedDays: number };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim simulasi scan.');
      }
      setDevices(data.devices ?? []);
      setLogs(data.logs ?? []);
      if (data.syncedRecords && data.syncedRecords.length > 0) {
        onSyncRecords(data.syncedRecords);
      }
      const matched = data.result?.matched ?? 0;
      onNotify?.(
        matched > 0
          ? `Tes scan PIN ${simPin} berhasil masuk & langsung tersinkron ke absensi.`
          : `Tes scan PIN ${simPin} diterima, namun PIN belum cocok dengan karyawan mana pun.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim simulasi scan.');
    } finally {
      setSimulating(false);
    }
  };

  const unmatchedLogCount = useMemo(
    () => logs.filter((l) => !l.employeeKey).length,
    [logs],
  );

  if (!authReady) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Memeriksa sesi akun cloud...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="p-8 sm:p-10 text-center max-w-lg mx-auto space-y-4">
        <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 mx-auto flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-slate-900">
            Hubungkan Akun Google Admin
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Untuk mendaftarkan Serial Number mesin Solution X105 dan menerima log absensi otomatis
            secara aman, masuk terlebih dahulu menggunakan akun Google Admin Anda.
          </p>
        </div>
        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        <div className="pt-1">
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 rounded-lg transition-colors inline-flex items-center gap-2"
          >
            <Cloud className="w-4 h-4" />
            {signingIn ? 'Membuka Google...' : 'Masuk dengan Google'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 bg-slate-50/40">
      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-xs font-medium text-rose-700 hover:text-rose-900 shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Connection Setup Guide */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Cloud className="w-4 h-4 text-teal-700" />
              Panduan Koneksi Cloud Mesin Solution X105 (ADMS)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Atur mesin fingerprint agar mengirim data scan secara otomatis ke server ini tanpa kabel
              flashdisk.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('host', serverHost)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5"
            >
              {copiedKey === 'host' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'host' ? 'Host Disalin' : 'Salin Host'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('url', pushUrl)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5"
            >
              {copiedKey === 'url' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'url' ? 'URL Disalin' : 'Salin URL'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Server Address / Domain</p>
            <p className="mt-1 font-mono text-slate-900 break-all">{serverHost}</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Port Server</p>
            <p className="mt-1 font-mono text-slate-900 tabular-nums">
              {serverPort} ({serverProtocol === 'https:' ? 'HTTPS' : 'HTTP'})
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Endpoint Push ADMS</p>
            <p className="mt-1 font-mono text-slate-900">/iclock/cdata</p>
          </div>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 pt-1">
          <li className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-semibold text-[11px] flex items-center justify-center shrink-0">
              1
            </span>
            <span>
              Daftarkan <strong>Serial Number (SN)</strong> mesin di formulir bawah sebelum
              menyambungkan mesin.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-semibold text-[11px] flex items-center justify-center shrink-0">
              2
            </span>
            <span>
              Pada mesin X105 buka{' '}
              <strong>Menu → Comm → Cloud Server Setting / ADMS</strong>, aktifkan Domain Name dan
              isi Host + Port di atas.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-semibold text-[11px] flex items-center justify-center shrink-0">
              3
            </span>
            <span>
              Pastikan <strong>PIN</strong> karyawan di mesin sama dengan kolom{' '}
              <strong>PIN X105</strong> di Data Karyawan agar scan otomatis masuk absensi.
            </span>
          </li>
        </ol>
      </div>

      {/* Main grid: Forms + Devices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 space-y-5">
          {/* Register Device */}
          <form
            onSubmit={handleRegisterDevice}
            className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-3.5"
          >
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Tambah / Perbarui Mesin X105
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya mesin dengan Serial Number terdaftar dan aktif yang diizinkan mengirim log.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Serial Number (SN)
                </label>
                <input
                  type="text"
                  required
                  value={snInput}
                  onChange={(e) => setSnInput(e.target.value.toUpperCase())}
                  placeholder="Contoh: CQX918273645"
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Nama Mesin
                </label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: X105 Pintu Utama"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Lokasi Penempatan (opsional)
              </label>
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Contoh: Gudang Bekasi / Lobby Kantor"
                className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Token Keamanan Perangkat (opsional)
              </label>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Kosongkan jika mesin X105 tidak mendukung header token"
                  className="w-full h-9 pl-3 pr-9 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Disimpan terenkripsi. Jika memperbarui mesin lama, biarkan kosong untuk menjaga token
                sebelumnya.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingDevice}
              className="w-full h-9 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingDevice ? 'Menyimpan...' : 'Simpan Mesin Cloud'}
            </button>
          </form>

          {/* Test Punch Simulator */}
          <form
            onSubmit={handleSimulatePunch}
            className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-3"
          >
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Tes Simulasi Scan Masuk
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Uji alur otomatis dari penerima cloud langsung ke tabel absensi tanpa menunggu
                mesin fisik.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Pilih Mesin
                </label>
                <select
                  required
                  value={simSn}
                  onChange={(e) => setSimSn(e.target.value)}
                  disabled={devices.length === 0}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 disabled:bg-slate-100"
                >
                  {devices.length === 0 && <option value="">Belum ada mesin</option>}
                  {devices.map((d) => (
                    <option key={d.id} value={d.serialNumber}>
                      {d.name} ({d.serialNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  PIN Karyawan
                </label>
                <select
                  required
                  value={simPin}
                  onChange={(e) => setSimPin(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                >
                  {activeEmployeesWithPin.map((e) => (
                    <option key={e.id} value={e.fingerprintPin}>
                      PIN {e.fingerprintPin} — {e.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Waktu Scan (YYYY-MM-DD HH:mm:ss)
              </label>
              <input
                type="text"
                required
                value={simTime}
                onChange={(e) => setSimTime(e.target.value)}
                placeholder="2026-12-30 08:00:00"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              disabled={simulating || devices.length === 0 || !simPin}
              className="w-full h-9 px-4 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {simulating ? 'Mengirim Tes...' : 'Kirim Tes Scan'}
            </button>
          </form>
        </div>

        {/* Registered Devices */}
        <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Mesin Terdaftar ({devices.length})
              </h4>
              <p className="text-xs text-slate-500">
                Pantau status koneksi dan jumlah scan terakhir per unit.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadStatus(true)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
          </div>

          {devices.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Fingerprint className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">Belum ada mesin terdaftar</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Tambahkan Serial Number (SN) mesin Solution X105 di sebelah kiri untuk mulai
                menerima data absensi cloud.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {devices.map((d) => {
                const seen = formatRelativeSeen(d.lastSeenAt);
                const busy = busyDeviceId === d.id;
                return (
                  <div
                    key={d.id}
                    className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{d.name}</span>
                        <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          {d.serialNumber}
                        </span>
                        {d.hasToken && (
                          <span className="text-[11px] font-medium text-teal-700 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Token
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            !d.active
                              ? 'text-slate-400'
                              : seen.isOnline
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              !d.active
                                ? 'bg-slate-300'
                                : seen.isOnline
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-400'
                            }`}
                          />
                          {!d.active ? 'Nonaktif' : seen.label}
                        </span>
                        {d.location && <span>{d.location}</span>}
                        {d.lastIp && <span className="font-mono text-[11px]">IP {d.lastIp}</span>}
                        {d.lastPushCount > 0 && (
                          <span className="tabular-nums">
                            Push terakhir: {d.lastPushCount} log
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleActive(d)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1 transition-colors ${
                          d.active
                            ? 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {d.active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>

                      {confirmDeleteId === d.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteDevice(d)}
                            className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(d.id)}
                          aria-label={`Hapus mesin ${d.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Live Punch Logs */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Log Scan Terbaru ({logs.length})
            </h4>
            <p className="text-xs text-slate-500">
              {unmatchedLogCount > 0
                ? `${unmatchedLogCount} scan belum cocok dengan PIN karyawan. Perbarui PIN lalu klik Sinkronkan Ulang.`
                : 'Setiap scan otomatis menghitung jam masuk, jam pulang, dan lembur harian.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resyncing || logs.length === 0}
              onClick={() => void handleResync()}
              className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resyncing ? 'animate-spin' : ''}`} />
              {resyncing ? 'Menyinkronkan...' : 'Sinkronkan Ulang PIN'}
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
            Belum ada log scan yang masuk dari cloud. Setelah mesin terhubung atau Anda menjalankan
            Tes Simulasi Scan, riwayat akan muncul di sini.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 tracking-wide">
                    <th className="py-2.5 px-4">Waktu Scan</th>
                    <th className="py-2.5 px-3">PIN</th>
                    <th className="py-2.5 px-3">Karyawan</th>
                    <th className="py-2.5 px-3">Mesin (SN)</th>
                    <th className="py-2.5 px-3">Metode</th>
                    <th className="py-2.5 px-4 text-right">Status Sinkronisasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {log.punchTime}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {log.pin}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {log.employeeName ? (
                          <span className="font-medium text-slate-900">{log.employeeName}</span>
                        ) : (
                          <span className="text-amber-700 font-medium">PIN Belum Cocok</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {log.serialNumber}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {verifyModeLabel(log.verifyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {log.syncedToAttendance ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Masuk Absensi
                          </span>
                        ) : (
                          <span className="font-medium text-amber-700">Menunggu Cocok PIN</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {logs.map((log) => (
                <div key={log.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {log.employeeName || 'PIN Belum Cocok'}
                    </span>
                    <span
                      className={`font-medium ${
                        log.syncedToAttendance ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {log.syncedToAttendance ? 'Tersinkron' : 'Belum Cocok'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-500 font-mono text-[11px]">
                    <span>{log.punchTime}</span>
                    <span>PIN {log.pin}</span>
                    <span>{log.serialNumber}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
