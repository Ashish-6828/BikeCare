import React, { useEffect, useState } from 'react';
import { BarChart3, Download, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate, downloadCsv, generateReportPdf } from '../utils/formatters';
import { PageHeader, StatCard, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const reportTypes = [
  { value: 'profit-loss', label: 'Profit & Loss Statement' },
  { value: 'daily-sales', label: 'Daily Sales Report' },
  { value: 'weekly-sales', label: 'Weekly Sales Report' },
  { value: 'monthly-sales', label: 'Monthly Sales Report' },
  { value: 'yearly-revenue', label: 'Yearly Revenue Report' },
  { value: 'stock', label: 'Full Stock Valuation Report' },
  { value: 'low-stock', label: 'Low-Stock & Reorder Report' },
  { value: 'customer-outstanding', label: 'Customer Outstanding Report' },
  { value: 'supplier-outstanding', label: 'Supplier Outstanding Report' },
  { value: 'purchases', label: 'Purchase Orders Report' },
  { value: 'services', label: 'Bike Services Report' },
];

export default function Reports() {
  const [type, setType] = useState('profit-loss');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    setLoading(true);
    try {
      const data = await businessService.getReport({ type, startDate, endDate });
      setReport(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [type]);

  const handleExportCsv = () => {
    if (!report) return;
    if (report.summary) {
      downloadCsv(`motodesk-${type}.csv`, [report.summary]);
    } else if (report.rows?.length) {
      downloadCsv(`motodesk-${type}.csv`, report.rows);
    } else {
      toast.error('No rows to export');
    }
  };

  const handleExportPdf = () => {
    if (!report) return;
    const title = reportTypes.find((r) => r.value === type)?.label || 'Report';
    if (report.summary) {
      const cols = ['Metric', 'Amount'];
      const rows = Object.entries(report.summary).map(([k, v]) => [k, String(v)]);
      generateReportPdf(title, cols, rows);
    } else if (report.rows?.length) {
      const cols = Object.keys(report.rows[0]);
      const rows = report.rows.map((r) => cols.map((c) => String(r[c] ?? '')));
      generateReportPdf(title, cols, rows);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Business Analytics"
        description="Financial P&L (distinguishing Gross Revenue vs Net Profit), sales trends & exports"
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button size="sm" onClick={handleExportPdf}>
              <FileDown className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-end">
          <div className="flex-1 w-full">
            <Label>Report Type</Label>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {reportTypes.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full md:w-44">
            <Label>From Date</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="w-full md:w-44">
            <Label>To Date</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <Button onClick={loadReport}>Run Report</Button>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : report?.type === 'profit-loss' && report.summary ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard
              label="Gross Revenue (incl. GST)"
              value={formatINR(report.summary.grossRevenue)}
              subvalue={`GST Collected: ${formatINR(report.summary.totalGstCollected)}`}
              icon={BarChart3}
              tone="info"
            />
            <StatCard
              label="Net Revenue (excl. GST)"
              value={formatINR(report.summary.netRevenueExclGst)}
              subvalue={`Discounts: ${formatINR(report.summary.totalDiscounts)}`}
            />
            <StatCard
              label="Cost of Goods Sold (COGS)"
              value={formatINR(report.summary.costOfGoodsSold)}
              subvalue={`Gross Profit: ${formatINR(report.summary.grossProfit)}`}
              tone="warning"
            />
            <StatCard
              label="Actual Net Profit"
              value={formatINR(report.summary.netProfit)}
              subvalue={`Margin: ${report.summary.profitMarginPct}% (after ${formatINR(
                report.summary.operatingExpenses
              )} expenses)`}
              tone={report.summary.netProfit >= 0 ? 'success' : 'danger'}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Profit & Loss Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {[
                ['Counter Parts & Oil Sales (incl. GST)', report.summary.partsGrossBilled],
                ['Bike Service & Labour Bills (incl. GST)', report.summary.serviceGrossBilled],
                ['Total Gross Billed Revenue', report.summary.grossRevenue, true],
                ['Less: GST Collected (Payable to Govt)', -report.summary.totalGstCollected],
                ['Net Sales Revenue (excl. GST & Discounts)', report.summary.netRevenueExclGst, true],
                ['Less: Purchase Cost of Sold Parts (COGS)', -report.summary.costOfGoodsSold],
                ['Gross Trading Profit', report.summary.grossProfit, true],
                ['Less: Workshop Operating Expenses', -report.summary.operatingExpenses],
                ['Actual Net Profit', report.summary.netProfit, true, true],
              ].map(([label, val, bold, highlight], idx) => (
                <div
                  key={idx}
                  className={`flex justify-between py-2 border-b border-[var(--border-subtle)] ${
                    bold ? 'font-semibold' : ''
                  } ${highlight ? 'text-base text-emerald-400' : ''}`}
                >
                  <span>{label}</span>
                  <span className="tabular-nums">{formatINR(val, true)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {reportTypes.find((r) => r.value === type)?.label} ({report?.rows?.length || 0} rows)
            </CardTitle>
          </CardHeader>
          {!report?.rows?.length ? (
            <CardContent>
              <p className="text-xs text-[var(--text-muted)]">
                No records found for this report and date range.
              </p>
            </CardContent>
          ) : (
            <TableWrapper>
              <thead>
                <tr>
                  {Object.keys(report.rows[0])
                    .filter((k) => k !== 'id')
                    .map((col) => (
                      <Th key={col}>{col.replace(/([A-Z])/g, ' $1')}</Th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-[var(--bg-hover)]/50">
                    {Object.entries(row)
                      .filter(([k]) => k !== 'id')
                      .map(([k, v]) => (
                        <Td key={k} className="text-xs tabular-nums">
                          {k.toLowerCase().includes('date')
                            ? formatDate(v)
                            : typeof v === 'number' &&
                              /(amount|revenue|profit|price|value|balance|paid|purchased|bill|total|gst|cogs|discount)/i.test(
                                k
                              ) &&
                              !/(count|qty|units|level)/i.test(k)
                            ? formatINR(v, true)
                            : String(v ?? '—')}
                        </Td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </TableWrapper>
          )}
        </Card>
      )}
    </div>
  );
}
