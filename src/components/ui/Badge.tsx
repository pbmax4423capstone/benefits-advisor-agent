import { ReactNode } from 'react';
import clsx from 'clsx';

type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'indigo'
  | 'teal'
  | 'amber'
  | 'purple';

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-100 text-slate-700',
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  info: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  teal: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  purple: 'bg-purple-50 text-purple-700 ring-1 ring-purple-200',
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  className?: string;
}

export default function Badge({
  variant = 'default',
  children,
  size = 'md',
  icon,
  className,
}: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 font-medium rounded-full',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
        variantStyles[variant],
        className
      )}
    >
      {icon && <span>{icon}</span>}
      {children}
    </span>
  );
}
