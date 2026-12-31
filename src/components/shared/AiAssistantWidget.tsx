import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, RotateCcw, Send, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AiAssistantWidgetProps {
  companyName: string;
  userRole: 'ADMIN' | 'EMPLOYEE' | 'GUEST';
  activeView: string;
}

const ADMIN_STARTERS = [
  'Cara impor data dari mesin fingerprint X105?',
  'Rumus hitung jam lembur & uang makan?',
  'Cara cetak laporan transfer bank & tanda tangan?',
  'Cara tambah karyawan baru & reset password?',
];

const EMPLOYEE_STARTERS = [
  'Cara lihat jam masuk, pulang & jam lembur?',
  'Kenapa dapat atau tidak dapat uang makan?',
  'Bagaimana cara mengajukan kasbon?',
  'Cara mengunduh slip gaji PDF?',
];

const GUEST_STARTERS = [
  'Cara login ke Portal Karyawan pakai NIK?',
  'Cara pasang aplikasi ini di HP Android/iPhone?',
  'Apa saja fitur utama aplikasi ini?',
];

/**
 * Friendly geometric robot mascot icon matching the corporate navy + teal palette.
 */
const RobotAvatar: React.FC<{ size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'xs'
      ? 'w-7 h-7'
      : size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
      ? 'w-12 h-12'
      : 'w-10 h-10';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${dims} shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Antenna */}
      <line x1="32" y1="7" x2="32" y2="16" stroke="var(--color-teal-300, #82C4BE)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="32" cy="7" r="4" fill="var(--color-teal-300, #82C4BE)" />
      {/* Ears / side pods */}
      <rect x="6" y="29" width="6" height="14" rx="3" fill="var(--color-teal-700, #0F5C56)" />
      <rect x="52" y="29" width="6" height="14" rx="3" fill="var(--color-teal-700, #0F5C56)" />
      {/* Head shell */}
      <rect x="11" y="16" width="42" height="36" rx="12" fill="#FFFFFF" stroke="var(--color-teal-700, #0F5C56)" strokeWidth="2.5" />
      {/* Visor screen */}
      <rect x="17" y="24" width="30" height="16" rx="6" fill="var(--brand-dark, #0F2326)" />
      {/* Friendly eyes */}
      <circle cx="25.5" cy="32" r="3.4" fill="var(--color-teal-300, #82C4BE)" />
      <circle cx="38.5" cy="32" r="3.4" fill="var(--color-teal-300, #82C4BE)" />
      <circle cx="24.5" cy="30.8" r="1.1" fill="#F0F9F8" />
      <circle cx="37.5" cy="30.8" r="1.1" fill="#F0F9F8" />
      {/* Smile */}
      <path
        d="M25.5 45.5C27.5 47.6 36.5 47.6 38.5 45.5"
        stroke="var(--color-teal-700, #0F5C56)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Neck base */}
      <rect x="25" y="52" width="14" height="5" rx="2.5" fill="var(--color-teal-500, #24857C)" />
    </svg>
  );
};

