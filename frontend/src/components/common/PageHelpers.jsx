import React from 'react';
import { cn } from '../ui/Button';
import { Card } from '../ui/Card';

export function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        {description && (
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subvalue,
  icon: Icon,
  tone = 'default',
  onClick,
  className,
}) {
  const iconColors = {
    default: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-color)]',
    success: 'bg-[var(--tone-success-bg)] text-[var(--tone-success)]',
    warning: 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]',
    danger: 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)]',
    info: 'bg-[var(--tone-info-bg)] text-[var(--tone-info)]',
  };

  return (
    <Card
      onClick={onClick}
      className={cn(
        'p-4 hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 ease-out',
        onClick && 'cursor-pointer active:translate-y-0',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-secondary)] truncate">{label}</p>
          <p className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] mt-1 tabular-nums truncate">
            {value}
          </p>
          {subvalue && (
            <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">{subvalue}</p>
          )}
        </div>
        {Icon && (
          <div
            className={cn(
              'h-9 w-9 rounded-lg flex items-center justify-center shrink-0',
              iconColors[tone] || iconColors.default
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.8} />
          </div>
        )}
      </div>
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      {Icon && (
        <div className="h-12 w-12 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] mb-3">
          <Icon className="h-5 w-5" strokeWidth={1.7} />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      {description && (
        <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        />
      ))}
    </div>
  );
}
