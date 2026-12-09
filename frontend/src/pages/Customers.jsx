import React, { useEffect, useState } from 'react';
import { Plus, Search, Users, FileText, Pencil, Trash2 } from 'lucide-react';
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

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
  });

  const [profile, setProfile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const data = await businessService.getCustomers({ search, balanceFilter });
      setCustomers(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [balanceFilter]);

  const openProfile = async (id) => {
    try {
      const data = await businessService.getCustomer(id);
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
        await businessService.updateCustomer(editing.id, form);
        toast.success('Buyer / Retailer updated');
      } else {
        await businessService.createCustomer(form);
        toast.success('Buyer / Retailer added');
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
        description="Track shops & dealers you supply oil to, payments received & pending balances"
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', phone: '', email: '', address: '', notes: '' });
              setModalOpen(true);
            }}
          >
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
                <Th>Location / Address</Th>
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
                  <Td className="text-xs text-[var(--text-secondary)]">
                    {c.address || '—'}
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
                        Ledger
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditing(c);
                          setForm({
                            name: c.name,
                            phone: c.phone,
                            email: c.email || '',
                            address: c.address || '',
                            notes: c.notes || '',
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
        title={editing ? 'Edit Buyer / Retailer' : 'Add Buyer / Retailer'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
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
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label>City / Market Address</Label>
              <Input
                placeholder="e.g. Nana Peth, Pune"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Notes / Credit Terms</Label>
            <Textarea
              placeholder="Optional credit limit or route notes..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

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

      {/* Buyer Profile & Ledger Drawer */}
      <Drawer
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile?.name || 'Buyer Ledger'}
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

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Supply & Payment Ledger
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
