import React from 'react';

interface RupiahInputProps {
  value: number | string;
  onValueChange: (numericValue: number) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  allowEmpty?: boolean;
  'aria-label'?: string;
}

export function formatDigitsWithDots(raw: number | string): string {
  const digits = String(raw ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';
  const stripped = digits.replace(/^0+(?=\d)/, '');
  return stripped.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseDigits(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

/**
 * Input nominal Rupiah dengan pemisah ribuan titik otomatis (mis. 150000 -> 150.000).
 */
export const RupiahInput: React.FC<RupiahInputProps> = ({
  value,
  onValueChange,
  placeholder = '0',
  required = false,
  disabled = false,
  className = '',
  id,
  name,
  allowEmpty = true,
  'aria-label': ariaLabel,
}) => {
  const numericVal =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? Math.max(0, Math.round(value))
        : 0
      : parseDigits(value);

  const displayValue =
    allowEmpty && (value === '' || numericVal === 0) && String(value) !== '0'
      ? ''
      : numericVal === 0 && allowEmpty
      ? ''
      : formatDigitsWithDots(numericVal);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^\d]/g, '');
    onValueChange(cleaned ? Number(cleaned) : 0);
  };

  return (
    <div className="relative flex items-center w-full">
      <span
        aria-hidden="true"
        className="absolute left-3 text-xs font-mono font-medium text-slate-400 pointer-events-none select-none"
      >
        Rp
      </span>
      <input
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        value={displayValue}
        placeholder={placeholder}
        onChange={handleChange}
        className={`w-full h-10 pl-9 pr-3 border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed ${className}`}
      />
    </div>
  );
};
