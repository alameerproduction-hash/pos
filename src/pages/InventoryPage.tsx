import React, { useMemo, useState } from 'react';
import { ArrowDownUp, Edit2, Package, Plus, Trash2, Truck } from 'lucide-react';
import { deleteDoc, doc, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatCurrency, formatDateTime, formatNumber } from '../lib/format';
import { Ingredient, InventoryLogType, Supplier } from '../types';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  StatusText,
  Surface,
} from '../components/ui/Primitives';

export function InventoryPage() {
  const { profile } = useAuth();
  const { ingredients, inventoryLogs, suppliers, settings } = useData();
  const { notify, confirm } = useToast();
  const currency = settings.currency || 'PKR';

  const [tab, setTab] = useState<'stock' | 'history' | 'suppliers'>('stock');

  // Ingredient modal
  const [ingModal, setIngModal] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [iName, setIName] = useState('');
  const [iUnit, setIUnit] = useState('kg');
  const [iStock, setIStock] = useState('0');
  const [iMin, setIMin] = useState('5');
  const [iCost, setICost] = useState('0');
  const [iSupplierId, setISupplierId] = useState('');

  // Adjust stock modal
  const [adjusting, setAdjusting] = useState<Ingredient | null>(null);
  const [adjType, setAdjType] = useState<InventoryLogType>('stock_in');
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // Supplier modal
  const [supModal, setSupModal] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [sName, setSName] = useState('');
  const [sContact, setSContact] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sCat, setSCat] = useState('');
  const [sAddr, setSAddr] = useState('');

  const inventoryValue = useMemo(
    () =>
      ingredients.reduce(
        (sum, i) => sum + Math.max(0, Number(i.currentStock) || 0) * (Number(i.unitCost) || 0),
        0
      ),
    [ingredients]
  );

  const openAddIng = () => {
    setEditingIng(null);
    setIName('');
    setIUnit('kg');
    setIStock('0');
    setIMin('5');
    setICost('0');
    setISupplierId(suppliers[0]?.id || '');
    setIngModal(true);
  };

  const openEditIng = (ing: Ingredient) => {
    setEditingIng(ing);
    setIName(ing.name);
    setIUnit(ing.unit);
    setIStock(String(ing.currentStock));
    setIMin(String(ing.minStock));
    setICost(String(ing.unitCost));
    setISupplierId(ing.supplierId || '');
    setIngModal(true);
  };

  const saveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!iName.trim()) return;
    const sup = suppliers.find((s) => s.id === iSupplierId);
    const id = editingIng?.id || generateSafeId('ing');
    const payload = stripUndefined({
      name: iName.trim().slice(0, 120),
      unit: iUnit.trim().slice(0, 30) || 'pcs',
      currentStock: Number(iStock) || 0,
      minStock: Math.max(0, Number(iMin) || 0),
      unitCost: Math.max(0, Number(iCost) || 0),
      supplierId: sup?.id || '',
      supplierName: sup?.name || '',
      updatedAt: serverTimestamp(),
    });
    try {
      if (editingIng) {
        await updateDoc(doc(db, 'inventory', id), payload);
        notify('Ingredient updated', 'success');
      } else {
        await setDoc(doc(db, 'inventory', id), payload);
        notify('Ingredient added', 'success');
      }
      setIngModal(false);
    } catch (error) {
      handleFirestoreError(error, editingIng ? OperationType.UPDATE : OperationType.CREATE, `inventory/${id}`);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting || !profile) return;
    const rawQty = Number(adjQty);
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      notify('Enter a positive quantity', 'error');
      return;
    }
    const delta = adjType === 'stock_in' ? rawQty : adjType === 'adjustment' ? rawQty : -rawQty;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'inventory', adjusting.id);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const prev = Number(snap.data().currentStock) || 0;
        const next = adjType === 'adjustment' ? rawQty : Number((prev + delta).toFixed(3));
        const realDelta = Number((next - prev).toFixed(3));
        tx.update(ref, { currentStock: next, updatedAt: serverTimestamp() });
        const logId = generateSafeId('invlog');
        tx.set(doc(db, 'inventoryLogs', logId), {
          ingredientId: adjusting.id,
          ingredientName: adjusting.name,
          type: adjType,
          quantityDelta: realDelta,
          previousStock: prev,
          newStock: next,
          unitCost: adjusting.unitCost,
          reason: adjReason.trim().slice(0, 240) || adjType.replace('_', ' '),
          performedById: profile.uid,
          performedByName: profile.fullName,
          createdAt: serverTimestamp(),
        });
      });
      notify(`Stock updated for ${adjusting.name}`, 'success');
      setAdjusting(null);
      setAdjQty('');
      setAdjReason('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `inventory/${adjusting.id}`);
    }
  };

  const deleteIngredient = async (ing: Ingredient) => {
    const ok = await confirm({
      title: `Delete ${ing.name}?`,
      message: 'This removes the ingredient from inventory tracking.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'inventory', ing.id));
      notify('Ingredient removed', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `inventory/${ing.id}`);
    }
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    const id = editingSup?.id || generateSafeId('sup');
    const payload = stripUndefined({
      name: sName.trim().slice(0, 120),
      contactPerson: sContact.trim().slice(0, 120),
      phone: sPhone.trim().slice(0, 40),
      email: sEmail.trim().slice(0, 160),
      category: sCat.trim().slice(0, 80),
      address: sAddr.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
      ...(editingSup ? {} : { createdAt: serverTimestamp() }),
    });
    try {
      if (editingSup) {
        await updateDoc(doc(db, 'suppliers', id), payload);
        notify('Supplier updated', 'success');
      } else {
        await setDoc(doc(db, 'suppliers', id), payload);
        notify('Supplier added', 'success');
      }
      setSupModal(false);
    } catch (error) {
      handleFirestoreError(error, editingSup ? OperationType.UPDATE : OperationType.CREATE, `suppliers/${id}`);
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Inventory & Suppliers"
        subtitle={`Total valuation: ${formatCurrency(inventoryValue, currency)}`}
        actions={
          tab === 'suppliers' ? (
            <button
              type="button"
              onClick={() => {
                setEditingSup(null);
                setSName('');
                setSContact('');
                setSPhone('');
                setSEmail('');
                setSCat('');
                setSAddr('');
                setSupModal(true);
              }}
              className={btnPrimaryClass}
            >
              <Plus className="h-4 w-4" />
              Add Supplier
            </button>
          ) : (
            <button type="button" onClick={openAddIng} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Add Ingredient
            </button>
          )
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5 w-fit">
        {([
          { id: 'stock', label: `Stock (${ingredients.length})` },
          { id: 'history', label: `History (${inventoryLogs.length})` },
          { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <Surface className="overflow-hidden">
          {ingredients.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No ingredients tracked"
              description="Add raw ingredients to enable low-stock alerts and recipe deduction."
              action={<button type="button" onClick={openAddIng} className={btnPrimaryClass}>Add Ingredient</button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-xs text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Ingredient</th>
                    <th className="py-3 px-3 font-medium">Supplier</th>
                    <th className="py-3 px-3 font-medium text-right">Stock</th>
                    <th className="py-3 px-3 font-medium text-right">Min</th>
                    <th className="py-3 px-3 font-medium text-right">Unit Cost</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {ingredients.map((ing) => {
                    const low = Number(ing.currentStock) <= Number(ing.minStock);
                    return (
                      <tr key={ing.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-3 px-5 font-semibold">{ing.name}</td>
                        <td className="py-3 px-3 text-xs text-neutral-500">{ing.supplierName || '—'}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums font-semibold">
                          {formatNumber(ing.currentStock)} {ing.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-neutral-500 tabular-nums">
                          {formatNumber(ing.minStock)} {ing.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          {formatCurrency(ing.unitCost, currency)}
                        </td>
                        <td className="py-3 px-3">
                          <StatusText label={low ? 'Low Stock' : 'Optimal'} tone={low ? 'red' : 'green'} />
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjusting(ing);
                              setAdjType('stock_in');
                              setAdjQty('');
                              setAdjReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-black/10 dark:border-white/12 text-xs hover:border-[#D4AF37] cursor-pointer mr-2"
                          >
                            <ArrowDownUp className="h-3 w-3" />
                            Adjust
                          </button>
                          <button type="button" onClick={() => openEditIng(ing)} className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer">
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => void deleteIngredient(ing)} className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer ml-1">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      )}

      {tab === 'history' && (
        <Surface className="overflow-hidden">
          {inventoryLogs.length === 0 ? (
            <EmptyState icon={ArrowDownUp} title="No movements yet" description="Stock-ins, wastage, adjustments, and automatic order deductions will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Ingredient</th>
                    <th className="py-3 px-3 font-medium">Type</th>
                    <th className="py-3 px-3 font-medium text-right">Delta</th>
                    <th className="py-3 px-3 font-medium text-right">Result</th>
                    <th className="py-3 px-3 font-medium">Reason</th>
                    <th className="py-3 px-5 font-medium">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {inventoryLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-5 text-neutral-500 whitespace-nowrap">{formatDateTime(l.createdAt, settings.timezone)}</td>
                      <td className="py-3 px-3 font-semibold">{l.ingredientName}</td>
                      <td className="py-3 px-3 capitalize">{l.type.replace('_', ' ')}</td>
                      <td className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${l.quantityDelta >= 0 ? 'text-emerald-500' : 'text-[#E63946]'}`}>
                        {l.quantityDelta > 0 ? `+${l.quantityDelta}` : l.quantityDelta}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(l.newStock)}</td>
                      <td className="py-3 px-3 text-neutral-500">{l.reason || '—'}</td>
                      <td className="py-3 px-5">{l.performedByName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      )}

      {tab === 'suppliers' && (
        <Surface className="overflow-hidden">
          {suppliers.length === 0 ? (
            <EmptyState icon={Truck} title="No suppliers added" description="Track ingredient vendors and contact info." />
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              {suppliers.map((s) => (
                <div key={s.id} className="p-4 px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {[s.contactPerson, s.phone, s.category].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSup(s);
                        setSName(s.name);
                        setSContact(s.contactPerson || '');
                        setSPhone(s.phone || '');
                        setSEmail(s.email || '');
                        setSCat(s.category || '');
                        setSAddr(s.address || '');
                        setSupModal(true);
                      }}
                      className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({ title: `Remove ${s.name}?`, message: 'Delete this supplier record.', confirmLabel: 'Delete', danger: true });
                        if (ok) await deleteDoc(doc(db, 'suppliers', s.id));
                      }}
                      className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {/* Ingredient Modal */}
      <Modal open={ingModal} onClose={() => setIngModal(false)} title={editingIng ? 'Edit Ingredient' : 'Add Ingredient'}>
        <form onSubmit={(e) => void saveIngredient(e)} className="space-y-4">
          <Field label="Ingredient Name" required>
            <input type="text" required value={iName} onChange={(e) => setIName(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unit (kg, pcs, L, g)" required>
              <input type="text" required value={iUnit} onChange={(e) => setIUnit(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Current Stock">
              <input type="number" step="any" value={iStock} onChange={(e) => setIStock(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Min Threshold">
              <input type="number" min="0" step="any" value={iMin} onChange={(e) => setIMin(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label={`Purchase Cost (${currency})`}>
              <input type="number" min="0" step="any" value={iCost} onChange={(e) => setICost(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
          </div>
          <Field label="Supplier">
            <select value={iSupplierId} onChange={(e) => setISupplierId(e.target.value)} className={inputClass}>
              <option value="">None</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIngModal(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Ingredient</button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={!!adjusting}
        onClose={() => setAdjusting(null)}
        title={`Update Stock · ${adjusting?.name}`}
        subtitle={`Current balance: ${adjusting?.currentStock} ${adjusting?.unit}`}
      >
        <form onSubmit={(e) => void handleAdjustStock(e)} className="space-y-4">
          <Field label="Movement Type">
            <select value={adjType} onChange={(e) => setAdjType(e.target.value as InventoryLogType)} className={inputClass}>
              <option value="stock_in">Stock-In (Purchase)</option>
              <option value="stock_out">Stock-Out (Manual Issue)</option>
              <option value="wastage">Wastage / Spoilage</option>
              <option value="adjustment">Set Exact Count</option>
            </select>
          </Field>
          <Field label={adjType === 'adjustment' ? `New Exact Stock (${adjusting?.unit})` : `Quantity (${adjusting?.unit})`} required>
            <input type="number" min="0.01" step="any" required value={adjQty} onChange={(e) => setAdjQty(e.target.value)} className={`${inputClass} font-mono`} />
          </Field>
          <Field label="Reason / Note">
            <input type="text" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className={inputClass} placeholder="Batch invoice #, expired, recount…" />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjusting(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Record Movement</button>
          </div>
        </form>
      </Modal>

      {/* Supplier Modal */}
      <Modal open={supModal} onClose={() => setSupModal(false)} title={editingSup ? 'Edit Supplier' : 'Add Supplier'}>
        <form onSubmit={(e) => void saveSupplier(e)} className="space-y-4">
          <Field label="Supplier Name" required>
            <input type="text" required value={sName} onChange={(e) => setSName(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Contact Person">
              <input type="text" value={sContact} onChange={(e) => setSContact(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Phone">
              <input type="tel" value={sPhone} onChange={(e) => setSPhone(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Email">
              <input type="email" value={sEmail} onChange={(e) => setSEmail(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Category">
              <input type="text" value={sCat} onChange={(e) => setSCat(e.target.value)} className={inputClass} placeholder="Produce, Meats…" />
            </Field>
          </div>
          <Field label="Address">
            <input type="text" value={sAddr} onChange={(e) => setSAddr(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupModal(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
