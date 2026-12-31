import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  FileWarning,
  MessageSquareWarning,
  Wallet,
  X,
} from 'lucide-react';
import { formatDateId } from '../../utils/format';

export type NotificationKind = 'complaint' | 'leave' | 'overtime' | 'kasbon';

export interface AppNotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  subtitle: string;
  dateLabel?: string;
  tone: 'amber' | 'emerald' | 'rose' | 'teal';
  statusLabel: string;
  note?: string;
  /** Used to jump to the right tab when clicked */
  targetTab: string;
  targetSubTab?: string;
}

interface NotificationBellProps {
  storageKey: string;
  items: AppNotificationItem[];
  onSelectNotification: (item: AppNotificationItem) => void;
  browserNotifEnabled: boolean;
  onToggleBrowserNotif: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  storageKey,
  items,
  onSelectNotification,
  browserNotifEnabled,
  onToggleBrowserNotif,
}) => {
  const [open, setOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setSeenIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSeenIds([]);
    }
  }, [storageKey]);

  const persistSeen = (next: string[]) => {
    setSeenIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next.slice(-200)));
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);
  const unreadCount = useMemo(
    () => items.filter((item) => !seenSet.has(item.id)).length,
    [items, seenSet],
  );

  const handleMarkAllRead = () => {
    const merged = Array.from(new Set([...seenIds, ...items.map((i) => i.id)]));
    persistSeen(merged);
  };

  const handleItemClick = (item: AppNotificationItem) => {
    if (!seenSet.has(item.id)) {
      persistSeen([...seenIds, item.id]);
    }
    setOpen(false);
    onSelectNotification(item);
  };

  const notifSupported = typeof window !== 'undefined' && 'Notification' in window;
  const notifPermission = notifSupported ? window.Notification.permission : 'denied';

  const getIcon = (kind: NotificationKind, tone: AppNotificationItem['tone']) => {
    const toneClass =
      tone === 'emerald'
        ? 'bg-emerald-50 text-emerald-700'
        : tone === 'rose'
        ? 'bg-rose-50 text-rose-700'
        : tone === 'amber'
        ? 'bg-amber-50 text-amber-700'
        : 'bg-teal-50 text-teal-700';

    const Icon =
      kind === 'complaint'
        ? MessageSquareWarning
        : kind === 'leave'
        ? FileWarning
        : kind === 'overtime'
        ? Clock
        : Wallet;

    return (
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneClass}`}>
        <Icon className="w-4 h-4" />
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifikasi${unreadCount > 0 ? ` (${unreadCount} belum dibaca)` : ''}`}
        title="Notifikasi komplain, izin, lembur & kasbon"
        className={`relative h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
          open
            ? 'bg-teal-700 text-white border-teal-700'
            : unreadCount > 0
            ? 'bg-amber-50/70 text-amber-800 border-amber-300 hover:bg-amber-100/80'
            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold leading-none flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-11 sm:w-[380px] bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-900">Notifikasi</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-rose-100 text-rose-800">
                  {unreadCount} baru
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-800 hover:text-teal-950"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tandai dibaca</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup notifikasi"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <Bell className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-600">Belum ada notifikasi</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Komplain absen, izin, lembur, dan kasbon akan muncul di sini.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !seenSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-slate-50 ${
                      isUnread ? 'bg-amber-50/40' : 'bg-white'
                    }`}
                  >
                    {getIcon(item.kind, item.tone)}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-xs leading-snug ${
                            isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                          }`}
                        >
                          {item.title}
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{item.subtitle}</p>
                      {item.note && (
                        <p className="text-[11px] text-slate-500 italic line-clamp-1">
                          Catatan: {item.note}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                        <span
                          className={`font-semibold ${
                            item.tone === 'emerald'
                              ? 'text-emerald-700'
                              : item.tone === 'rose'
                              ? 'text-rose-700'
                              : item.tone === 'amber'
                              ? 'text-amber-700'
                              : 'text-teal-700'
                          }`}
                        >
                          {item.statusLabel}
                        </span>
                        {item.dateLabel && (
                          <span className="font-mono text-slate-400">
                            {/^\d{4}-\d{2}-\d{2}$/.test(item.dateLabel)
                              ? formatDateId(item.dateLabel)
                              : item.dateLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {notifSupported && (
            <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
                <BellRing className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span className="truncate">
                  {notifPermission === 'denied'
                    ? 'Notif browser diblokir di pengaturan'
                    : browserNotifEnabled && notifPermission === 'granted'
                    ? 'Notif perangkat aktif'
                    : 'Aktifkan notif perangkat'}
                </span>
              </div>
              {notifPermission !== 'denied' && (
                <button
                  type="button"
                  onClick={onToggleBrowserNotif}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                    browserNotifEnabled && notifPermission === 'granted'
                      ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {browserNotifEnabled && notifPermission === 'granted' ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
