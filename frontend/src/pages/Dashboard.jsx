import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Boxes,
  IndianRupee,
  TrendingUp,
  Wallet,
  Truck,
  Users,
  Wrench,
  AlertTriangle,
  PackageX,
  ArrowUpRight,
  ReceiptIndianRupee,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, StatCard, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const statusTone = {
  RECEIVED: 'info',
  INSPECTION: 'warning',
  IN_PROGRESS: 'accent',
  COMPLETED: 'success',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { settings } = useAuth();
  const navigate = useNavigate();

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await businessService.getDashboard();
      setData(res);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Business Overview" description="Loading real-time metrics..." />
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (!data) return null;

  const { kpis } = data;
  const accentColor = settings?.accentColor || '#f97316';
  const isLight = settings?.themeMode === 'light';
  const gridStroke = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(148,163,184,0.12)';
  const axisStroke = isLight ? '#475569' : '#64748b';
  const vis = settings?.widgetVisibility || {};
  const isVisible = (key) => vis[key] !== false;

  const defaultOrder = [
    'kpis',
    'salesOverview',
    'monthlyRevenue',
    'topProducts',
    'recentTransactions',
    'recentServices',
    'pendingPayments',
    'recentCustomers',
  ];
  const order = Array.isArray(settings?.widgetOrder) && settings.widgetOrder.length
    ? settings.widgetOrder
    : defaultOrder;

  const chartTooltipStyle = {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--text-primary)',
  };

  const widgets = {
    kpis: (
      <div key="kpis" className="space-y-4">
        {(kpis.outOfStockCount > 0 || kpis.lowStockCount > 0) && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                <strong>{kpis.outOfStockCount}</strong> out-of-stock and{' '}
                <strong>{kpis.lowStockCount}</strong> low-stock items need attention (including{' '}
                {data.outOfStockProducts[0]?.name || data.lowStockAlerts[0]?.name}).
              </span>
            </div>
            <Button size="sm" variant="secondary" onClick={() => navigate('/inventory')}>
              Review Stock
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            label="Today's Sales"
            value={formatINR(kpis.todaySales)}
            subvalue={`${kpis.todayBikeServices} service jobs today`}
            icon={ReceiptIndianRupee}
            tone="accent"
            onClick={() => navigate('/sales')}
          />
          <StatCard
            label="Monthly Revenue"
            value={formatINR(kpis.monthlyRevenue)}
            subvalue={`Net excl. GST: ${formatINR(kpis.monthlyNetRevenue)}`}
            icon={IndianRupee}
            tone="info"
            onClick={() => navigate('/reports')}
          />
          <StatCard
            label="Monthly Net Profit"
            value={formatINR(kpis.totalProfit)}
            subvalue={`Expenses: ${formatINR(kpis.totalExpenses)}`}
            icon={TrendingUp}
            tone={kpis.totalProfit >= 0 ? 'success' : 'danger'}
            onClick={() => navigate('/reports')}
          />
          <StatCard
            label="Pending Receivables"
            value={formatINR(kpis.pendingCustomerPayments)}
            subvalue={`${data.pendingPaymentsOverview.length} customers with dues`}
            icon={Wallet}
            tone="warning"
            onClick={() => navigate('/payments')}
          />
          <StatCard
            label="Total Available Inventory"
            value={`${kpis.totalAvailableInventory.toLocaleString('en-IN')} units`}
            subvalue={`Valuation: ${formatINR(kpis.totalInventoryValue)}`}
            icon={Boxes}
            onClick={() => navigate('/inventory')}
          />
          <StatCard
            label="Incoming Supplier Stock"
            value={`${kpis.incomingSupplierStockUnits} units`}
            subvalue={`Order value: ${formatINR(kpis.incomingSupplierStockValue)}`}
            icon={Truck}
            tone="info"
            onClick={() => navigate('/purchases')}
          />
          <StatCard
            label="Registered Customers"
            value={kpis.totalRegisteredCustomers}
            subvalue="Active customer profiles"
            icon={Users}
            onClick={() => navigate('/customers')}
          />
          <StatCard
            label="Low / Out of Stock"
            value={`${kpis.lowStockCount} / ${kpis.outOfStockCount}`}
            subvalue="Low alerts / Out of stock SKUs"
            icon={kpis.outOfStockCount > 0 ? PackageX : Wrench}
            tone={kpis.outOfStockCount > 0 ? 'danger' : 'warning'}
            onClick={() => navigate('/inventory')}
          />
        </div>
      </div>
    ),

    salesOverview: (
      <Card key="salesOverview">
        <CardHeader>
          <div>
            <CardTitle>Sales & Profit Overview (14 Days)</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">Daily billing vs gross margin</p>
          </div>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.salesOverviewChart}>
              <defs>
                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={accentColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="date" stroke={axisStroke} fontSize={11} />
              <YAxis stroke={axisStroke} fontSize={11} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatINR(v)} />
              <Area
                type="monotone"
                dataKey="sales"
                name="Sales"
                stroke={accentColor}
                strokeWidth={2}
                fill="url(#salesGrad)"
              />
              <Area
                type="monotone"
                dataKey="profit"
                name="Gross Profit"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#profitGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    ),

    monthlyRevenue: (
      <Card key="monthlyRevenue">
        <CardHeader>
          <div>
            <CardTitle>Monthly Revenue, Expenses & Net Profit</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">6-month financial performance</p>
          </div>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlyRevenueChart}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="month" stroke={axisStroke} fontSize={11} />
              <YAxis stroke={axisStroke} fontSize={11} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" name="Revenue" fill={accentColor} radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#64748b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    ),

    topProducts: (
      <Card key="topProducts">
        <CardHeader>
          <CardTitle>Top-Selling Products</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/inventory')}>
            Inventory <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.topSellingProducts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No product sales recorded yet.</p>
          ) : (
            data.topSellingProducts.map((p, idx) => (
              <div
                key={p.productId || idx}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {idx + 1}. {p.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">{p.unitsSold} units sold</p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatINR(p.revenue)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    recentTransactions: (
      <Card key="recentTransactions">
        <CardHeader>
          <CardTitle>Recent Payments & Transactions</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/sales')}>
            Sales <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.recentTransactions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No recent payments.</p>
          ) : (
            data.recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {tx.customer?.name || 'Walk-in'} • {tx.receiptNumber}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {tx.method} • {formatDate(tx.paymentDate)}
                  </p>
                </div>
                <Badge tone="success" className="tabular-nums">
                  +{formatINR(tx.amount)}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    recentServices: (
      <Card key="recentServices">
        <CardHeader>
          <CardTitle>Recent Bike Service Orders</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/services')}>
            Job Cards <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.recentServiceOrders.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No service jobs yet.</p>
          ) : (
            data.recentServiceOrders.map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {job.jobCardNumber} — {job.bike?.brand} {job.bike?.model}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {job.customer?.name} • {job.bike?.registrationNumber}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <Badge tone={statusTone[job.status] || 'neutral'}>
                    {job.status.replace('_', ' ')}
                  </Badge>
                  <p className="text-[11px] font-semibold tabular-nums mt-0.5">
                    {formatINR(job.totalBill)}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    pendingPayments: (
      <Card key="pendingPayments">
        <CardHeader>
          <CardTitle>Pending Customer Payments</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/payments')}>
            Collect <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.pendingPaymentsOverview.length === 0 ? (
            <p className="text-xs text-emerald-400">All customer accounts are settled!</p>
          ) : (
            data.pendingPaymentsOverview.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {c.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {c.phone} • {c.bike}
                  </p>
                </div>
                <Badge tone="warning" className="tabular-nums">
                  {formatINR(c.outstandingBalance)}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    recentCustomers: (
      <Card key="recentCustomers">
        <CardHeader>
          <CardTitle>Recent Customers</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/customers')}>
            Directory <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.recentCustomers.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-primary)] truncate">{c.name}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {c.bikes?.[0]
                    ? `${c.bikes[0].brand} ${c.bikes[0].model} (${c.bikes[0].registrationNumber})`
                    : c.phone}
                </p>
              </div>
              <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                {formatINR(c.totalPurchases)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    ),
  };

  // Render full-width KPIs first if visible, then pair remaining charts/cards in a clean grid
  const visibleOrdered = order.filter((k) => isVisible(k) && widgets[k]);
  const hasKpis = visibleOrdered.includes('kpis');
  const gridWidgets = visibleOrdered.filter((k) => k !== 'kpis');

  return (
    <div className="space-y-6">
      <PageHeader
        title={settings?.dashboardTitle || 'Business Overview'}
        description="Real-time inventory, Hero oil stock, service bay & financial metrics"
        actions={
          <Button size="sm" variant="secondary" onClick={loadDashboard}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {hasKpis && widgets.kpis}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {gridWidgets.map((k) => widgets[k])}
      </div>
    </div>
  );
}
