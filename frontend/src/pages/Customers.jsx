import React, { useEffect, useState, useMemo } from 'react';
import { Plus, Search, Users, FileText, Pencil, Trash2, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { inventoryService } from '../services/inventory.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal, Drawer } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });
  const [supplyItems, setSupplyItems] = useState([]);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');

  const [profile, setProfile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const [custs, prods] = await Promise.all([
        businessService.getCustomers({ search, balanceFilter }),
        inventoryService.getProducts(),
      ]);
      setCustomers(custs);
      setProducts(prods);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [balanceFilter]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({ name: '', phone: '', address: '', notes: '' });
    setSupplyItems([]);
    setPaidAmount('');
    setPaymentMethod('CASH');
    setModalOpen(true);
  };

  const openProfile = async (id) => {
    try {
      const data = await businessService.getCustomer(id);
      setProfile(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const addSupplyLine = () => {
    const first = products.find((p) => p.availableQty > 0) || products[0];
    if (!first) {
      toast.error('No oils/products in Store Stock yet');
      return;
    }
    setSupplyItems((prev) => [
      ...prev,
      {
        productId: first.id,
        quantity: 1,
        unitPrice: Number(first.sellingPrice),
      },
    ]);
  };

  const supplyTotal = useMemo(
    () =>
      Math.round(
        supplyItems.reduce(
          (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 0),
          0
        ) * 100
      ) / 100,
    [supplyItems]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await businessService.updateCustomer(editing.id, form);
        toast.success('Buyer / Retailer updated');
      } else {
        const buyer = await businessService.createCustomer(form);

        // If oils/items were selected ("kya kya le raha hai"), record supply bill right away
        if (supplyItems.length > 0) {
          const validItems = supplyItems.filter((it) => it.productId && Number(it.quantity) > 0);
          if (validItems.length > 0) {
            const paid = paidAmount === '' ? 0 : Math.min(Number(paidAmount), supplyTotal);
            await businessService.createInvoice({
              customerId: buyer.id,
              discountAmount: 0,
              gstRate: 0,
              paidAmount: paid,
              paymentMethod,
              notes: form.notes || 'Initial oil supply on buyer creation',
              items: validItems.map((it) => ({
                productId: it.productId,
                quantity: Number(it.quantity),
                unitPrice: Number(it.unitPrice),
              })),
            });
          }
        }
        toast.success('Buyer & supply record saved');
      }
      setModalOpen(false);
      loadCustomers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retailers & Wholesale Buyers"
        description="Add buyers, record what oils they are taking, payments received & pending baaki"
        actions={
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Buyer / Retailer
          </Button>
        }
      />

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadCustomers()}
              placeholder="Search by buyer / shop name or phone..."
              className="pl-9"
            />
          </div>
          <Button variant="secondary" onClick={loadCustomers}>
            Search
          </Button>
          <Select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value)}
            className="w-44"
          >
            <option value="all">All Buyers</option>
            <option value="pending">Pending Dues (Baaki)</option>
            <option value="clear">Settled Balance</option>
          </Select>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No buyers / retailers found"
            description="Add dealers, mechanics, or retail shops you supply engine oil to."
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Buyer / Shop Name</Th>
                <Th>Notes / Address</Th>
                <Th className="text-right">Total Supplied</Th>
                <Th className="text-right">Payment Received</Th>
                <Th className="text-right">Pending (Baaki)</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td>
                    <button
                      type="button"
                      onClick={() => openProfile(c.id)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">{c.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{c.phone}</p>
                    </button>
                  </Td>
                  <Td className="text-xs text-[var(--text-secondary)] max-w-[240px] truncate">
                    {c.notes || c.address || '—'}
                  </Td>
                  <Td className="text-right tabular-nums text-xs">
                    {formatINR(c.totalPurchases)}
                  </Td>
                  <Td className="text-right tabular-nums text-xs text-emerald-400">
                    {formatINR(c.totalPaid)}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {Number(c.outstandingBalance) > 0 ? (
                      <Badge tone="warning">{formatINR(c.outstandingBalance)}</Badge>
                    ) : (
                      <Badge tone="success">Clear</Badge>
                    )}
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => openProfile(c.id)}>
                        <FileText className="h-3.5 w-3.5" />
                        Details
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditing(c);
                          setForm({
                            name: c.name,
                            phone: c.phone,
                            address: c.address || '',
                            notes: c.notes || '',
                          });
                          setSupplyItems([]);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          if (!window.confirm(`Archive buyer "${c.name}"?`)) return;
                          try {
                            await businessService.deleteCustomer(c.id);
                            toast.success('Buyer archived');
                            loadCustomers();
                          } catch (err) {
                            toast.error(getApiErrorMessage(err));
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Add/Edit Buyer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Buyer / Retailer' : 'Add Buyer & Oil Supply'}
        subtitle={
          editing
            ? 'Update buyer contact details'
            : 'Enter buyer details and optionally add what oils they are taking right now'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Buyer / Shop Name *</Label>
              <Input
                required
                placeholder="e.g. Balaji Auto Spares"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone Number *</Label>
              <Input
                required
                placeholder="+91 98..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Market / Address</Label>
              <Input
                placeholder="e.g. Nana Peth, Pune"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Credit terms, delivery preference, or remarks..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          {!editing && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[var(--accent-color)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Kya Kya Le Raha Hai? (Oil Items – Optional)
                  </span>
                </div>
                <Button type="button" size="sm" variant="secondary" onClick={addSupplyLine}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Oil Item
                </Button>
              </div>

              {supplyItems.length > 0 && (
                <div className="space-y-2.5">
                  {supplyItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] items-end"
                    >
                      <div className="sm:col-span-6">
                        <Label>Select Oil / Product</Label>
                        <Select
                          value={it.productId}
                          onChange={(e) => {
                            const prod = products.find((p) => p.id === e.target.value);
                            setSupplyItems((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      productId: e.target.value,
                                      unitPrice: prod ? Number(prod.sellingPrice) : 0,
                                    }
                                  : row
                              )
                            );
                          }}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (Stock: {p.availableQty})
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Qty</Label>
                        <Input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) =>
                            setSupplyItems((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, quantity: e.target.value } : row
                              )
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Label>Rate (₹)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={it.unitPrice}
                          onChange={(e) =>
                            setSupplyItems((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, unitPrice: e.target.value } : row
                              )
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setSupplyItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </div>
                    </div>
                  ))}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    <div>
                      <Label>Total Bill</Label>
                      <p className="text-sm font-bold tabular-nums text-[var(--accent-color)] mt-1">
                        {formatINR(supplyTotal)}
                      </p>
                    </div>
                    <div>
                      <Label>Paid Now (₹) — blank = udhar</Label>
                      <Input
                        type="number"
                        min="0"
                        max={supplyTotal}
                        step="0.01"
                        placeholder="0"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Method</Label>
                      <Select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="CARD">Card</option>
                      </Select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Buyer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Buyer Profile, Supplied Items & Ledger Drawer */}
      <Drawer
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile?.name || 'Buyer Details'}
        subtitle={profile ? `${profile.phone} • ${profile.address || 'No address'}` : ''}
        width="max-w-2xl"
      >
        {profile && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Total Supplied</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(profile.totalPurchases)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Payment Received</p>
                <p className="text-sm font-bold tabular-nums text-emerald-400">
                  {formatINR(profile.totalPaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Pending (Baaki)</p>
                <p className="text-sm font-bold tabular-nums text-amber-400">
                  {formatINR(profile.outstandingBalance)}
                </p>
              </div>
            </div>

            {/* Supplied Oils Breakdown ("Kya Kya Liya") */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Kya Kya Liya (Supplied Oils & Bills)
              </h4>
              {!profile.invoices?.filter((i) => i.status === 'COMPLETED').length ? (
                <p className="text-xs text-[var(--text-muted)]">No oil supplies recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {profile.invoices
                    .filter((i) => i.status === 'COMPLETED')
                    .map((inv) => (
                      <div
                        key={inv.id}
                        className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-[var(--accent-color)]">
                            {inv.invoiceNumber} • {formatDate(inv.invoiceDate)}
                          </span>
                          <Badge
                            tone={
                              inv.paymentStatus === 'PAID'
                                ? 'success'
                                : inv.paymentStatus === 'PARTIAL'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {inv.paymentStatus} ({formatINR(inv.totalAmount)})
                          </Badge>
                        </div>
                        <div className="space-y-1">
                          {(inv.items || []).map((item, idx) => (
                            <div
                              key={item.id || idx}
                              className="flex justify-between text-xs text-[var(--text-secondary)]"
                            >
                              <span>
                                • {item.productName} × <strong>{item.quantity}</strong> (@{' '}
                                {formatINR(item.unitPrice)})
                              </span>
                              <span className="tabular-nums font-medium text-[var(--text-primary)]">
                                {formatINR(item.totalPrice)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Payment Ledger */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Payment & Account Ledger
              </h4>
              <div className="space-y-2">
                {profile.ledger?.filter((r) => r.type !== 'SERVICE').length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No transactions yet.</p>
                ) : (
                  profile.ledger
                    .filter((r) => r.type !== 'SERVICE')
                    .map((row) => (
                      <div
                        key={row.id}
                        className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-semibold">
                            {row.type === 'INVOICE' ? 'OIL SUPPLY' : row.type} • {row.reference}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatDate(row.date)} — {row.notes}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            row.type === 'PAYMENT' ? 'text-emerald-400' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {row.type === 'PAYMENT'
                            ? `-${formatINR(row.credit)}`
                            : `+${formatINR(row.debit)}`}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
