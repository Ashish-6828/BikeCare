import React from 'react';
import { cn } from './Button';

const badgeTones = {
  neutral:
    'bg-[var(--tone-neutral-bg)] text-[var(--tone-neutral)] border-[var(--tone-neutral-border)]',
  success:
    'bg-[var(--tone-success-bg)] text-[var(--tone-success)] border-[var(--tone-success-border)]',
  warning:
    'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]',
  danger:
    'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]',
  info:
    'bg-[var(--tone-info-bg)] text-[var(--tone-info)] border-[var(--tone-info-border)]',
  accent:
    'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-border)]',
};

export function Badge({ tone = 'neutral', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        badgeTones[tone] || badgeTones.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
