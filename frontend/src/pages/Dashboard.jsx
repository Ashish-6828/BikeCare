import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Boxes,
  IndianRupee,
  TrendingUp,
  Wallet,
  Truck,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ReceiptIndianRupee,
  RefreshCw,
  ShoppingCart,
  Building2,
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

const poStatusTone = {
  ORDERED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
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
        <PageHeader title="Wholesale Oil Overview" description="Loading real-time metrics..." />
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
    'incomingOrders',
    'companyPayables',
    'pendingPayments',
    'salesOverview',
    'monthlyRevenue',
    'topProducts',
    'recentTransactions',
    'recentCustomers',
  ];
  const savedOrder = Array.isArray(settings?.widgetOrder) && settings.widgetOrder.length
    ? settings.widgetOrder.filter((k) => k !== 'recentServices')
    : defaultOrder;

  // Ensure new wholesale widgets always appear even if user had old widgetOrder saved
  const order = [...savedOrder];
  for (const key of defaultOrder) {
    if (!order.includes(key)) order.push(key);
  }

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
        {/* Quick Wholesale Workflow Bar */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--text-secondary)] mr-1">Quick Flow:</span>
          <Button size="sm" variant="secondary" onClick={() => navigate('/purchases')}>
            1. Order from Company
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/inventory')}>
            2. Store Oil Stock
          </Button>
          <Button size="sm" onClick={() => navigate('/sales')}>
            3. Supply Oil & Bill
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/payments')}>
            4. Collect Buyer Payment
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/suppliers')}>
            5. Pay Company
          </Button>
        </div>

        {(kpis.outOfStockCount > 0 || kpis.lowStockCount > 0) && (
          <div className="rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                <strong>{kpis.outOfStockCount}</strong> out-of-stock and{' '}
                <strong>{kpis.lowStockCount}</strong> low-stock oils need reorder (including{' '}
                {data.outOfStockProducts[0]?.name || data.lowStockAlerts[0]?.name}).
              </span>
            </div>
            <Button size="sm" variant="secondary" onClick={() => navigate('/purchases')}>
              Order from Company
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            label="Oil Stock in Store"
            value={`${kpis.totalAvailableInventory.toLocaleString('en-IN')} units`}
            subvalue={`Stock Cost Value: ${formatINR(kpis.totalInventoryValue)}`}
            icon={Boxes}
            tone="accent"
            onClick={() => navigate('/inventory')}
          />
          <StatCard
            label="Today's Oil Supply"
            value={formatINR(kpis.todaySales)}
            subvalue={`${kpis.todaySupplyInvoices || 0} supply bills today`}
            icon={ReceiptIndianRupee}
            tone="info"
            onClick={() => navigate('/sales')}
          />
          <StatCard
            label="Buyer Payments Received"
            value={formatINR(kpis.totalCollectedFromBuyers)}
            subvalue={`Out of ${formatINR(kpis.totalSuppliedAllTime)} supplied`}
            icon={CheckCircle2}
            tone="success"
            onClick={() => navigate('/payments')}
          />
          <StatCard
            label="Buyer Payment Pending (Baaki)"
            value={formatINR(kpis.pendingCustomerPayments)}
            subvalue={`${data.pendingPaymentsOverview.length} buyers with dues`}
            icon={Wallet}
            tone="warning"
            onClick={() => navigate('/payments')}
          />

          <StatCard
            label="Incoming Oil from Company"
            value={`${kpis.incomingSupplierStockUnits} units`}
            subvalue={`${kpis.openPurchaseOrdersCount || 0} open POs • ${formatINR(
              kpis.incomingSupplierStockValue
            )}`}
            icon={ShoppingCart}
            tone="info"
            onClick={() => navigate('/purchases')}
          />
          <StatCard
            label="Paid to Companies"
            value={formatINR(kpis.companyTotalPaid)}
            subvalue={`Company Baaki Payable: ${formatINR(kpis.companyPendingPayable)}`}
            icon={Building2}
            tone="success"
            onClick={() => navigate('/suppliers')}
          />
          <StatCard
            label="Monthly Oil Supply"
            value={formatINR(kpis.monthlyRevenue)}
            subvalue={`Net excl. GST: ${formatINR(kpis.monthlyNetRevenue)}`}
            icon={IndianRupee}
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
        </div>
      </div>
    ),

    incomingOrders: (
      <Card key="incomingOrders">
        <CardHeader>
          <div>
            <CardTitle>Incoming Oil from Companies</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">
              Stock aane wala hai ({kpis.incomingSupplierStockUnits} units pending)
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => navigate('/purchases')}>
            Receive <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {!data.incomingPurchaseOrders?.length ? (
            <p className="text-xs text-[var(--text-muted)]">
              No pending incoming oil shipments right now.
            </p>
          ) : (
            data.incomingPurchaseOrders.map((po) => (
              <div
                key={po.id}
                className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {po.poNumber} — {po.company}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      ETA: {formatDate(po.expectedDeliveryDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge tone={poStatusTone[po.status] || 'info'}>
                      {po.pendingUnits} units aane wale
                    </Badge>
                    <p className="text-[11px] font-semibold tabular-nums mt-0.5">
                      {formatINR(po.pendingValue)}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {po.pendingItems.map((it) => `${it.name} (${it.pendingQty})`).join(', ')}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    companyPayables: (
      <Card key="companyPayables">
        <CardHeader>
          <div>
            <CardTitle>Company Payments (Paid vs Baaki)</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">
              Total Paid: {formatINR(kpis.companyTotalPaid)} • Baaki: {formatINR(kpis.companyPendingPayable)}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => navigate('/suppliers')}>
            Pay <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {!data.companyPayablesOverview?.length ? (
            <p className="text-xs text-[var(--text-muted)]">No oil companies added yet.</p>
          ) : (
            data.companyPayablesOverview.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 border-[var(--border-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {s.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Paid: <span className="text-emerald-400">{formatINR(s.totalPaid)}</span> /{' '}
                    {formatINR(s.totalPurchased)}
                  </p>
                </div>
                {s.outstandingBalance > 0 ? (
                  <Badge tone="warning" className="tabular-nums">
                    Baaki: {formatINR(s.outstandingBalance)}
                  </Badge>
                ) : (
                  <Badge tone="success">Settled</Badge>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    ),

    pendingPayments: (
      <Card key="pendingPayments">
        <CardHeader>
          <div>
            <CardTitle>Buyers Pending Payment (Baaki)</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">
              Received: {formatINR(kpis.totalCollectedFromBuyers)} • Due: {formatINR(kpis.pendingCustomerPayments)}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => navigate('/payments')}>
            Collect <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.pendingPaymentsOverview.length === 0 ? (
            <p className="text-xs text-emerald-400">All buyer accounts are settled!</p>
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
                    {c.phone} • Paid {formatINR(c.totalPaid)}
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

    salesOverview: (
      <Card key="salesOverview">
        <CardHeader>
          <div>
            <CardTitle>Oil Supply & Profit Overview (14 Days)</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">Daily supply billing vs gross margin</p>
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
                name="Supply"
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
            <CardTitle>Monthly Supply Revenue, Expenses & Profit</CardTitle>
            <p className="text-xs text-[var(--text-muted)]">6-month wholesale performance</p>
          </div>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlyRevenueChart}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="month" stroke={axisStroke} fontSize={11} />
              <YAxis stroke={axisStroke} fontSize={11} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" name="Supply Revenue" fill={accentColor} radius={[4, 4, 0, 0]} />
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
          <CardTitle>Top-Selling Oils & Products</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/inventory')}>
            Store Stock <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.topSellingProducts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No oil sales recorded yet.</p>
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
                  <p className="text-[11px] text-[var(--text-muted)]">{p.unitsSold} units supplied</p>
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
          <CardTitle>Recent Payments Received</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => navigate('/payments')}>
            All Payments <ArrowUpRight className="h-3.5 w-3.5" />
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
                    {tx.customer?.name || 'Walk-in Buyer'} • {tx.receiptNumber}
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

    recentCustomers: (
      <Card key="recentCustomers">
        <CardHeader>
          <CardTitle>Recent Retailers / Buyers</CardTitle>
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
                  {c.phone} {c.address ? `• ${c.address}` : ''}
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

  const visibleOrdered = order.filter((k) => isVisible(k) && widgets[k]);
  const hasKpis = visibleOrdered.includes('kpis');
  const gridWidgets = visibleOrdered.filter((k) => k !== 'kpis');

  return (
    <div className="space-y-6">
      <PageHeader
        title={settings?.dashboardTitle || 'Wholesale Oil Overview'}
        description="Store oil stock, wholesale supply, buyer payments & incoming company orders"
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
