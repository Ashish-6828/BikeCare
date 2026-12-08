import React from 'react';
import { cn } from './Button';

export function TableWrapper({ className, children }) {
  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full text-left border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Th({ className, children, ...props }) {
  return (
    <th
      className={cn(
        'px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] whitespace-nowrap',
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({ className, children, ...props }) {
  return (
    <td
      className={cn(
        'px-4 py-3 text-sm text-[var(--text-primary)] border-b border-[var(--border-subtle)] align-middle',
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}
