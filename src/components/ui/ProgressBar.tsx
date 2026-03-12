import clsx from 'clsx';

interface ProgressBarProps {
  value: number; // 0–100
  max?: number;
  label?: string;
  sublabel?: string;
  color?: 'indigo' | 'emerald' | 'amber' | 'red' | 'teal';
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
  animate?: boolean;
}

const colorStyles = {
  indigo: 'bg-indigo-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
  teal: 'bg-teal-500',
};

const trackStyles = {
  indigo: 'bg-indigo-100',
  emerald: 'bg-emerald-100',
  amber: 'bg-amber-100',
  red: 'bg-red-100',
  teal: 'bg-teal-100',
};

const sizeStyles = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
};

export default function ProgressBar({
  value,
  max = 100,
  label,
  sublabel,
  color = 'indigo',
  size = 'md',
  showValue = false,
  animate = false,
}: ProgressBarProps) {
  const pct = Math.min(Math.max((value / max) * 100, 0), 100);

  return (
    <div>
      {(label || showValue) && (
        <div className="flex items-center justify-between mb-1.5">
          {label && (
            <span className="text-sm font-medium text-slate-700">{label}</span>
          )}
          {showValue && (
            <span className="text-sm font-semibold text-slate-900">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div className={clsx('w-full rounded-full overflow-hidden', sizeStyles[size], trackStyles[color])}>
        <div
          className={clsx(
            'rounded-full transition-all duration-500 ease-out',
            sizeStyles[size],
            colorStyles[color],
            animate && 'animate-pulse'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      {sublabel && (
        <p className="mt-1 text-xs text-slate-500">{sublabel}</p>
      )}
    </div>
  );
}
