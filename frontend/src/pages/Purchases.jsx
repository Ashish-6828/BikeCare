import React, { useEffect, useState } from 'react';
import { Plus, ShoppingCart, PackageCheck, Trash2, XCircle, Truck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { inventoryService } from '../services/inventory.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDate } from '../utils/formatters';
import { PageHeader, StatCard, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const poStatusTone = {
  DRAFT: 'neutral',
  ORDERED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  CANCELLED: 'danger',
};

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    status: 'ORDERED',
    expectedDeliveryDate: '',
    notes: '',
    items: [{ productId: '', orderedQty: 10, purchasePrice: 0, gstRate: 18 }],
  });

  const [receiveModal, setReceiveModal] = useState(null);
  const [receiveQtys, setReceiveQtys] = useState({});
  const [receiveNotes, setReceiveNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pos, sups, prods] = await Promise.all([
        businessService.getPurchases({ status: statusFilter }),
        businessService.getSuppliers(),
        inventoryService.getProducts(),
      ]);
      setPurchases(pos);
      setSuppliers(sups);
      setProducts(prods);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load company orders'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const incomingUnits = purchases
    .filter((po) => ['ORDERED', 'PARTIALLY_RECEIVED'].includes(po.status))
    .reduce(
      (sum, po) =>
        sum + po.items.reduce((s, it) => s + Math.max(0, it.orderedQty - it.receivedQty), 0),
      0
    );

  const totalPaidToCompanies = suppliers.reduce((s, sup) => s + Number(sup.totalPaid || 0), 0);
  const totalCompanyPayable = suppliers.reduce(
    (s, sup) => s + Number(sup.outstandingBalance || 0),
    0
  );

  const openCreateModal = () => {
    const firstProd = products[0];
    setPoForm({
      supplierId: suppliers[0]?.id || '',
      status: 'ORDERED',
      expectedDeliveryDate: '',
      notes: '',
      items: [
        {
          productId: firstProd?.id || '',
          orderedQty: 10,
          purchasePrice: firstProd ? Number(firstProd.purchasePrice) : 0,
          gstRate: firstProd ? Number(firstProd.gstRate) : 18,
        },
      ],
    });
    setCreateOpen(true);
  };

  const handleItemProductChange = (idx, productId) => {
    const prod = products.find((p) => p.id === productId);
    const updated = [...poForm.items];
    updated[idx] = {
      ...updated[idx],
      productId,
      purchasePrice: prod ? Number(prod.purchasePrice) : 0,
      gstRate: prod ? Number(prod.gstRate) : 18,
    };
    setPoForm({ ...poForm, items: updated });
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await businessService.createPurchase(poForm);
      toast.success('Company order placed (store stock updates upon delivery receipt)');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create company order'));
    } finally {
      setSubmitting(false);
    }
  };

  const openReceive = (po) => {
    setReceiveModal(po);
    const init = {};
    po.items.forEach((it) => {
      init[it.id] = Math.max(0, it.orderedQty - it.receivedQty);
    });
    setReceiveQtys(init);
    setReceiveNotes('');
  };

  const handleReceiveGoods = async (e) => {
    e.preventDefault();
    if (!receiveModal) return;
    setSubmitting(true);
    try {
      const items = Object.entries(receiveQtys).map(([purchaseItemId, receiveQty]) => ({
        purchaseItemId,
        receiveQty: Number(receiveQty || 0),
      }));
      await businessService.receivePurchase(receiveModal.id, { items, notes: receiveNotes });
      toast.success('Delivery received and added to store oil stock');
      setReceiveModal(null);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to receive delivery'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (poId, status) => {
    try {
      await businessService.updatePurchaseStatus(poId, status);
      toast.success(`Order marked as ${status}`);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company Orders & Incoming Oil"
        description="Track how much oil is coming from companies and receive stock directly into your store"
        actions={
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Company Order
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          label="Oil Coming from Companies"
          value={`${incomingUnits.toLocaleString('en-IN')} units`}
          subvalue="Ordered & pending delivery"
          icon={Truck}
          tone="info"
        />
        <StatCard
          label="Total Paid to Companies"
          value={formatINR(totalPaidToCompanies)}
          subvalue="Payment already given"
          icon={Wallet}
          tone="success"
        />
        <StatCard
          label="Company Payment Baaki"
          value={formatINR(totalCompanyPayable)}
          subvalue="Remaining payable to companies"
          icon={ShoppingCart}
          tone="warning"
        />
      </div>

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap gap-2">
          {['all', 'DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'secondary'}
              onClick={() => setStatusFilter(st)}
            >
              {st === 'all' ? 'All Orders' : st.replace('_', ' ')}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : purchases.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No company orders found"
            description="Create a company order to track incoming Hero, Castrol, or Motul oil stock."
            action={<Button onClick={openCreateModal}>Place Company Order</Button>}
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Order #</Th>
                <Th>Oil Company</Th>
                <Th>Order / ETA</Th>
                <Th>Incoming Progress</Th>
                <Th className="text-right">Order Amount</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((po) => {
                const orderedTotal = po.items.reduce((s, i) => s + i.orderedQty, 0);
                const receivedTotal = po.items.reduce((s, i) => s + i.receivedQty, 0);
                const pendingTotal = orderedTotal - receivedTotal;
                return (
                  <tr key={po.id} className="hover:bg-[var(--bg-hover)]/50">
                    <Td>
                      <p className="font-mono font-semibold text-xs">{po.poNumber}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {po.items.length} oil item(s)
                      </p>
                    </Td>
                    <Td className="font-medium text-xs">{po.supplier?.name}</Td>
                    <Td className="text-xs">
                      <p>{formatDate(po.orderDate)}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        ETA: {formatDate(po.expectedDeliveryDate)}
                      </p>
                    </Td>
                    <Td className="text-xs tabular-nums">
                      <span className="font-medium">
                        {receivedTotal} / {orderedTotal} received
                      </span>
                      {pendingTotal > 0 && (
                        <span className="block text-[11px] text-amber-400">
                          {pendingTotal} aane wala hai
                        </span>
                      )}
                    </Td>
                    <Td className="text-right tabular-nums font-semibold">
                      {formatINR(po.totalAmount)}
                    </Td>
                    <Td>
                      <Badge tone={poStatusTone[po.status] || 'neutral'}>
                        {po.status.replace('_', ' ')}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {po.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleStatusChange(po.id, 'ORDERED')}
                          >
                            Mark Ordered
                          </Button>
                        )}
                        {['ORDERED', 'PARTIALLY_RECEIVED'].includes(po.status) && (
                          <Button size="sm" onClick={() => openReceive(po)}>
                            <PackageCheck className="h-3.5 w-3.5" />
                            Receive Oil
                          </Button>
                        )}
                        {['DRAFT', 'ORDERED'].includes(po.status) && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Cancel Order"
                            onClick={() => handleStatusChange(po.id, 'CANCELLED')}
                          >
                            <XCircle className="h-4 w-4 text-red-400" />
                          </Button>
                        )}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Create PO Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Oil Company Order"
        subtitle="Store stock updates only when the shipment arrives"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label>Oil Company / Distributor *</Label>
              <Select
                required
                value={poForm.supplierId}
                onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
              >
                <option value="">Select Company</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Order Status</Label>
              <Select
                value={poForm.status}
                onChange={(e) => setPoForm({ ...poForm, status: e.target.value })}
              >
                <option value="ORDERED">Ordered</option>
                <option value="DRAFT">Draft</option>
              </Select>
            </div>
            <div>
              <Label>Expected Delivery Date</Label>
              <Input
                type="date"
                value={poForm.expectedDeliveryDate}
                onChange={(e) => setPoForm({ ...poForm, expectedDeliveryDate: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Notes / Transport Details</Label>
              <Input
                placeholder="Optional bill / transport reference"
                value={poForm.notes}
                onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="mb-0">Order Line Items</Label>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setPoForm({
                    ...poForm,
                    items: [
                      ...poForm.items,
                      { productId: products[0]?.id || '', orderedQty: 5, purchasePrice: 0, gstRate: 18 },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>

            {poForm.items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] items-end"
              >
                <div className="sm:col-span-5">
                  <Label>Oil / Product</Label>
                  <Select
                    required
                    value={item.productId}
                    onChange={(e) => handleItemProductChange(idx, e.target.value)}
                  >
                    <option value="">Select product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Order Qty</Label>
                  <Input
                    type="number"
                    min="1"
                    required
                    value={item.orderedQty}
                    onChange={(e) => {
                      const updated = [...poForm.items];
                      updated[idx].orderedQty = e.target.value;
                      setPoForm({ ...poForm, items: updated });
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Rate (₹)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    required
                    value={item.purchasePrice}
                    onChange={(e) => {
                      const updated = [...poForm.items];
                      updated[idx].purchasePrice = e.target.value;
                      setPoForm({ ...poForm, items: updated });
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>GST %</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={item.gstRate}
                    onChange={(e) => {
                      const updated = [...poForm.items];
                      updated[idx].gstRate = e.target.value;
                      setPoForm({ ...poForm, items: updated });
                    }}
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  {poForm.items.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setPoForm({
                          ...poForm,
                          items: poForm.items.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Save Company Order'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receive Goods Modal */}
      <Modal
        open={Boolean(receiveModal)}
        onClose={() => setReceiveModal(null)}
        title={`Receive Stock — ${receiveModal?.poNumber || ''}`}
        subtitle="Entered quantities will be added immediately to store stock"
        maxWidth="max-w-2xl"
      >
        {receiveModal && (
          <form onSubmit={handleReceiveGoods} className="space-y-4">
            <div className="space-y-2.5">
              {receiveModal.items.map((it) => {
                const pending = it.orderedQty - it.receivedQty;
                return (
                  <div
                    key={it.id}
                    className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-semibold">{it.product?.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Ordered: {it.orderedQty} • Received: {it.receivedQty} • Pending:{' '}
                        <strong className="text-amber-400">{pending}</strong>
                      </p>
                    </div>
                    <div className="w-32 shrink-0">
                      <Label>Receive Now</Label>
                      <Input
                        type="number"
                        min="0"
                        max={pending}
                        disabled={pending <= 0}
                        value={receiveQtys[it.id] ?? 0}
                        onChange={(e) =>
                          setReceiveQtys({ ...receiveQtys, [it.id]: e.target.value })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <Label>Delivery Challan / Notes</Label>
              <Input
                placeholder="e.g. Received via Transport LR #441"
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReceiveModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Updating Stock...' : 'Confirm Delivery'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
