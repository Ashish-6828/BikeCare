import React from 'react';
import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4 relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-96 w-[640px] rounded-full blur-3xl opacity-20"
        style={{ background: 'radial-gradient(circle, var(--accent-color), transparent 70%)' }}
      />
      <div className="w-full max-w-md relative z-10">
        <Outlet />
      </div>
    </div>
  );
}