/**
 * Safely renders simple markdown (**bold**, inline `code`, bullet/numbered lines)
 * using React elements only — no raw HTML injection.
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-slate-200/70 text-[12px] font-mono text-slate-800"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;

        const bulletMatch = line.match(/^[-•*]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-teal-600 shrink-0" />
              <p className="min-w-0">{renderInline(bulletMatch[1])}</p>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono text-[11px] font-semibold text-teal-800 mt-0.5 w-4 shrink-0">
                {numberedMatch[1]}.
              </span>
              <p className="min-w-0">{renderInline(numberedMatch[2])}</p>
            </div>
          );
        }

        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export const AiAssistantWidget: React.FC<AiAssistantWidgetProps> = ({
  companyName,
  userRole,
  activeView,
}) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastFailedQuestion, setLastFailedQuestion] = useState('');

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const starters =
    userRole === 'ADMIN'
      ? ADMIN_STARTERS
      : userRole === 'EMPLOYEE'
      ? EMPLOYEE_STARTERS
      : GUEST_STARTERS;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, errorMsg]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open]);

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setErrorMsg('');
    setLastFailedQuestion('');
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const assistantId = `a-${Date.now()}`;
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setLoading(true);

    let assistantMessageAdded = false;

    const appendDelta = (chunk: string) => {
      if (!chunk) return;
      if (!assistantMessageAdded) {
        assistantMessageAdded = true;
        setMessages((prev) => [
          ...prev,
          { id: assistantId, role: 'assistant', content: chunk },
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + chunk } : m,
          ),
        );
      }
    };

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          context: {
            companyName,
            userRole,
            activeView,
          },
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          data.error || 'Gagal terhubung ke Sijam. Silakan coba lagi.',
        );
      }

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const part of parts) {
            const dataLine = part
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!dataLine) continue;

            const payload = JSON.parse(dataLine.slice(6)) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };

            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              appendDelta(payload.delta);
            }
          }
        }

        if (!assistantMessageAdded) {
          throw new Error('Sijam tidak mengembalikan jawaban. Silakan coba lagi.');
        }
      } else {
        const data = (await response.json().catch(() => ({}))) as {
          reply?: string;
          error?: string;
        };
        if (!data.reply) {
          throw new Error(
            data.error || 'Gagal terhubung ke Sijam. Silakan coba lagi.',
          );
        }
        appendDelta(data.reply);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke layanan Sijam.';
      setErrorMsg(message);
      setLastFailedQuestion(trimmed);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([]);
    setErrorMsg('');
    setLastFailedQuestion('');
    setInput('');
  };

  return (
    <>
      {/* Floating Sijam Launcher — immediately recognizable place to ask */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Tanya Sijam tentang cara kerja aplikasi"
          className="fixed z-40 right-3.5 lg:right-6 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] lg:bottom-6 group flex items-center gap-2 no-print focus:outline-none"
        >
          <span className="px-3 py-1.5 rounded-full bg-white text-slate-900 border border-slate-200 shadow-md text-xs font-semibold whitespace-nowrap group-hover:border-teal-600 group-hover:text-teal-800 transition-colors">
            Tanya Sijam
          </span>
          <span className="w-14 h-14 rounded-full bg-[var(--brand-dark)] border-2 border-teal-400 shadow-xl flex items-center justify-center transition-transform group-hover:scale-105 active:scale-95">
            <RobotAvatar size="md" />
          </span>
        </button>
      )}

      {/* Drawer / Floating Chat Panel */}
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-end sm:p-5 lg:p-6 pointer-events-none no-print"
          role="dialog"
          aria-modal="false"
          aria-labelledby="ai-assistant-title"
        >
          {/* Backdrop on mobile only */}
          <div
            className="fixed inset-0 bg-slate-950/45 sm:hidden pointer-events-auto"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 pointer-events-auto w-full sm:w-[395px] h-[78dvh] sm:h-[545px] sm:max-h-[calc(100vh-3rem)] bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <header className="px-4 py-3 bg-[var(--brand-dark)] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white/10 border border-teal-300/60 flex items-center justify-center shrink-0">
                  <RobotAvatar size="sm" className="w-8 h-8" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="ai-assistant-title"
                    className="text-sm font-semibold leading-tight truncate"
                  >
                    Sijam
                  </h2>
                  <p className="text-[11px] text-slate-300 truncate leading-tight mt-0.5">
                    {userRole === 'ADMIN'
                      ? 'Panduan Admin HR & Finance'
                      : userRole === 'EMPLOYEE'
                      ? 'Panduan Portal Karyawan'
                      : `Panduan ${companyName}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Mulai percakapan baru"
                    aria-label="Mulai percakapan baru"
                    className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup Sijam"
                  className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[var(--surface-canvas)]">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[var(--brand-dark)] flex items-center justify-center shrink-0">
                      <RobotAvatar size="md" />
                    </div>
                    <div className="text-[13px] text-slate-700 leading-relaxed min-w-0">
                      <p className="font-semibold text-slate-900">
                        Halo! Saya Sijam, mau tanya apa?
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Klik contoh pertanyaan di bawah atau ketik langsung soal absensi 9/9,5 jam, lembur, uang makan, impor X105, kasbon, atau slip gaji.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-slate-500 px-1">
                      Pertanyaan cepat
                    </p>
                    {starters.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendQuestion(q)}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-xl transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2 ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="w-7 h-7 rounded-full bg-[var(--brand-dark)] flex items-center justify-center shrink-0 mb-0.5">
                        <RobotAvatar size="xs" className="w-6 h-6" />
                      </div>
                    )}
                    <div
                      className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                        msg.role === 'user'
                          ? 'bg-teal-700 text-white rounded-br-sm leading-relaxed'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <FormattedReply text={msg.content} />
                      )}
                    </div>
                  </div>
                ))
              )}

              {loading && (messages.length === 0 || messages[messages.length - 1].role === 'user') && (
                <div className="flex items-end gap-2 justify-start">
                  <div className="w-7 h-7 rounded-full bg-[var(--brand-dark)] flex items-center justify-center shrink-0 mb-0.5">
                    <RobotAvatar size="xs" className="w-6 h-6" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-bounce [animation-delay:240ms]" />
                    <span className="ml-1">Mengetik...</span>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <p className="leading-snug">{errorMsg}</p>
                  </div>
                  {lastFailedQuestion && (
                    <button
                      type="button"
                      onClick={() => void sendQuestion(lastFailedQuestion)}
                      className="text-xs font-semibold text-rose-800 underline hover:text-rose-950"
                    >
                      Coba kirim ulang
                    </button>
                  )}
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ketik pertanyaan Anda di sini..."
                disabled={loading}
                className="flex-1 h-10 px-3.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Kirim pertanyaan"
                className="h-10 w-10 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
