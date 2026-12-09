import React, { useEffect, useState } from 'react';
import {
  Search,
  Download,
  Upload,
  SlidersHorizontal,
  History,
  Boxes,
  IndianRupee,
  AlertTriangle,
  PackageX,
  ArrowUpDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { inventoryService } from '../services/inventory.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR, formatDateTime } from '../utils/formatters';
import { PageHeader, StatCard, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal, Drawer } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [valuation, setValuation] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [stockStatus, setStockStatus] = useState('all');

  const [adjustModal, setAdjustModal] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    type: 'ADJUSTMENT_IN',
    quantity: 1,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prods, cats, val] = await Promise.all([
        inventoryService.getProducts({ search, categoryId, stockStatus }),
        inventoryService.getCategories(),
        inventoryService.getValuation(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setValuation(val);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [categoryId, stockStatus]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const openHistory = async (productId = null) => {
    setHistoryOpen(true);
    try {
      const txs = await inventoryService.getTransactions(
        productId ? { productId, limit: 60 } : { limit: 80 }
      );
      setTransactions(txs);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustModal) return;
    setSubmitting(true);
    try {
      await inventoryService.adjustStock({
        productId: adjustModal.id,
        type: adjustForm.type,
        quantity: Number(adjustForm.quantity),
        notes: adjustForm.notes,
      });
      toast.success('Stock updated and recorded in transaction ledger');
      setAdjustModal(null);
      setAdjustForm({ type: 'ADJUSTMENT_IN', quantity: 1, notes: '' });
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to adjust stock'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await inventoryService.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'motodesk-inventory.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Inventory CSV exported');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed'));
    }
  };

  const handleImportCsv = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      toast.error('Please select a CSV file');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', csvFile);
      const res = await inventoryService.importCsv(fd);
      toast.success(
        `Imported ${res.totalProcessed} products (${res.createdCount} new, ${res.updatedCount} updated)`
      );
      setImportOpen(false);
      setCsvFile(null);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'CSV import failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Oil Store Stock & Valuation"
        description="Track exactly how much Hero / Castrol / Motul oil is stored in your godown & shop"
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => openHistory()}>
              <History className="h-3.5 w-3.5" />
              Stock Ledger
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload className="h-3.5 w-3.5" />
              Import CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      {valuation && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            label="Total Stock Units"
            value={`${valuation.totalUnits.toLocaleString('en-IN')} units`}
            subvalue={`${valuation.totalSkus} active SKUs`}
            icon={Boxes}
          />
          <StatCard
            label="Stock Cost Valuation"
            value={formatINR(valuation.totalCostValue)}
            subvalue={`Retail value: ${formatINR(valuation.totalRetailValue)}`}
            icon={IndianRupee}
            tone="info"
          />
          <StatCard
            label="Low Stock Alerts"
            value={valuation.lowStockCount}
            subvalue="At or below min level"
            icon={AlertTriangle}
            tone="warning"
            onClick={() => setStockStatus(stockStatus === 'low' ? 'all' : 'low')}
          />
          <StatCard
            label="Out of Stock"
            value={valuation.outOfStockCount}
            subvalue="Immediate reorder required"
            icon={PackageX}
            tone="danger"
            onClick={() => setStockStatus(stockStatus === 'out' ? 'all' : 'out')}
          />
        </div>
      )}

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] flex flex-col md:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name, SKU, barcode or Hero brand..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            <Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-44"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <Select
              value={stockStatus}
              onChange={(e) => setStockStatus(e.target.value)}
              className="w-40"
            >
              <option value="all">All Stock Status</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="No inventory items match your filters"
            description="Try clearing the search query or switching stock filters."
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Product & SKU</Th>
                <Th>Brand / Category</Th>
                <Th>Location</Th>
                <Th className="text-right">Purchase</Th>
                <Th className="text-right">Selling</Th>
                <Th className="text-right">Available</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isOut = p.availableQty <= 0;
                const isLow = !isOut && p.availableQty <= p.minStockLevel;
                return (
                  <tr key={p.id} className="hover:bg-[var(--bg-hover)]/50">
                    <Td>
                      <p className="font-medium text-[var(--text-primary)]">{p.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">SKU: {p.sku}</p>
                    </Td>
                    <Td>
                      <p className="text-xs font-medium">{p.brand}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {p.category?.name}
                      </p>
                    </Td>
                    <Td className="text-xs text-[var(--text-secondary)]">
                      {p.storageLocation || '—'}
                    </Td>
                    <Td className="text-right tabular-nums text-xs">
                      {formatINR(p.purchasePrice)}
                    </Td>
                    <Td className="text-right tabular-nums font-medium">
                      {formatINR(p.sellingPrice)}
                    </Td>
                    <Td className="text-right tabular-nums font-bold">
                      {p.availableQty} {p.unit}
                      <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                        Min: {p.minStockLevel}
                      </span>
                    </Td>
                    <Td>
                      {isOut ? (
                        <Badge tone="danger">Out of Stock</Badge>
                      ) : isLow ? (
                        <Badge tone="warning">Low Stock</Badge>
                      ) : (
                        <Badge tone="success">Healthy</Badge>
                      )}
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setAdjustModal(p);
                            setAdjustForm({
                              type: 'ADJUSTMENT_IN',
                              quantity: 1,
                              notes: '',
                            });
                          }}
                        >
                          <ArrowUpDown className="h-3.5 w-3.5" />
                          Adjust
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openHistory(p.id)}
                          title="View stock history"
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title="Adjust Stock Quantity"
        subtitle={adjustModal ? `${adjustModal.name} (Current: ${adjustModal.availableQty} ${adjustModal.unit})` : ''}
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <Label>Adjustment Type</Label>
            <Select
              value={adjustForm.type}
              onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
            >
              <option value="ADJUSTMENT_IN">Stock In (+ Add Units)</option>
              <option value="RETURN">Customer Return (+ Add Units)</option>
              <option value="ADJUSTMENT_OUT">Stock Out (- Damage / Loss / Correction)</option>
            </Select>
          </div>
          <div>
            <Label>Quantity</Label>
            <Input
              type="number"
              min="1"
              required
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
            />
          </div>
          <div>
            <Label>Reason / Notes (required for audit log)</Label>
            <Textarea
              required
              placeholder="e.g. Physical shelf count verification / damaged bottle"
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustModal(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Confirm Adjustment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Inventory from CSV"
        subtitle="Columns: Name, SKU, Brand, Category, PurchasePrice, SellingPrice, AvailableQty, MinStockLevel"
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <div>
            <Label>Select CSV File</Label>
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Importing...' : 'Upload & Import'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock History Drawer */}
      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Stock Movement Ledger"
        subtitle="Audit trail of every purchase receipt, sale, service usage, and manual adjustment"
        width="max-w-2xl"
      >
        <div className="space-y-3">
          {transactions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No stock transactions found.</p>
          ) : (
            transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {tx.product?.name} <span className="text-[var(--text-muted)]">({tx.product?.sku})</span>
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{tx.notes || tx.type}</p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-1">
                    {formatDateTime(tx.createdAt)} • By {tx.user?.name || 'System'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <Badge tone={tx.quantityChange >= 0 ? 'success' : 'warning'}>
                    {tx.quantityChange >= 0 ? `+${tx.quantityChange}` : tx.quantityChange}{' '}
                    {tx.product?.unit}
                  </Badge>
                  <p className="text-[10px] text-[var(--text-muted)] mt-1 tabular-nums">
                    {tx.previousQty} → {tx.newQty}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </Drawer>
    </div>
  );
}
