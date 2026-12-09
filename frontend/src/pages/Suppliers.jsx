import React, { useEffect, useState } from 'react';
import { Plus, Search, Truck, Wallet, FileText, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal, Drawer } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const emptySupplier = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  gstin: '',
  notes: '',
};

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptySupplier);

  const [profile, setProfile] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'BANK_TRANSFER',
    referenceNumber: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadSuppliers = async () => {
    setLoading(true);
    try {
      const data = await businessService.getSuppliers({ search });
      setSuppliers(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const openProfile = async (id) => {
    try {
      const data = await businessService.getSupplier(id);
      setProfile(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await businessService.updateSupplier(editing.id, form);
        toast.success('Supplier updated');
      } else {
        await businessService.createSupplier(form);
        toast.success('Supplier added');
      }
      setModalOpen(false);
      loadSuppliers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaySupplier = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setSubmitting(true);
    try {
      await businessService.paySupplier(payModal.id, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      toast.success('Supplier payment recorded');
      setPayModal(null);
      loadSuppliers();
      if (profile?.id === payModal.id) openProfile(payModal.id);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Oil Companies & Distributors"
        description="Manage oil companies, view total purchased, how much you paid & remaining baaki"
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setForm(emptySupplier);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Oil Company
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
              onKeyDown={(e) => e.key === 'Enter' && loadSuppliers()}
              placeholder="Search suppliers by name, contact, phone..."
              className="pl-9"
            />
          </div>
          <Button variant="secondary" onClick={loadSuppliers}>
            Search
          </Button>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={4} />
          </div>
        ) : suppliers.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No suppliers found"
            description="Add your distributors to create purchase orders and track payables."
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Oil Company</Th>
                <Th>Contact</Th>
                <Th className="text-right">Total Purchased</Th>
                <Th className="text-right">Paid to Company</Th>
                <Th className="text-right">Baaki Payable</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td>
                    <button
                      type="button"
                      onClick={() => openProfile(s.id)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">{s.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {s.gstin ? `GSTIN: ${s.gstin}` : s.address || '—'}
                      </p>
                    </button>
                  </Td>
                  <Td className="text-xs">
                    <p>{s.contactPerson || '—'}</p>
                    <p className="text-[var(--text-muted)]">{s.phone}</p>
                  </Td>
                  <Td className="text-right tabular-nums text-xs">
                    {formatINR(s.totalPurchased)}
                  </Td>
                  <Td className="text-right tabular-nums text-xs text-emerald-400">
                    {formatINR(s.totalPaid)}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {Number(s.outstandingBalance) > 0 ? (
                      <Badge tone="warning">{formatINR(s.outstandingBalance)}</Badge>
                    ) : (
                      <Badge tone="success">Settled</Badge>
                    )}
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => openProfile(s.id)}>
                        <FileText className="h-3.5 w-3.5" />
                        Ledger
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayModal(s);
                          setPayForm({
                            amount: Number(s.outstandingBalance) || '',
                            method: 'BANK_TRANSFER',
                            referenceNumber: '',
                            notes: '',
                          });
                        }}
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        Pay
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditing(s);
                          setForm({
                            name: s.name,
                            contactPerson: s.contactPerson || '',
                            phone: s.phone,
                            email: s.email || '',
                            address: s.address || '',
                            gstin: s.gstin || '',
                            notes: s.notes || '',
                          });
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          if (!window.confirm(`Archive ${s.name}?`)) return;
                          await businessService.deleteSupplier(s.id);
                          toast.success('Supplier archived');
                          loadSuppliers();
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

      {/* Add/Edit Supplier Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add New Supplier'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <Label>Supplier / Agency Name *</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Contact Person</Label>
              <Input
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone *</Label>
              <Input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label>GSTIN</Label>
              <Input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Address</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Supplier'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pay Supplier Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={`Record Payment to ${payModal?.name || ''}`}
        subtitle={`Current Payable Balance: ${formatINR(payModal?.outstandingBalance)}`}
      >
        <form onSubmit={handlePaySupplier} className="space-y-4">
          <div>
            <Label>Amount (₹) *</Label>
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
              <Label>Method</Label>
              <Select
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
              >
                <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
            <div>
              <Label>Reference / UTR</Label>
              <Input
                value={payForm.referenceNumber}
                onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Input
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayModal(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Recording...' : 'Record Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Supplier Profile & Ledger Drawer */}
      <Drawer
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile?.name || 'Supplier Ledger'}
        subtitle={profile ? `${profile.phone} • GSTIN: ${profile.gstin || 'N/A'}` : ''}
        width="max-w-2xl"
      >
        {profile && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Purchased</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(profile.totalPurchased)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Paid</p>
                <p className="text-sm font-bold tabular-nums text-emerald-400">
                  {formatINR(profile.totalPaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Outstanding</p>
                <p className="text-sm font-bold tabular-nums text-amber-400">
                  {formatINR(profile.outstandingBalance)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Supplier Ledger
              </h4>
              <div className="space-y-2">
                {profile.ledger?.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No ledger entries yet.</p>
                ) : (
                  profile.ledger.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-semibold">
                          {entry.type} • {entry.reference}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {formatDate(entry.date)} — {entry.notes}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          entry.type === 'PAYMENT' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {entry.type === 'PAYMENT'
                          ? `-${formatINR(entry.debit)}`
                          : `+${formatINR(entry.credit)}`}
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
