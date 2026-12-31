import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'login';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { isInstalled, isIOS, canPrompt, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPrompt) {
      const result = await install();
      if (result === 'unavailable') setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  let buttonClass =
    'inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 hover:border-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0';

  if (variant === 'sidebar') {
    buttonClass =
      'w-full px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center gap-2 whitespace-nowrap';
  } else if (variant === 'login') {
    buttonClass =
      'w-full px-3.5 py-2.5 text-xs font-medium text-teal-800 bg-teal-50/80 border border-teal-200 hover:bg-teal-100/80 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap';
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${buttonClass} ${className}`}
        aria-label="Instal aplikasi ke layar utama HP"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {variant === 'header' ? 'Instal' : 'Instal Aplikasi di HP'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div
            className="fixed inset-0 bg-slate-950/55"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="text-base font-semibold text-slate-900 leading-tight"
                  >
                    Instal HRIS &amp; Payroll Pro
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Buka layar penuh seperti aplikasi Android/iOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Buka halaman ini melalui browser <strong>Safari</strong> di iPhone atau iPad.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Ketuk ikon <strong>Bagikan</strong>
                    <Share className="w-3.5 h-3.5 text-teal-700 inline" />
                    di bagian bawah layar.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Pilih <strong>Tambahkan ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Buka aplikasi ini melalui <strong>Google Chrome</strong> atau <strong>Edge</strong> di HP Android.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Ketuk menu titik tiga
                    <MoreVertical className="w-3.5 h-3.5 text-slate-600 inline" />
                    di pojok kanan atas browser.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full h-10 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
