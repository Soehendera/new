import React from 'react';

interface BrandMarkProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

/**
 * Corporate SJM logo used across Login, Sidebar, Payslip, and official reports.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ variant = 'dark', size = 'md' }) => {
  const dim = size === 'sm' ? 'w-8 h-8 p-0.5' : 'w-10 h-10 p-0.5';
  const frame =
    variant === 'dark'
      ? 'bg-white shadow-sm ring-1 ring-white/20'
      : 'bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

  return (
    <div
      className={`${dim} ${frame} rounded-lg flex items-center justify-center shrink-0 overflow-hidden`}
    >
      <img
        src="/assets/aistudio/logo_32972233.jpg"
        alt="Logo SJM"
        className="w-full h-full object-contain"
      />
    </div>
  );
};
