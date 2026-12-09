import React, { useEffect, useState } from 'react';
import {
  Save,
  Upload,
  Palette,
  LayoutGrid,
  Shield,
  ArrowUp,
  ArrowDown,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/auth.service';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { PageHeader } from '../components/common/PageHelpers';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';

const accentPresets = [
  { name: 'Moto Orange', color: '#f97316' },
  { name: 'Emerald', color: '#10b981' },
  { name: 'Ocean Teal', color: '#14b8a6' },
  { name: 'Cobalt Blue', color: '#3b82f6' },
  { name: 'Indigo', color: '#6366f1' },
  { name: 'Royal Violet', color: '#8b5cf6' },
  { name: 'Rose Pink', color: '#ec4899' },
  { name: 'Crimson', color: '#ef4444' },
  { name: 'Amber Gold', color: '#f59e0b' },
  { name: 'Cyan Sky', color: '#06b6d4' },
  { name: 'Lime Mint', color: '#84cc16' },
];

const widgetLabels = {
  kpis: 'Executive KPI Cards',
  incomingOrders: 'Incoming Oil from Companies',
  companyPayables: 'Company Payments (Paid vs Baaki)',
  pendingPayments: 'Buyers Pending Payments',
  salesOverview: '14-Day Oil Supply & Profit Chart',
  monthlyRevenue: '6-Month Revenue & Expense Chart',
  topProducts: 'Top-Selling Oils',
  recentTransactions: 'Recent Payments Received',
  recentCustomers: 'Recent Retailers / Buyers',
};

export default function Settings() {
  const { user, shop, settings, previewTheme, updatePreferences, setShop } = useAuth();
  const [form, setForm] = useState({
    dashboardTitle: 'MV OIL',
    shopName: '',
    shopPhone: '',
    shopEmail: '',
    shopAddress: '',
    userName: '',
    userPhone: '',
    themeMode: 'dark',
    accentColor: '#f97316',
    fontFamily: 'Inter',
    sidebarCollapsed: false,
    currency: 'INR',
    language: 'en',
    allowNegativeStock: false,
    notificationsEnabled: true,
    lowStockAlerts: true,
    paymentReminders: true,
    widgetVisibility: {},
    widgetOrder: [],
  });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [staffList, setStaffList] = useState([]);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'STAFF',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings || shop || user) {
      setForm({
        dashboardTitle:
          !settings?.dashboardTitle || settings.dashboardTitle === 'MotoDesk Pro'
            ? 'MV OIL'
            : settings.dashboardTitle,
        shopName: shop?.name || settings?.shopName || '',
        shopPhone: shop?.phone || '',
        shopEmail: shop?.email || '',
        shopAddress: shop?.address || '',
        userName: user?.name || '',
        userPhone: user?.phone || '',
        themeMode: settings?.themeMode || 'dark',
        accentColor: settings?.accentColor || '#f97316',
        fontFamily: settings?.fontFamily || 'Inter',
        sidebarCollapsed: Boolean(settings?.sidebarCollapsed),
        currency: settings?.currency || 'INR',
        language: settings?.language || 'en',
        allowNegativeStock: Boolean(settings?.allowNegativeStock),
        notificationsEnabled: settings?.notificationsEnabled !== false,
        lowStockAlerts: settings?.lowStockAlerts !== false,
        paymentReminders: settings?.paymentReminders !== false,
        widgetVisibility: settings?.widgetVisibility || {},
        widgetOrder:
          Array.isArray(settings?.widgetOrder) && settings.widgetOrder.length
            ? settings.widgetOrder
            : Object.keys(widgetLabels),
      });
    }
    authService.listStaff().then(setStaffList).catch(() => {});
  }, [settings, shop, user]);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({
        ...form,
      });
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('logo', file);
      const res = await businessService.uploadLogo(fd);
      if (res.shop) setShop(res.shop);
      toast.success('Shop logo uploaded');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await authService.changePassword(pwForm);
      toast.success('Password updated successfully');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      await authService.createStaff(staffForm);
      toast.success('Staff member created');
      setStaffForm({ name: '', email: '', password: '', phone: '', role: 'STAFF' });
      const list = await authService.listStaff();
      setStaffList(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const moveWidget = (idx, dir) => {
    const next = [...form.widgetOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setForm({ ...form, widgetOrder: next });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Customization"
        description="Customize branding, theme, dashboard widgets, billing defaults & team access"
        actions={
          <Button size="sm" onClick={handleSaveAll} disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        }
      />

      <form onSubmit={handleSaveAll} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Shop & Branding */}
        <Card>
          <CardHeader>
            <CardTitle>Shop Profile & Branding</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="flex items-center gap-4">
              <img
                src={shop?.logoUrl || '/mv-oil-logo.jpg'}
                alt="Shop Logo"
                className="h-14 w-14 rounded-full object-cover border border-[var(--accent-border)] bg-black"
                onError={(e) => {
                  e.currentTarget.src = '/mv-oil-logo.jpg';
                }}
              />
              {user?.role === 'ADMIN' && (
                <div>
                  <Label className="mb-1">Upload Shop Logo</Label>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs cursor-pointer hover:bg-[var(--bg-hover)]">
                    <Upload className="h-3.5 w-3.5" />
                    Choose Image
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Dashboard Title</Label>
                <Input
                  value={form.dashboardTitle}
                  onChange={(e) => setForm({ ...form, dashboardTitle: e.target.value })}
                />
              </div>
              <div>
                <Label>Shop Name</Label>
                <Input
                  disabled={user?.role !== 'ADMIN'}
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                />
              </div>
              <div>
                <Label>Shop Phone</Label>
                <Input
                  disabled={user?.role !== 'ADMIN'}
                  value={form.shopPhone}
                  onChange={(e) => setForm({ ...form, shopPhone: e.target.value })}
                />
              </div>
              <div>
                <Label>Shop Email</Label>
                <Input
                  disabled={user?.role !== 'ADMIN'}
                  value={form.shopEmail}
                  onChange={(e) => setForm({ ...form, shopEmail: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Shop Address</Label>
              <Input
                disabled={user?.role !== 'ADMIN'}
                value={form.shopAddress}
                onChange={(e) => setForm({ ...form, shopAddress: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Appearance & Theme */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[var(--accent-color)]" />
              Appearance & Localization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Theme Mode</Label>
                <Select
                  value={form.themeMode}
                  onChange={(e) => {
                    const themeMode = e.target.value;
                    setForm({ ...form, themeMode });
                    previewTheme({ themeMode });
                  }}
                >
                  <option value="dark">Dark (Tinted Navy)</option>
                  <option value="light">Light Mode</option>
                </Select>
              </div>
              <div>
                <Label>Font Family</Label>
                <Select
                  value={form.fontFamily}
                  onChange={(e) => {
                    const fontFamily = e.target.value;
                    setForm({ ...form, fontFamily });
                    previewTheme({ fontFamily });
                  }}
                >
                  <option value="Inter">Inter (SaaS Default)</option>
                  <option value="Manrope">Manrope (Modern Geometric)</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Poppins">Poppins (Rounded Clean)</option>
                  <option value="DM Sans">DM Sans (Editorial)</option>
                  <option value="Space Grotesk">Space Grotesk (Tech)</option>
                  <option value="System">System UI</option>
                </Select>
              </div>
              <div>
                <Label>Currency</Label>
                <Select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </Select>
              </div>
              <div>
                <Label>Language</Label>
                <Select
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi / Hinglish</option>
                </Select>
              </div>
            </div>

            <div>
              <Label>Theme Color Combination (updates entire UI live)</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                {accentPresets.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    onClick={() => {
                      setForm({ ...form, accentColor: p.color });
                      previewTheme({ accentColor: p.color });
                    }}
                    className={`h-8 px-3 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer transition-all ${
                      form.accentColor === p.color
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.name}
                  </button>
                ))}
                <label className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs flex items-center gap-2 cursor-pointer">
                  <input
                    type="color"
                    value={form.accentColor}
                    onChange={(e) => {
                      const accentColor = e.target.value;
                      setForm({ ...form, accentColor });
                      previewTheme({ accentColor });
                    }}
                    className="h-4 w-5 rounded border-0 bg-transparent cursor-pointer p-0"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>

            <div className="flex items-center pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allowNegativeStock}
                  onChange={(e) =>
                    setForm({ ...form, allowNegativeStock: e.target.checked })
                  }
                />
                Allow Negative Stock Billing
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Dashboard Widgets Order & Visibility */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-sky-400" />
              Dashboard Widgets Visibility & Order
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {form.widgetOrder.map((key, idx) => (
              <div
                key={key}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              >
                <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.widgetVisibility?.[key] !== false}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        widgetVisibility: {
                          ...form.widgetVisibility,
                          [key]: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>{widgetLabels[key] || key}</span>
                </label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => moveWidget(idx, -1)}
                    disabled={idx === 0}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => moveWidget(idx, 1)}
                    disabled={idx === form.widgetOrder.length - 1}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* User Profile & Notification Preferences */}
        <Card>
          <CardHeader>
            <CardTitle>Profile & Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Your Name</Label>
                <Input
                  value={form.userName}
                  onChange={(e) => setForm({ ...form, userName: e.target.value })}
                />
              </div>
              <div>
                <Label>Your Phone</Label>
                <Input
                  value={form.userPhone}
                  onChange={(e) => setForm({ ...form, userPhone: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.notificationsEnabled}
                  onChange={(e) =>
                    setForm({ ...form, notificationsEnabled: e.target.checked })
                  }
                />
                Enable In-App Notifications
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.lowStockAlerts}
                  onChange={(e) => setForm({ ...form, lowStockAlerts: e.target.checked })}
                />
                Low-Stock & Out-of-Stock Alerts
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.paymentReminders}
                  onChange={(e) => setForm({ ...form, paymentReminders: e.target.checked })}
                />
                Customer Pending Payment Alerts
              </label>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Password & Team Access */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-400" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <Label>Current Password</Label>
                <Input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) =>
                    setPwForm({ ...pwForm, currentPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>New Password (min 6 chars)</Label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                />
              </div>
              <Button type="submit" variant="secondary">
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>

        {user?.role === 'ADMIN' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[var(--accent-color)]" />
                Store Team & Roles ({staffList.length})
              </CardTitle>
              {shop?.slug && (
                <div className="flex items-center gap-1.5">
                  <Badge tone="accent" className="font-mono">
                    Invite Code: {shop.slug}
                  </Badge>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    title="Regenerate Invite Code (invalidates old link code)"
                    onClick={async () => {
                      const updated = await authService.regenerateShopCode();
                      setShop(updated);
                      toast.success('New Store Invite Code generated');
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {staffList.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-medium">{s.name}</span>{' '}
                      <span className="text-[var(--text-muted)]">({s.email})</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge tone={s.role === 'ADMIN' ? 'accent' : 'neutral'}>{s.role}</Badge>
                      {s.id !== user?.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant={s.isActive ? 'danger' : 'secondary'}
                          onClick={async () => {
                            try {
                              await authService.toggleStaff(s.id);
                              toast.success(
                                s.isActive ? `${s.name} blocked` : `${s.name} activated`
                              );
                              const list = await authService.listStaff();
                              setStaffList(list);
                            } catch (err) {
                              toast.error(getApiErrorMessage(err));
                            }
                          }}
                        >
                          {s.isActive ? 'Block' : 'Unblock'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleAddStaff}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]"
              >
                <Input
                  required
                  placeholder="Member Name"
                  value={staffForm.name}
                  onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                />
                <Input
                  required
                  type="email"
                  placeholder="Email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                />
                <Input
                  required
                  type="password"
                  placeholder="Temp Password (min 6 chars)"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                />
                <Select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                >
                  <option value="STAFF">Role: Staff / Mechanic</option>
                  <option value="ADMIN">Role: Admin (Full Access)</option>
                </Select>
                <Button type="submit" size="sm" className="sm:col-span-2">
                  <UserPlus className="h-3.5 w-3.5" />
                  Add {staffForm.role === 'ADMIN' ? 'New Admin' : 'Staff Member'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
