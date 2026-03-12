import { ReactNode, HTMLAttributes } from 'react';
import clsx from 'clsx';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padded?: boolean;
  hover?: boolean;
  border?: boolean;
  highlight?: 'indigo' | 'emerald' | 'amber' | 'teal' | 'none';
}

const highlightStyles = {
  indigo: 'ring-2 ring-indigo-500 shadow-indigo-100',
  emerald: 'ring-2 ring-emerald-500 shadow-emerald-100',
  amber: 'ring-2 ring-amber-400 shadow-amber-100',
  teal: 'ring-2 ring-teal-500 shadow-teal-100',
  none: '',
};

export default function Card({
  children,
  padded = true,
  hover = false,
  border = true,
  highlight = 'none',
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={clsx(
        'bg-white rounded-xl shadow-sm',
        border && 'border border-slate-100',
        padded && 'p-6',
        hover && 'transition-shadow duration-200 hover:shadow-md cursor-pointer',
        highlight !== 'none' && highlightStyles[highlight],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('mb-4', className)}>{children}</div>
  );
}

export function CardTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3 className={clsx('text-lg font-semibold text-slate-900', className)}>
      {children}
    </h3>
  );
}
