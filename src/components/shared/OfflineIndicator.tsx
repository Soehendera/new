import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-3 right-3 sm:left-auto sm:right-6 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.5rem)] lg:bottom-5 z-40 flex items-center gap-2.5 px-3.5 py-2.5 bg-[var(--brand-dark)] text-slate-100 border border-white/15 rounded-xl shadow-lg text-xs no-print sm:max-w-sm"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span className="leading-snug">
        Mode offline — aplikasi tetap aktif memakai data yang tersimpan di perangkat ini.
      </span>
    </div>
  );
};
