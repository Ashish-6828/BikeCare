import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Sun,
  Moon,
  LogOut,
  Plus,
  Sparkles,
  CheckCheck,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { businessService } from '../../services/business.service';
import { Button } from '../ui/Button';
import { formatDateTime } from '../../utils/formatters';

export function Topbar({ onOpenMobileMenu }) {
  const { user, shop, settings, notifications, logout, updatePreferences, refreshNotifications } =
    useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isDark = (settings?.themeMode || 'dark') === 'dark';

  const handleToggleTheme = async () => {
    await updatePreferences({ themeMode: isDark ? 'light' : 'dark' }).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    await businessService.markAllNotificationsRead();
    await refreshNotifications();
  };

  return (
    <header className="h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="sm:hidden text-sm font-bold truncate max-w-[150px] text-[var(--text-primary)]">
          {settings?.dashboardTitle || 'MotoDesk Pro'}
        </span>

        <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-medium text-[var(--text-primary)] truncate max-w-[240px]">
            {shop?.name || 'MotoDesk Pro'}
          </span>
          {shop?.gstin && (
            <span className="hidden md:inline text-[var(--text-muted)]">
              • GSTIN {shop.gstin}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="hidden md:inline-flex"
          onClick={() => navigate('/sales')}
        >
          <Plus className="h-3.5 w-3.5" />
          New Bill
        </Button>

        <Button
          size="sm"
          variant="secondary"
          className="hidden sm:inline-flex"
          onClick={() => navigate('/ai-assistant')}
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-color)' }} />
          Ask AI
        </Button>

        {/* Theme Switch */}
        <button
          type="button"
          onClick={handleToggleTheme}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="h-9 w-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] relative cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-color)' }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40 bg-black/20 sm:bg-transparent" onClick={() => setNotifOpen(false)} />
              <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Alerts & Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] hover:underline flex items-center gap-1 cursor-pointer"
                      style={{ color: 'var(--accent-color)' }}
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-center text-[var(--text-muted)]">
                      No alerts right now.
                    </p>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.isRead) {
                            await businessService.markNotificationRead(n.id);
                            await refreshNotifications();
                          }
                          setNotifOpen(false);
                          if (n.link) navigate(n.link);
                        }}
                        className={`p-3 cursor-pointer hover:bg-[var(--bg-hover)] flex items-start gap-2.5 ${
                          !n.isRead ? 'bg-[var(--accent-soft)]' : ''
                        }`}
                      >
                        <AlertTriangle className="h-4 w-4 text-[var(--accent-color)] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[var(--text-primary)]">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            {n.message}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-1">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* User pill + Logout */}
        <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
          <div className="hidden sm:block text-right">
            <p className="text-xs font-medium text-[var(--text-primary)] leading-tight">
              {user?.name}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
              {user?.role}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="h-9 w-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-red-400 hover:border-red-500/30 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
