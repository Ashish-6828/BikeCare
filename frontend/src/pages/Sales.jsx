import React, { useEffect, useState, useMemo } from 'react';
import {
  Plus,
  Search,
  ReceiptIndianRupee,
  Printer,
  FileDown,
  Trash2,
  XCircle,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { inventoryService } from '../services/inventory.service';
import { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDate, generateInvoicePdf } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const payStatusTone = {
  PAID: 'success',
  PARTIAL: 'warning',
  UNPAID: 'danger',
};

export default function Sales() {
  const { shop, settings } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [gstRate, setGstRate] = useState(Number(settings?.gstDefaultRate ?? 18));
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);

  const [previewInvoice, setPreviewInvoice] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invs, prods, custs] = await Promise.all([
        businessService.getInvoices({ search }),
        inventoryService.getProducts(),
        businessService.getCustomers(),
      ]);
      setInvoices(invs);
      setProducts(prods);
      setCustomers(custs);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const addToCart = (prod) => {
    if (prod.availableQty <= 0 && !settings?.allowNegativeStock) {
      toast.error(`${prod.name} is out of stock!`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === prod.id);
      if (existing) {
        return prev.map((c) =>
          c.productId === prod.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          availableQty: prod.availableQty,
          unitPrice: Number(prod.sellingPrice),
          quantity: 1,
        },
      ];
    });
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
    const gstAmount = (subtotal * Number(gstRate || 0)) / 100;
    const grandTotal = Math.max(0, subtotal + gstAmount - Number(discountAmount || 0));
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      gstAmount: Math.round(gstAmount * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  }, [cart, gstRate, discountAmount]);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Add at least one product to generate an invoice');
      return;
    }
    const finalPaid = paidAmount === '' ? totals.grandTotal : Number(paidAmount);
    if (!customerId && finalPaid < totals.grandTotal) {
      toast.error('Please select a customer for credit or partial-payment sales');
      return;
    }

    setSubmitting(true);
    try {
      const inv = await businessService.createInvoice({
        customerId: customerId || null,
        discountAmount: Number(discountAmount || 0),
        gstRate: Number(gstRate),
        paidAmount: finalPaid,
        paymentMethod,
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: Number(c.quantity),
          unitPrice: Number(c.unitPrice),
        })),
      });
      toast.success(`Invoice ${inv.invoiceNumber} created & stock deducted`);
      setCreateOpen(false);
      setCart([]);
      setDiscountAmount(0);
      setPaidAmount('');
      loadData();
      const full = await businessService.getInvoice(inv.id);
      setPreviewInvoice(full);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openInvoicePreview = async (id) => {
    try {
      const full = await businessService.getInvoice(id);
      setPreviewInvoice(full);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleCancelInvoice = async (inv) => {
    if (!window.confirm(`Cancel ${inv.invoiceNumber} and restore stock to inventory?`)) return;
    try {
      await businessService.cancelInvoice(inv.id);
      toast.success('Invoice cancelled and stock restored');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Oil Supply & Billing"
        description="Dispatch engine oil to retailers & workshops, track payment received vs baaki & download PDF"
        actions={
          <Button
            size="sm"
            onClick={() => {
              setCart([]);
              setCustomerId('');
              setDiscountAmount(0);
              setPaidAmount('');
              setGstRate(Number(settings?.gstDefaultRate ?? 18));
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Supply Bill
          </Button>
        }
      />

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] flex gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData()}
              placeholder="Search by invoice #, customer name or phone..."
              className="pl-9"
            />
          </div>
          <Button variant="secondary" onClick={loadData}>
            Search
          </Button>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={ReceiptIndianRupee}
            title="No sales invoices yet"
            description="Generate your first spare parts or Hero engine oil invoice."
            action={<Button onClick={() => setCreateOpen(true)}>Create First Invoice</Button>}
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Invoice #</Th>
                <Th>Customer</Th>
                <Th>Date</Th>
                <Th className="text-right">Total</Th>
                <Th className="text-right">Paid / Due</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td>
                    <p className="font-mono text-xs font-semibold">{inv.invoiceNumber}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {inv.items?.length || 0} item(s)
                    </p>
                  </Td>
                  <Td className="text-xs font-medium">
                    {inv.customer?.name || 'Walk-in Customer'}
                    {inv.customer?.phone && (
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        {inv.customer.phone}
                      </span>
                    )}
                  </Td>
                  <Td className="text-xs">{formatDate(inv.invoiceDate)}</Td>
                  <Td className="text-right tabular-nums font-semibold">
                    {formatINR(inv.totalAmount)}
                  </Td>
                  <Td className="text-right tabular-nums text-xs">
                    <span className="text-emerald-400">{formatINR(inv.paidAmount)}</span>
                    {Number(inv.pendingAmount) > 0 && (
                      <span className="block text-amber-400">
                        Due: {formatINR(inv.pendingAmount)}
                      </span>
                    )}
                  </Td>
                  <Td>
                    {inv.status === 'CANCELLED' ? (
                      <Badge tone="danger">Cancelled</Badge>
                    ) : (
                      <Badge tone={payStatusTone[inv.paymentStatus] || 'neutral'}>
                        {inv.paymentStatus}
                      </Badge>
                    )}
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openInvoicePreview(inv.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Download PDF"
                        onClick={async () => {
                          const full = await businessService.getInvoice(inv.id);
                          generateInvoicePdf(full, shop);
                        }}
                      >
                        <FileDown className="h-4 w-4 text-[var(--accent-color)]" />
                      </Button>
                      {inv.status !== 'CANCELLED' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Cancel & Restore Stock"
                          onClick={() => handleCancelInvoice(inv)}
                        >
                          <XCircle className="h-4 w-4 text-red-400" />
                        </Button>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Sales Invoice"
        subtitle="Select products, configure GST/discount, and deduct stock automatically"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleCreateInvoice} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Product picker */}
          <div className="lg:col-span-6 space-y-3">
            <Label>Search & Tap Products to Add</Label>
            <Input
              placeholder="Type Hero oil, brake, plug, SKU..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-color)]/50 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{p.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {p.sku} • Stock: {p.availableQty} {p.unit}
                    </p>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[var(--accent-color)] shrink-0">
                    {formatINR(p.sellingPrice)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Cart & Billing Summary */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <Label>Retailer / Buyer (required for credit / partial payment)</Label>
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Cash / Direct Counter Buyer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center border border-dashed border-[var(--border-subtle)] rounded-xl">
                  Tap products on the left to add items
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatINR(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min="1"
                        max={settings?.allowNegativeStock ? undefined : item.availableQty}
                        className="w-16 h-8 text-center"
                        value={item.quantity}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.productId === item.productId
                                ? { ...c, quantity: Math.max(1, Number(e.target.value)) }
                                : c
                            )
                          )
                        }
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setCart((prev) => prev.filter((c) => c.productId !== item.productId))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>GST Rate (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                />
              </div>
              <div>
                <Label>Discount (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                />
              </div>
              <div>
                <Label>Paid Amount (₹) — blank = full</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={String(totals.grandTotal)}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                />
              </div>
              <div>
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </Select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Subtotal</span>
                <span className="tabular-nums">{formatINR(totals.subtotal, true)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">GST ({gstRate}%)</span>
                <span className="tabular-nums">{formatINR(totals.gstAmount, true)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-[var(--border-subtle)]">
                <span>Grand Total</span>
                <span className="text-[var(--accent-color)] tabular-nums">
                  {formatINR(totals.grandTotal, true)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Generating...' : 'Generate Invoice'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Invoice Preview / Print / PDF Modal */}
      <Modal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={`Invoice ${previewInvoice?.invoiceNumber || ''}`}
        maxWidth="max-w-2xl"
      >
        {previewInvoice && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] space-y-4 text-xs">
              <div className="flex justify-between items-start border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="text-sm font-bold">{shop?.name}</p>
                  <p className="text-[var(--text-muted)]">{shop?.address}</p>
                  <p className="text-[var(--text-muted)]">
                    {shop?.phone} {shop?.gstin ? `• GSTIN: ${shop.gstin}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[var(--accent-color)]">
                    {previewInvoice.invoiceNumber}
                  </p>
                  <p className="text-[var(--text-muted)]">
                    Date: {formatDate(previewInvoice.invoiceDate)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[var(--text-muted)]">Billed To:</p>
                <p className="font-semibold text-sm">
                  {previewInvoice.customer?.name || 'Walk-in Customer'}
                </p>
                {previewInvoice.customer?.phone && <p>{previewInvoice.customer.phone}</p>}
              </div>

              <TableWrapper>
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th className="text-right">Qty</Th>
                    <Th className="text-right">Rate</Th>
                    <Th className="text-right">GST</Th>
                    <Th className="text-right">Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {previewInvoice.items?.map((it) => (
                    <tr key={it.id}>
                      <Td className="text-xs">{it.productName}</Td>
                      <Td className="text-right tabular-nums text-xs">{it.quantity}</Td>
                      <Td className="text-right tabular-nums text-xs">
                        {formatINR(it.unitPrice)}
                      </Td>
                      <Td className="text-right tabular-nums text-xs">
                        {formatINR(it.gstAmount, true)}
                      </Td>
                      <Td className="text-right tabular-nums text-xs font-semibold">
                        {formatINR(it.totalPrice, true)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrapper>

              <div className="space-y-1 text-right pt-2 border-t border-[var(--border-subtle)]">
                <p>Subtotal: {formatINR(previewInvoice.subtotal, true)}</p>
                <p>GST: {formatINR(previewInvoice.gstAmount, true)}</p>
                <p>Discount: {formatINR(previewInvoice.discountAmount, true)}</p>
                <p className="text-sm font-bold text-[var(--accent-color)]">
                  Total: {formatINR(previewInvoice.totalAmount, true)}
                </p>
                <p className="text-[var(--text-secondary)]">
                  Paid: {formatINR(previewInvoice.paidAmount, true)} | Pending:{' '}
                  {formatINR(previewInvoice.pendingAmount, true)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print
              </Button>
              <Button onClick={() => generateInvoicePdf(previewInvoice, shop)}>
                <FileDown className="h-4 w-4" />
                Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
