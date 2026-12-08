import React, { useEffect, useState } from 'react';
import { Plus, Search, Users, Bike, FileText, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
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
    bikeBrand: 'Hero',
    bikeModel: 'Splendor Plus',
    registrationNumber: '',
  });

  const [profile, setProfile] = useState(null);
  const [addBikeOpen, setAddBikeOpen] = useState(false);
  const [bikeForm, setBikeForm] = useState({
    brand: 'Hero',
    model: '',
    registrationNumber: '',
    year: '',
    color: '',
  });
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
        await businessService.updateCustomer(editing.id, {
          name: form.name,
          phone: form.phone,
          email: form.email,
          address: form.address,
        });
        toast.success('Customer updated');
      } else {
        await businessService.createCustomer({
          name: form.name,
          phone: form.phone,
          email: form.email,
          address: form.address,
          bike: form.registrationNumber
            ? {
                brand: form.bikeBrand,
                model: form.bikeModel,
                registrationNumber: form.registrationNumber,
              }
            : undefined,
        });
        toast.success('Customer added');
      }
      setModalOpen(false);
      loadCustomers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBike = async (e) => {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    try {
      await businessService.addBike(profile.id, {
        ...bikeForm,
        year: bikeForm.year ? Number(bikeForm.year) : null,
      });
      toast.success('Bike registered to customer');
      setAddBikeOpen(false);
      setBikeForm({ brand: 'Hero', model: '', registrationNumber: '', year: '', color: '' });
      openProfile(profile.id);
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
        title="Customers & Vehicles"
        description="Manage bike owners, vehicle registrations, customer ledgers & service history"
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setForm({
                name: '',
                phone: '',
                email: '',
                address: '',
                bikeBrand: 'Hero',
                bikeModel: 'Splendor Plus',
                registrationNumber: '',
              });
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Customer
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
              placeholder="Search by customer name, phone, or bike registration (e.g. MH-12)..."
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
            <option value="all">All Customers</option>
            <option value="pending">Pending Dues</option>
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
            title="No customers found"
            description="Register customers and their bikes to track service jobs and credit balances."
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Customer</Th>
                <Th>Registered Bikes</Th>
                <Th className="text-right">Total Billed</Th>
                <Th className="text-right">Total Paid</Th>
                <Th className="text-right">Outstanding</Th>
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
                  <Td>
                    {c.bikes?.length ? (
                      <div className="space-y-1">
                        {c.bikes.map((b) => (
                          <div key={b.id} className="flex items-center gap-1.5 text-xs">
                            <Bike className="h-3.5 w-3.5 text-[var(--accent-color)]" />
                            <span>
                              {b.brand} {b.model}
                            </span>
                            <Badge tone="neutral">{b.registrationNumber}</Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">No bike added</span>
                    )}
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
                        Profile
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
                            bikeBrand: '',
                            bikeModel: '',
                            registrationNumber: '',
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
                          if (!window.confirm(`Archive customer "${c.name}"?`)) return;
                          try {
                            await businessService.deleteCustomer(c.id);
                            toast.success('Customer archived');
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

      {/* Add/Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'Add New Customer & Bike'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Customer Name *</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone Number *</Label>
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
              <Label>Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          {!editing && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Primary Bike Details (Optional)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Bike Brand</Label>
                  <Input
                    value={form.bikeBrand}
                    onChange={(e) => setForm({ ...form, bikeBrand: e.target.value })}
                    placeholder="Hero / Honda"
                  />
                </div>
                <div>
                  <Label>Bike Model</Label>
                  <Input
                    value={form.bikeModel}
                    onChange={(e) => setForm({ ...form, bikeModel: e.target.value })}
                    placeholder="Splendor Plus"
                  />
                </div>
                <div>
                  <Label>Reg. Number</Label>
                  <Input
                    value={form.registrationNumber}
                    onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                    placeholder="MH-12-AB-1234"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile Drawer */}
      <Drawer
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile?.name || 'Customer Profile'}
        subtitle={profile ? `${profile.phone} • ${profile.address || 'No address'}` : ''}
        width="max-w-2xl"
      >
        {profile && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Total Purchases</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(profile.totalPurchases)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Total Paid</p>
                <p className="text-sm font-bold tabular-nums text-emerald-400">
                  {formatINR(profile.totalPaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Pending Balance</p>
                <p className="text-sm font-bold tabular-nums text-amber-400">
                  {formatINR(profile.outstandingBalance)}
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Vehicles ({profile.bikes?.length || 0})
                </h4>
                <Button size="sm" variant="secondary" onClick={() => setAddBikeOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Bike
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {profile.bikes?.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                  >
                    <p className="text-xs font-semibold">
                      {b.brand} {b.model}
                    </p>
                    <p className="text-xs text-[var(--accent-color)] font-mono mt-0.5">
                      {b.registrationNumber}
                    </p>
                    {b.year && (
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        Year {b.year} {b.color ? `• ${b.color}` : ''}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Customer Ledger & Payment History
              </h4>
              <div className="space-y-2">
                {profile.ledger?.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No transactions yet.</p>
                ) : (
                  profile.ledger.map((row) => (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold">
                          {row.type} • {row.reference}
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

      {/* Add Bike Modal */}
      <Modal
        open={addBikeOpen}
        onClose={() => setAddBikeOpen(false)}
        title="Register Additional Bike"
      >
        <form onSubmit={handleAddBike} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Brand *</Label>
              <Input
                required
                value={bikeForm.brand}
                onChange={(e) => setBikeForm({ ...bikeForm, brand: e.target.value })}
              />
            </div>
            <div>
              <Label>Model *</Label>
              <Input
                required
                value={bikeForm.model}
                onChange={(e) => setBikeForm({ ...bikeForm, model: e.target.value })}
              />
            </div>
            <div>
              <Label>Registration No. *</Label>
              <Input
                required
                placeholder="MH-12-XX-0000"
                value={bikeForm.registrationNumber}
                onChange={(e) =>
                  setBikeForm({ ...bikeForm, registrationNumber: e.target.value })
                }
              />
            </div>
            <div>
              <Label>Year</Label>
              <Input
                type="number"
                value={bikeForm.year}
                onChange={(e) => setBikeForm({ ...bikeForm, year: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddBikeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              Save Bike
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
