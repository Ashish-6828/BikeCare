import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppRoutes } from './routes/AppRoutes';

function ThemedToaster() {
  const { settings } = useAuth();
  const isLight = settings?.themeMode === 'light';
  return (
    <Toaster
      position="top-right"
      richColors
      theme={isLight ? 'light' : 'dark'}
      toastOptions={{
        style: {
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          color: 'var(--text-primary)',
        },
      }}
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <ThemedToaster />
      </AuthProvider>
    </BrowserRouter>
  );
}
