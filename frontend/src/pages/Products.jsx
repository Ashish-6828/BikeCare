import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Package, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { inventoryService } from '../services/inventory.service';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR } from '../utils/formatters';
import { PageHeader, EmptyState, LoadingSkeleton } from '../components/common/PageHelpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Label, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Dialog';
import { TableWrapper, Th, Td } from '../components/ui/Table';

const emptyForm = {
  name: '',
  sku: '',
  barcode: '',
  brand: 'Hero Genuine',
  categoryId: '',
  supplierId: '',
  description: '',
  purchasePrice: '',
  sellingPrice: '',
  gstRate: 18,
  unit: 'pcs',
  availableQty: 0,
  minStockLevel: 5,
  storageLocation: '',
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [prods, cats, sups] = await Promise.all([
        inventoryService.getProducts({ search }),
        inventoryService.getCategories(),
        businessService.getSuppliers(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setSuppliers(sups);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      categoryId: categories[0]?.id || '',
      supplierId: suppliers[0]?.id || '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode || '',
      brand: p.brand,
      categoryId: p.categoryId,
      supplierId: p.supplierId || '',
      description: p.description || '',
      purchasePrice: Number(p.purchasePrice),
      sellingPrice: Number(p.sellingPrice),
      gstRate: Number(p.gstRate),
      unit: p.unit,
      availableQty: p.availableQty,
      minStockLevel: p.minStockLevel,
      storageLocation: p.storageLocation || '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (editing && k === 'availableQty') return;
        if (v !== '' && v !== null && v !== undefined) {
          fd.append(k, String(v));
        }
      });
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        await inventoryService.updateProduct(editing.id, fd);
        toast.success('Product updated');
      } else {
        await inventoryService.createProduct(fd);
        toast.success('Product added to catalog');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save product'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Archive product "${p.name}"?`)) return;
    try {
      await inventoryService.deleteProduct(p.id);
      toast.success('Product archived');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await inventoryService.createCategory({ name: newCatName });
      toast.success('Category created');
      setNewCatName('');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products Catalog"
        description="Manage Hero engine oils, spare parts, pricing, GST rates & storage bins"
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setCatModalOpen(true)}>
              <Tag className="h-3.5 w-3.5" />
              Categories ({categories.length})
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </>
        }
      />

      <Card>
        <div className="p-4 border-b border-[var(--border-subtle)] flex gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll()}
              placeholder="Search catalog by name, SKU, brand..."
              className="pl-9"
            />
          </div>
          <Button variant="secondary" onClick={loadAll}>
            Search
          </Button>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products in catalog"
            description="Add your first Hero engine oil or spare part to begin."
            action={<Button onClick={openCreate}>Add First Product</Button>}
          />
        ) : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>SKU / Barcode</Th>
                <Th>Category</Th>
                <Th>Supplier</Th>
                <Th className="text-right">Cost / Sell</Th>
                <Th className="text-right">GST</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--bg-hover)]/50">
                  <Td>
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-9 w-9 rounded-lg object-cover border border-[var(--border-subtle)]"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]">
                          <Package className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{p.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{p.brand}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <p className="text-xs font-mono">{p.sku}</p>
                    {p.barcode && (
                      <p className="text-[10px] text-[var(--text-muted)]">{p.barcode}</p>
                    )}
                  </Td>
                  <Td>
                    <Badge tone="neutral">{p.category?.name}</Badge>
                  </Td>
                  <Td className="text-xs text-[var(--text-secondary)]">
                    {p.supplier?.name || '—'}
                  </Td>
                  <Td className="text-right tabular-nums text-xs">
                    <span className="text-[var(--text-muted)]">{formatINR(p.purchasePrice)}</span>
                    {' / '}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatINR(p.sellingPrice)}
                    </span>
                  </Td>
                  <Td className="text-right tabular-nums text-xs">{Number(p.gstRate)}%</Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(p)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => handleDelete(p)}>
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

      {/* Add/Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add New Product'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <Label>Product Name *</Label>
              <Input
                required
                placeholder="e.g. Hero Genuine 4T Plus 10W-30 Engine Oil (900ml)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>SKU *</Label>
              <Input
                required
                placeholder="HERO-OIL-900"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <Label>Barcode</Label>
              <Input
                placeholder="8904123400011"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
            </div>
            <div>
              <Label>Brand *</Label>
              <Input
                required
                placeholder="Hero Genuine / Castrol / NGK"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </div>
            <div>
              <Label>Category *</Label>
              <Select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Primary Supplier</Label>
              <Select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              >
                <option value="">No specific supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Storage Location (Rack / Bin)</Label>
              <Input
                placeholder="Rack A1"
                value={form.storageLocation}
                onChange={(e) => setForm({ ...form, storageLocation: e.target.value })}
              />
            </div>
            <div>
              <Label>Purchase Price (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
              />
            </div>
            <div>
              <Label>Selling Price (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
              />
            </div>
            <div>
              <Label>GST Rate (%)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
              />
            </div>
            <div>
              <Label>Unit</Label>
              <Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                <option value="pcs">pcs</option>
                <option value="bottle">bottle</option>
                <option value="set">set</option>
                <option value="kit">kit</option>
                <option value="tube">tube</option>
                <option value="litre">litre</option>
              </Select>
            </div>
            {!editing && (
              <div>
                <Label>Opening Quantity</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.availableQty}
                  onChange={(e) => setForm({ ...form, availableQty: e.target.value })}
                />
              </div>
            )}
            <div>
              <Label>Minimum Stock Alert Level</Label>
              <Input
                type="number"
                min="0"
                value={form.minStockLevel}
                onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Product Image</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Compatible bike models, viscosity grade, OEM part notes..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Categories Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Manage Categories"
      >
        <form onSubmit={handleCreateCategory} className="flex gap-2 mb-4">
          <Input
            placeholder="New category name..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
          />
          <Button type="submit">Add</Button>
        </form>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            >
              <div>
                <p className="text-xs font-medium">{c.name}</p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {c._count?.products || 0} products
                </p>
              </div>
              {(!c._count?.products || c._count.products === 0) && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await inventoryService.deleteCategory(c.id);
                    loadAll();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-400" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
