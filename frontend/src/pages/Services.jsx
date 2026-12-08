import React, { useEffect, useState } from 'react';
import { Plus, Search, Wrench, Trash2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { inventoryService } from '../services/inventory.service';
import { authService } from '../services/auth.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal, Drawer } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const serviceStatuses = ['RECEIVED', 'INSPECTION', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED'];

const statusTone = {
  RECEIVED: 'info',
  INSPECTION: 'warning',
  IN_PROGRESS: 'accent',
  COMPLETED: 'success',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

export default function Services() {
  const [jobs, setJobs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    bikeId: '',
    assignedMechanicId: '',
    odometerReading: '',
    serviceType: 'Full Periodic Service',
    complaints: '',
    labourCharges: 350,
    additionalCharges: 0,
    discountAmount: 0,
    paidAmount: 0,
    paymentMethod: 'CASH',
    parts: [],
  });

  const [activeJob, setActiveJob] = useState(null);
  const [editJobForm, setEditJobForm] = useState({});
  const [extraPart, setExtraPart] = useState({ productId: '', quantity: 1 });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsData, custs, prods, staffList] = await Promise.all([
        businessService.getServices({ status: statusFilter, search }),
        businessService.getCustomers(),
        inventoryService.getProducts(),
        authService.listStaff(),
      ]);
      setJobs(jobsData);
      setCustomers(custs);
      setProducts(prods);
      setStaff(staffList);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const selectedCustomer = customers.find((c) => c.id === form.customerId);
  const customerBikes = selectedCustomer?.bikes || [];

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const job = await businessService.createService({
        ...form,
        odometerReading: form.odometerReading ? Number(form.odometerReading) : null,
        labourCharges: Number(form.labourCharges || 0),
        additionalCharges: Number(form.additionalCharges || 0),
        discountAmount: Number(form.discountAmount || 0),
        paidAmount: Number(form.paidAmount || 0),
        parts: form.parts.map((p) => ({
          productId: p.productId,
          quantity: Number(p.quantity),
        })),
      });
      toast.success(`Job Card ${job.jobCardNumber} created`);
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openJobDrawer = async (id) => {
    try {
      const detail = await businessService.getService(id);
      setActiveJob(detail);
      setEditJobForm({
        status: detail.status,
        assignedMechanicId: detail.assignedMechanicId || '',
        workDone: detail.workDone || '',
        labourCharges: Number(detail.labourCharges),
        additionalCharges: Number(detail.additionalCharges),
        discountAmount: Number(detail.discountAmount),
      });
      setExtraPart({ productId: products[0]?.id || '', quantity: 1 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleUpdateJob = async (e) => {
    e.preventDefault();
    if (!activeJob) return;
    setSubmitting(true);
    try {
      const updated = await businessService.updateService(activeJob.id, {
        ...editJobForm,
        labourCharges: Number(editJobForm.labourCharges),
        additionalCharges: Number(editJobForm.additionalCharges),
        discountAmount: Number(editJobForm.discountAmount),
      });
      toast.success(`Job Card ${updated.jobCardNumber} updated`);
      setActiveJob(updated);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSparePart = async () => {
    if (!activeJob || !extraPart.productId) return;
    setSubmitting(true);
    try {
      const updated = await businessService.updateService(activeJob.id, {
        addParts: [{ productId: extraPart.productId, quantity: Number(extraPart.quantity) }],
      });
      toast.success('Spare part added & deducted from stock');
      setActiveJob(updated);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bike Service & Job Cards"
        description="Manage workshop intake, mechanic assignments, spare parts usage & service billing"
        actions={
          <Button
            size="sm"
            onClick={() => {
              const firstCust = customers[0];
              setForm({
                customerId: firstCust?.id || '',
                bikeId: firstCust?.bikes?.[0]?.id || '',
                assignedMechanicId: staff[0]?.id || '',
                odometerReading: '',
                serviceType: 'Full Periodic Service + Oil Change',
                complaints: '',
                labourCharges: 350,
                additionalCharges: 0,
                discountAmount: 0,
                paidAmount: 0,
                paymentMethod: 'CASH',
                parts: [],
              });
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Job Card
          </Button>
        }
      />

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                placeholder="Search by JC#, bike reg no, customer..."
                className="pl-9"
              />
            </div>
            <Button variant="secondary" onClick={loadData}>
              Search
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['all', ...serviceStatuses].map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'primary' : 'secondary'}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? 'All Jobs' : st.replace('_', ' ')}
              </Button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : jobs.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No service job cards found"
            description="Create a job card when a customer drops off a bike for servicing."
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Job Card #</Th>
                <Th>Customer & Bike</Th>
                <Th>Service & Mechanic</Th>
                <Th>Date</Th>
                <Th className="text-right">Total Bill</Th>
                <Th className="text-right">Pending</Th>
                <Th>Status</Th>
                <Th className="text-right">Manage</Th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td>
                    <p className="font-mono text-xs font-semibold">{job.jobCardNumber}</p>
                    {job.odometerReading && (
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {job.odometerReading.toLocaleString('en-IN')} km
                      </p>
                    )}
                  </Td>
                  <Td>
                    <p className="text-xs font-semibold">{job.customer?.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {job.bike?.brand} {job.bike?.model} •{' '}
                      <span className="text-[var(--accent-color)] font-mono">
                        {job.bike?.registrationNumber}
                      </span>
                    </p>
                  </Td>
                  <Td className="text-xs">
                    <p className="truncate max-w-[200px]">{job.serviceType}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Mech: {job.assignedMechanic?.name || 'Unassigned'}
                    </p>
                  </Td>
                  <Td className="text-xs">{formatDate(job.serviceDate)}</Td>
                  <Td className="text-right tabular-nums font-semibold">
                    {formatINR(job.totalBill)}
                  </Td>
                  <Td className="text-right tabular-nums text-xs">
                    {Number(job.pendingAmount) > 0 ? (
                      <span className="text-amber-400 font-semibold">
                        {formatINR(job.pendingAmount)}
                      </span>
                    ) : (
                      <span className="text-emerald-400">Paid</span>
                    )}
                  </Td>
                  <Td>
                    <Badge tone={statusTone[job.status] || 'neutral'}>
                      {job.status.replace('_', ' ')}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="secondary" onClick={() => openJobDrawer(job.id)}>
                      Open Job
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Create Job Card Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Bike Service Job Card"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateJob} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Customer *</Label>
              <Select
                required
                value={form.customerId}
                onChange={(e) => {
                  const cust = customers.find((c) => c.id === e.target.value);
                  setForm({
                    ...form,
                    customerId: e.target.value,
                    bikeId: cust?.bikes?.[0]?.id || '',
                  });
                }}
              >
                <option value="">Select customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Bike *</Label>
              <Select
                required
                value={form.bikeId}
                onChange={(e) => setForm({ ...form, bikeId: e.target.value })}
              >
                <option value="">Select registered bike</option>
                {customerBikes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brand} {b.model} ({b.registrationNumber})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Service Type *</Label>
              <Input
                required
                value={form.serviceType}
                onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
              />
            </div>
            <div>
              <Label>Assigned Mechanic</Label>
              <Select
                value={form.assignedMechanicId}
                onChange={(e) => setForm({ ...form, assignedMechanicId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Odometer Reading (km)</Label>
              <Input
                type="number"
                value={form.odometerReading}
                onChange={(e) => setForm({ ...form, odometerReading: e.target.value })}
                placeholder="e.g. 14200"
              />
            </div>
            <div>
              <Label>Labour Charges (₹)</Label>
              <Input
                type="number"
                min="0"
                value={form.labourCharges}
                onChange={(e) => setForm({ ...form, labourCharges: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Customer Complaints</Label>
            <Textarea
              value={form.complaints}
              onChange={(e) => setForm({ ...form, complaints: e.target.value })}
              placeholder="Oil leakage, chain noise, brake adjustment..."
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="mb-0">Initial Spare Parts & Engine Oil (auto-deducts stock)</Label>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setForm({
                    ...form,
                    parts: [...form.parts, { productId: products[0]?.id || '', quantity: 1 }],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Part
              </Button>
            </div>
            {form.parts.map((pt, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <Select
                  value={pt.productId}
                  onChange={(e) => {
                    const next = [...form.parts];
                    next[idx].productId = e.target.value;
                    setForm({ ...form, parts: next });
                  }}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatINR(p.sellingPrice)} (Stock: {p.availableQty})
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  min="1"
                  className="w-20"
                  value={pt.quantity}
                  onChange={(e) => {
                    const next = [...form.parts];
                    next[idx].quantity = e.target.value;
                    setForm({ ...form, parts: next });
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    setForm({ ...form, parts: form.parts.filter((_, i) => i !== idx) })
                  }
                >
                  <Trash2 className="h-4 w-4 text-red-400" />
                </Button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Advance Paid (₹)</Label>
              <Input
                type="number"
                min="0"
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
              />
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Job Card'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Active Job Card Drawer */}
      <Drawer
        open={Boolean(activeJob)}
        onClose={() => setActiveJob(null)}
        title={`Job Card ${activeJob?.jobCardNumber || ''}`}
        subtitle={
          activeJob
            ? `${activeJob.customer?.name} • ${activeJob.bike?.brand} ${activeJob.bike?.model} (${activeJob.bike?.registrationNumber})`
            : ''
        }
        width="max-w-2xl"
      >
        {activeJob && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Parts Total</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(activeJob.partsTotal)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Total Bill (incl GST)</p>
                <p className="text-sm font-bold tabular-nums text-[var(--accent-color)]">
                  {formatINR(activeJob.totalBill)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-muted)]">Pending Due</p>
                <p className="text-sm font-bold tabular-nums text-amber-400">
                  {formatINR(activeJob.pendingAmount)}
                </p>
              </div>
            </div>

            {/* Parts Used */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Parts & Oil Used
              </h4>
              {activeJob.parts?.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No spare parts added yet.</p>
              ) : (
                activeJob.parts?.map((pt) => (
                  <div
                    key={pt.id}
                    className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex justify-between text-xs"
                  >
                    <span>
                      {pt.partName} × {pt.quantity}
                    </span>
                    <span className="font-semibold tabular-nums">{formatINR(pt.totalPrice)}</span>
                  </div>
                ))
              )}

              <div className="flex gap-2 pt-1">
                <Select
                  value={extraPart.productId}
                  onChange={(e) => setExtraPart({ ...extraPart, productId: e.target.value })}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock: {p.availableQty})
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  min="1"
                  className="w-20"
                  value={extraPart.quantity}
                  onChange={(e) => setExtraPart({ ...extraPart, quantity: e.target.value })}
                />
                <Button type="button" size="sm" onClick={handleAddSparePart} disabled={submitting}>
                  Add Part
                </Button>
              </div>
            </div>

            {/* Update Status & Billing */}
            <form onSubmit={handleUpdateJob} className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Workflow Status</Label>
                  <Select
                    value={editJobForm.status || 'RECEIVED'}
                    onChange={(e) => setEditJobForm({ ...editJobForm, status: e.target.value })}
                  >
                    {serviceStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st.replace('_', ' ')}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Assigned Mechanic</Label>
                  <Select
                    value={editJobForm.assignedMechanicId || ''}
                    onChange={(e) =>
                      setEditJobForm({ ...editJobForm, assignedMechanicId: e.target.value })
                    }
                  >
                    <option value="">Unassigned</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Labour Charges (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={editJobForm.labourCharges ?? 0}
                    onChange={(e) =>
                      setEditJobForm({ ...editJobForm, labourCharges: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label>Additional Charges (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={editJobForm.additionalCharges ?? 0}
                    onChange={(e) =>
                      setEditJobForm({ ...editJobForm, additionalCharges: e.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <Label>Work Done Summary</Label>
                <Textarea
                  value={editJobForm.workDone || ''}
                  onChange={(e) => setEditJobForm({ ...editJobForm, workDone: e.target.value })}
                  placeholder="Describe work completed by mechanic..."
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Updating...' : 'Save Job Card Updates'}
              </Button>
            </form>
          </div>
        )}
      </Drawer>
    </div>
  );
}
