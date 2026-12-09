import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  Package,
  ReceiptIndianRupee,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  BarChart3,
  Sparkles,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../ui/Button';

export const navSections = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles },
    ],
  },
  {
    label: 'Oil Store & Supply',
    items: [
      { to: '/inventory', label: 'Oil Store Stock', icon: Boxes },
      { to: '/products', label: 'Oil Catalog', icon: Package },
      { to: '/sales', label: 'Oil Supply & Billing', icon: ReceiptIndianRupee },
      { to: '/payments', label: 'Buyer Payments', icon: Wallet },
    ],
  },
  {
    label: 'Companies & Buyers',
    items: [
      { to: '/purchases', label: 'Incoming Stock (PO)', icon: ShoppingCart },
      { to: '/suppliers', label: 'Oil Companies', icon: Truck },
      { to: '/customers', label: 'Retailers / Buyers', icon: Users },
    ],
  },
  {
    label: 'Reports & System',
    items: [
      { to: '/reports', label: 'Reports & P&L', icon: BarChart3, adminOnly: true },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user, shop, settings } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const title =
    !settings?.dashboardTitle || settings.dashboardTitle === 'MotoDesk Pro'
      ? 'MV OIL'
      : settings.dashboardTitle;
  const logoSrc = shop?.logoUrl || settings?.shopLogoUrl || '/logo.svg';

  const renderNav = (isCollapsed = false) => (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div
        className={cn(
          'h-16 flex items-center border-b border-[var(--border-subtle)] shrink-0',
          isCollapsed ? 'justify-center px-2 gap-1' : 'justify-between px-4'
        )}
      >
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <img
            src={logoSrc}
            alt="MV OIL Logo"
            className={cn(
              'rounded-full aspect-square object-cover border border-[var(--accent-border)] shrink-0 bg-[var(--bg-elevated)]',
              isCollapsed ? 'h-8 w-8' : 'h-9 w-9'
            )}
            onError={(e) => {
              e.currentTarget.src = '/logo.svg';
            }}
          />
          {!isCollapsed && (
            <div className="min-w-0 max-w-[136px]">
              <p className="text-sm font-bold tracking-tight text-[var(--text-primary)] truncate">
                {title}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {shop?.name || 'Wholesale Oil Stockist'}
              </p>
            </div>
          )}
        </div>
        {mobileOpen ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden lg:flex rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0',
              isCollapsed ? 'p-1' : 'p-1.5'
            )}
          >
            {isCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section) => (
          <div key={section.label}>
            {!isCollapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items
                .filter((item) => !item.adminOnly || isAdmin)
                .map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onCloseMobile}
                    title={isCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 text-sm font-medium transition-colors',
                        isCollapsed
                          ? 'w-10 h-10 mx-auto rounded-full justify-center p-0'
                          : 'rounded-lg px-2.5 py-2',
                        isActive
                          ? 'text-[var(--text-primary)] bg-[var(--accent-soft)] border border-[var(--accent-border)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.85}
                          style={isActive ? { color: 'var(--accent-color)' } : undefined}
                        />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col sticky top-0 h-screen border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 shrink-0',
          collapsed ? 'w-[76px]' : 'w-[244px]'
        )}
      >
        {renderNav(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 w-[264px] h-full border-r border-[var(--border-strong)] bg-[var(--bg-surface)]">
            {renderNav(false)}
          </aside>
        </div>
      )}
    </>
  );
}
