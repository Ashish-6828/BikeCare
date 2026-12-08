import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { useAuth } from '../context/AuthContext';

export function DashboardLayout() {
  const { settings, updatePreferences } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const collapsed = Boolean(settings?.sidebarCollapsed);

  const handleToggleCollapse = () => {
    updatePreferences({ sidebarCollapsed: !collapsed }).catch(() => {});
  };

  return (
    <div className="min-h-screen flex overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 px-3 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-8 max-w-[1600px] w-full mx-auto min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
