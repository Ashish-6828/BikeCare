import React, { useEffect, useState } from 'react';
import { Wallet, Printer, Plus, Trash2, CheckCircle2, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, StatCard, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

export default function Payments() {
  const { shop } = useAuth();
  const [tab, setTab] = useState('receivables');
  const [data, setData] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [collectTarget, setCollectTarget] = useState(null);
  const [payForm, setPayForm] = useState({
    invoiceId: '',
    serviceJobId: '',
    amount: '',
    method: 'UPI',
    referenceNumber: '',
    dueDate: '',
    notes: '',
  });

  const [receiptModal, setReceiptModal] = useState(null);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    title: '',
    category: 'Utilities',
    amount: '',
    paymentMethod: 'CASH',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rec, exps] = await Promise.all([
        businessService.getReceivables(),
        businessService.getExpenses(),
      ]);
      setData(rec);
      setExpenses(exps);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCollectModal = (customer, doc = null) => {
    setCollectTarget(customer);
    setPayForm({
      invoiceId: doc?.type === 'invoice' ? doc.id : '',
      serviceJobId: doc?.type === 'service' ? doc.id : '',
      amount: doc ? Number(doc.pendingAmount) : Number(customer.outstandingBalance),
      method: 'UPI',
      referenceNumber: '',
      dueDate: '',
      notes: doc ? `Payment against ${doc.ref}` : 'Pending balance collection',
    });
  };

  const handleCollectPayment = async (e) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      const res = await businessService.collectPayment({
        customerId: collectTarget.id,
        invoiceId: payForm.invoiceId || null,
        serviceJobId: payForm.serviceJobId || null,
        amount: Number(payForm.amount),
        method: payForm.method,
        referenceNumber: payForm.referenceNumber || null,
        dueDate: payForm.dueDate || null,
        notes: payForm.notes,
      });
      toast.success(
        `Collected ${formatINR(payForm.amount)}. Remaining balance: ${formatINR(
          res.customer?.outstandingBalance || 0
        )}`
      );
      setCollectTarget(null);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReceipt = async (paymentId) => {
    try {
      const receipt = await businessService.getPaymentReceipt(paymentId);
      setReceiptModal(receipt);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await businessService.createExpense({
        ...expForm,
        amount: Number(expForm.amount),
      });
      toast.success('Expense recorded');
      setExpenseOpen(false);
      setExpForm({ title: '', category: 'Utilities', amount: '', paymentMethod: 'CASH', notes: '' });
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pending Payments & Expenses"
        description="Collect partial or full customer dues, print payment receipts & track workshop expenses"
        actions={
          <Button size="sm" variant="secondary" onClick={() => setExpenseOpen(true)}>
            <Plus className="h-4 w-4" />
            Record Shop Expense
          </Button>
        }
      />

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <StatCard
            label="Total Customer Receivables"
            value={formatINR(data.totalOutstanding)}
            subvalue={`${data.pendingCustomersCount} customers with pending dues`}
            icon={Wallet}
            tone="warning"
          />
          <StatCard
            label="Recent Receipts Recorded"
            value={data.payments.length}
            subvalue="Cash, UPI, Card & Bank Transfers"
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label="Recorded Operating Expenses"
            value={formatINR(totalExpenses)}
            subvalue={`${expenses.length} expense entries`}
            icon={ReceiptText}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={tab === 'receivables' ? 'primary' : 'secondary'}
          onClick={() => setTab('receivables')}
        >
          Customer Pending Dues ({data?.customersWithDues?.length || 0})
        </Button>
        <Button
          size="sm"
          variant={tab === 'history' ? 'primary' : 'secondary'}
          onClick={() => setTab('history')}
        >
          Payment Receipts ({data?.payments?.length || 0})
        </Button>
        <Button
          size="sm"
          variant={tab === 'expenses' ? 'primary' : 'secondary'}
          onClick={() => setTab('expenses')}
        >
          Shop Expenses ({expenses.length})
        </Button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tab === 'receivables' ? (
        <Card>
          <CardHeader>
            <CardTitle>Customer-wise Pending Balances</CardTitle>
          </CardHeader>
          {!data?.customersWithDues?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title="No pending customer balances"
              description="All invoices and service bills have been settled."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {data.customersWithDues.map((c) => (
                <div key={c.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">{c.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {c.phone} • Total Purchases: {formatINR(c.totalPurchases)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-[11px] text-[var(--text-muted)]">Total Due</p>
                        <p className="text-base font-bold text-amber-400 tabular-nums">
                          {formatINR(c.outstandingBalance)}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => openCollectModal(c)}>
                        Collect Payment
                      </Button>
                    </div>
                  </div>

                  {/* Pending Invoices & Service Jobs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {c.invoices?.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-mono font-semibold">{inv.invoiceNumber}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatDate(inv.invoiceDate)} • Paid {formatINR(inv.paidAmount)} /{' '}
                            {formatINR(inv.totalAmount)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            openCollectModal(c, {
                              type: 'invoice',
                              id: inv.id,
                              ref: inv.invoiceNumber,
                              pendingAmount: inv.pendingAmount,
                            })
                          }
                        >
                          Pay {formatINR(inv.pendingAmount)}
                        </Button>
                      </div>
                    ))}
                    {c.serviceJobs?.map((job) => (
                      <div
                        key={job.id}
                        className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-mono font-semibold">
                            {job.jobCardNumber} ({job.bike?.registrationNumber})
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatDate(job.serviceDate)} • Paid {formatINR(job.paidAmount)} /{' '}
                            {formatINR(job.totalBill)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            openCollectModal(c, {
                              type: 'service',
                              id: job.id,
                              ref: job.jobCardNumber,
                              pendingAmount: job.pendingAmount,
                            })
                          }
                        >
                          Pay {formatINR(job.pendingAmount)}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : tab === 'history' ? (
        <Card>
          <TableWrapper>
            <thead>
              <tr>
                <Th>Receipt #</Th>
                <Th>Customer</Th>
                <Th>Reference</Th>
                <Th>Method</Th>
                <Th>Date</Th>
                <Th className="text-right">Amount</Th>
                <Th className="text-right">Receipt</Th>
              </tr>
            </thead>
            <tbody>
              {data?.payments?.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td className="font-mono text-xs font-semibold">{p.receiptNumber}</Td>
                  <Td className="text-xs font-medium">{p.customer?.name || 'Walk-in'}</Td>
                  <Td className="text-xs text-[var(--text-secondary)]">
                    {p.invoice?.invoiceNumber || p.serviceJob?.jobCardNumber || 'Account Credit'}
                  </Td>
                  <Td>
                    <Badge tone="info">{p.method}</Badge>
                  </Td>
                  <Td className="text-xs">{formatDate(p.paymentDate)}</Td>
                  <Td className="text-right tabular-nums font-semibold text-emerald-400">
                    {formatINR(p.amount)}
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleViewReceipt(p.id)}>
                      <Printer className="h-3.5 w-3.5" />
                      Print
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        </Card>
      ) : (
        <Card>
          <TableWrapper>
            <thead>
              <tr>
                <Th>Expense Title</Th>
                <Th>Category</Th>
                <Th>Method</Th>
                <Th>Date</Th>
                <Th className="text-right">Amount</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((ex) => (
                <tr key={ex.id}>
                  <Td>
                    <p className="text-xs font-medium">{ex.title}</p>
                    {ex.notes && <p className="text-[11px] text-[var(--text-muted)]">{ex.notes}</p>}
                  </Td>
                  <Td>
                    <Badge tone="neutral">{ex.category}</Badge>
                  </Td>
                  <Td className="text-xs">{ex.paymentMethod}</Td>
                  <Td className="text-xs">{formatDate(ex.expenseDate)}</Td>
                  <Td className="text-right tabular-nums font-semibold text-red-400">
                    {formatINR(ex.amount)}
                  </Td>
                  <Td className="text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await businessService.deleteExpense(ex.id);
                        toast.success('Expense removed');
                        loadData();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-400" />
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        </Card>
      )}

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        title={`Collect Payment — ${collectTarget?.name || ''}`}
        subtitle={`Current Outstanding Balance: ${formatINR(collectTarget?.outstandingBalance)} (Partial payments preserve remaining balance)`}
      >
        <form onSubmit={handleCollectPayment} className="space-y-4">
          <div>
            <Label>Amount Received (₹) *</Label>
            <Input
              type="number"
              step="0.01"
              min="1"
              required
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Payment Method</Label>
              <Select
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </Select>
            </div>
            <div>
              <Label>Reference / Transaction ID</Label>
              <Input
                placeholder="UPI Ref / UTR"
                value={payForm.referenceNumber}
                onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Next Due Date (if partial payment)</Label>
            <Input
              type="date"
              value={payForm.dueDate}
              onChange={(e) => setPayForm({ ...payForm, dueDate: e.target.value })}
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Input
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCollectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Processing...' : 'Record Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Payment Receipt"
      >
        {receiptModal && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] space-y-2 text-xs">
              <div className="flex justify-between items-start border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="text-sm font-bold">{shop?.name || receiptModal.shop?.name}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{receiptModal.shop?.phone}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[var(--accent-color)]">
                    {receiptModal.receiptNumber}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {formatDate(receiptModal.paymentDate)}
                  </p>
                </div>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-[var(--text-secondary)]">Received From:</span>
                <span className="font-semibold">{receiptModal.customer?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Payment Method:</span>
                <span>{receiptModal.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Against Reference:</span>
                <span>
                  {receiptModal.invoice?.invoiceNumber ||
                    receiptModal.serviceJob?.jobCardNumber ||
                    'Account Balance'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold">
                <span>Amount Paid:</span>
                <span className="text-emerald-400">{formatINR(receiptModal.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <Button variant="secondary" onClick={() => setReceiptModal(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Expense Modal */}
      <Modal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        title="Record Shop Expense"
      >
        <form onSubmit={handleAddExpense} className="space-y-3.5">
          <div>
            <Label>Expense Title *</Label>
            <Input
              required
              placeholder="e.g. Workshop Electricity Bill"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category *</Label>
              <Select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              >
                <option value="Rent">Rent</option>
                <option value="Utilities">Utilities</option>
                <option value="Workshop Tools">Workshop Tools</option>
                <option value="Salaries">Salaries</option>
                <option value="Operations">Operations</option>
              </Select>
            </div>
            <div>
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                min="1"
                required
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Payment Method</Label>
            <Select
              value={expForm.paymentMethod}
              onChange={(e) => setExpForm({ ...expForm, paymentMethod: e.target.value })}
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CARD">Card</option>
            </Select>
          </div>
          <div>
            <Label>Notes</Label>
            <Input
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setExpenseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
