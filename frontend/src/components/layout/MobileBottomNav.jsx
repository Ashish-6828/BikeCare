import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ReceiptIndianRupee,
  Boxes,
  Wallet,
  ShoppingCart,
} from 'lucide-react';
import { cn } from '../ui/Button';

const mobileItems = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/inventory', label: 'Store Stock', icon: Boxes },
  { to: '/sales', label: 'Supply', icon: ReceiptIndianRupee },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/purchases', label: 'Company', icon: ShoppingCart },
];

export function MobileBottomNav() {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-2 py-1.5 flex items-center justify-around">
      {mobileItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-medium transition-colors',
                isActive ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)]'
              )
            }
          >
            <Icon className="h-4 w-4" strokeWidth={1.9} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
