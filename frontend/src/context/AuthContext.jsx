import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/auth.service';
import { businessService } from '../services/business.service';
import { setAccessToken, getAccessToken } from '../services/api';

const AuthContext = createContext(null);

function parseHex(hex) {
  const clean = String(hex || '#f97316').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function mixHex(baseHex, accentRgb, weight) {
  const base = parseHex(baseHex);
  const r = Math.round(base.r * (1 - weight) + accentRgb.r * weight);
  const g = Math.round(base.g * (1 - weight) + accentRgb.g * weight);
  const b = Math.round(base.b * (1 - weight) + accentRgb.b * weight);
  return `rgb(${r}, ${g}, ${b})`;
}

export function applyThemeToDocument(settings) {
  const root = document.documentElement;
  const mode = settings?.themeMode || 'dark';
  const isLight = mode === 'light';

  if (isLight) {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
  }

  const accent = settings?.accentColor || '#f97316';
  const rgb = parseHex(accent);

  root.style.setProperty('--accent-color', accent);
  root.style.setProperty('--accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.15)`);
  root.style.setProperty('--accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`);
  root.style.setProperty('--accent-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`);

  // Harmonize entire canvas, surface, elevated, hover, and border palette with chosen accent
  if (isLight) {
    root.style.setProperty('--bg-canvas', mixHex('#f4f6fa', rgb, 0.05));
    root.style.setProperty('--bg-surface', mixHex('#ffffff', rgb, 0.025));
    root.style.setProperty('--bg-elevated', mixHex('#f8fafc', rgb, 0.06));
    root.style.setProperty('--bg-hover', mixHex('#eef2f6', rgb, 0.1));
    root.style.setProperty('--border-subtle', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`);
    root.style.setProperty('--border-strong', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.32)`);
  } else {
    root.style.setProperty('--bg-canvas', mixHex('#080b12', rgb, 0.055));
    root.style.setProperty('--bg-surface', mixHex('#0e1422', rgb, 0.07));
    root.style.setProperty('--bg-elevated', mixHex('#151d30', rgb, 0.095));
    root.style.setProperty('--bg-hover', mixHex('#1b253c', rgb, 0.13));
    root.style.setProperty('--border-subtle', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.17)`);
    root.style.setProperty('--border-strong', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.34)`);
  }

  const font = settings?.fontFamily || 'Inter';
  const fontMap = {
    Inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    Manrope: "'Manrope', 'Inter', sans-serif",
    'Plus Jakarta Sans': "'Plus Jakarta Sans', 'Inter', sans-serif",
    Poppins: "'Poppins', 'Inter', sans-serif",
    'DM Sans': "'DM Sans', 'Inter', sans-serif",
    'Space Grotesk': "'Space Grotesk', 'Inter', sans-serif",
    System: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  };
  const selectedFont = fontMap[font] || fontMap.Inter;
  root.style.setProperty('--font-body', selectedFont);
  root.style.setProperty(
    '--font-display',
    font === 'Inter' ? "'Manrope', 'Inter', sans-serif" : selectedFont
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [settings, setSettings] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      applyThemeToDocument(null);
      setLoading(false);
      return;
    }
    try {
      const data = await authService.me();
      setUser(data.user);
      setShop(data.shop);
      setSettings(data.settings);
      applyThemeToDocument(data.settings);
      const notifs = await businessService.getNotifications().catch(() => []);
      setNotifications(notifs);
    } catch {
      setAccessToken(null);
      localStorage.removeItem('mvoil_refresh_token');
      localStorage.removeItem('motodesk_access_token');
      localStorage.removeItem('motodesk_refresh_token');
      setUser(null);
      setShop(null);
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
    const handleUnauthorized = () => {
      setUser(null);
      setShop(null);
      setSettings(null);
    };
    window.addEventListener('mvoil:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('mvoil:unauthorized', handleUnauthorized);
  }, [loadSession]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setAccessToken(data.accessToken);
    if (data.refreshToken) {
      localStorage.setItem('mvoil_refresh_token', data.refreshToken);
    }
    setUser(data.user);
    setShop(data.shop);
    setSettings(data.settings);
    applyThemeToDocument(data.settings);
    const notifs = await businessService.getNotifications().catch(() => []);
    setNotifications(notifs);
    return data;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    setAccessToken(data.accessToken);
    if (data.refreshToken) {
      localStorage.setItem('mvoil_refresh_token', data.refreshToken);
    }
    setUser(data.user);
    setShop(data.shop);
    setSettings(data.settings);
    applyThemeToDocument(data.settings);
    return data;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network logout error
    }
    setAccessToken(null);
    localStorage.removeItem('mvoil_access_token');
    localStorage.removeItem('mvoil_refresh_token');
    localStorage.removeItem('motodesk_access_token');
    localStorage.removeItem('motodesk_refresh_token');
    sessionStorage.clear();
    setUser(null);
    setShop(null);
    setSettings(null);
    setNotifications([]);
    applyThemeToDocument(null);
  };

  const previewTheme = (partial) => {
    const merged = { ...(settings || {}), ...partial };
    setSettings(merged);
    applyThemeToDocument(merged);
  };

  const updatePreferences = async (payload) => {
    const res = await businessService.updateSettings(payload);
    if (res.user) setUser((prev) => ({ ...prev, ...res.user }));
    if (res.shop) setShop(res.shop);
    if (res.settings) {
      setSettings(res.settings);
      applyThemeToDocument(res.settings);
    }
    return res;
  };

  const refreshNotifications = async () => {
    const notifs = await businessService.getNotifications().catch(() => []);
    setNotifications(notifs);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        settings,
        notifications,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        previewTheme,
        updatePreferences,
        setShop,
        setSettings: (s) => {
          setSettings(s);
          applyThemeToDocument(s);
        },
        refreshNotifications,
        reloadSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
