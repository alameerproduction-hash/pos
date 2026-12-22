import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Edit2,
  GitMerge,
  LayoutGrid,
  Plus,
  Scissors,
  Trash2,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatCurrency } from '../lib/format';
import { DiningTable, Order, TableStatus } from '../types';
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

export function TablesPage() {
  const { profile } = useAuth();
  const { tables, orders, settings } = useData();
  const { notify, confirm } = useToast();

  const canManage = profile?.role === 'owner' || profile?.role === 'manager';
  const currency = settings.currency || 'PKR';

  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [formName, setFormName] = useState('');
  const [formSection, setFormSection] = useState('Main Hall');
  const [formCapacity, setFormCapacity] = useState(4);
  const [formStatus, setFormStatus] = useState<TableStatus>('available');

  const [transferSource, setTransferSource] = useState<DiningTable | null>(null);
  const [transferTargetId, setTransferTargetId] = useState('');

  const [mergeSource, setMergeSource] = useState<DiningTable | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');

  const [splitOrder, setSplitOrder] = useState<Order | null>(null);
  const [splitLineIds, setSplitLineIds] = useState<string[]>([]);

  const sections = useMemo(() => {
    const map = new Map<string, DiningTable[]>();
    for (const t of tables) {
      const list = map.get(t.section) || [];
      list.push(t);
      map.set(t.section, list);
    }
    return Array.from(map.entries());
  }, [tables]);

  const activeOrderForTable = (table: DiningTable): Order | undefined => {
    if (!table.currentOrderId) return undefined;
    return orders.find(
      (o) =>
        o.id === table.currentOrderId &&
        o.status !== 'completed' &&
        o.status !== 'cancelled'
    );
  };

  const openAdd = () => {
    setEditingTable(null);
    setFormName('');
    setFormSection('Main Hall');
    setFormCapacity(4);
    setFormStatus('available');
    setTableModalOpen(true);
  };

  const openEdit = (t: DiningTable) => {
    setEditingTable(t);
    setFormName(t.name);
    setFormSection(t.section);
    setFormCapacity(t.capacity);
    setFormStatus(t.status);
    setTableModalOpen(true);
  };

  const saveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    const id = editingTable?.id || generateSafeId('tbl');
    const payload = stripUndefined({
      name: formName.trim().slice(0, 60),
      section: formSection.trim().slice(0, 60) || 'Main Hall',
      capacity: Math.max(1, Math.min(40, Number(formCapacity) || 4)),
      status: formStatus,
      currentOrderId: formStatus === 'available' ? '' : editingTable?.currentOrderId || '',
      currentOrderNumber: formStatus === 'available' ? '' : editingTable?.currentOrderNumber || '',
      updatedAt: serverTimestamp(),
    });
    try {
      if (editingTable) {
        await updateDoc(doc(db, 'tables', id), payload);
        notify('Table updated', 'success');
      } else {
        await setDoc(doc(db, 'tables', id), payload);
        notify('Table added', 'success');
      }
      setTableModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editingTable ? OperationType.UPDATE : OperationType.CREATE, `tables/${id}`);
    }
  };

  const handleDeleteTable = async (t: DiningTable) => {
    const ok = await confirm({
      title: `Remove ${t.name}?`,
      message: 'This deletes the table from the floor layout.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'tables', t.id));
      notify(`${t.name} removed`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tables/${t.id}`);
    }
  };

  const handleToggleReserve = async (t: DiningTable) => {
    if (t.status === 'occupied') return;
    const next: TableStatus = t.status === 'reserved' ? 'available' : 'reserved';
    try {
      await updateDoc(doc(db, 'tables', t.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      notify(`${t.name} marked ${next}`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `tables/${t.id}`);
    }
  };

  const handleTransferOrder = async () => {
    if (!transferSource || !transferTargetId) return;
    const target = tables.find((t) => t.id === transferTargetId);
    const order = activeOrderForTable(transferSource);
    if (!target || !order) {
      notify('Select a valid target table and active order', 'error');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        tableId: target.id,
        tableName: target.name,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tables', transferSource.id), {
        status: 'available',
        currentOrderId: '',
        currentOrderNumber: '',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tables', target.id), {
        status: 'occupied',
        currentOrderId: order.id,
        currentOrderNumber: order.orderNumber,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      notify(`Transferred ${order.orderNumber} to ${target.name}`, 'success');
      setTransferSource(null);
      setTransferTargetId('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tables/transfer');
    }
  };

  const handleMergeBills = async () => {
    if (!mergeSource || !mergeTargetId) return;
    const target = tables.find((t) => t.id === mergeTargetId);
    const sourceOrder = activeOrderForTable(mergeSource);
    const targetOrder = target ? activeOrderForTable(target) : undefined;
    if (!target || !sourceOrder || !targetOrder) {
      notify('Both tables must have active orders to merge', 'error');
      return;
    }
    try {
      const combinedItems = [...targetOrder.items, ...sourceOrder.items].slice(0, 40);
      const subtotal = combinedItems.reduce((s, i) => s + i.lineTotal + i.itemDiscount, 0);
      const itemDisc = combinedItems.reduce((s, i) => s + i.itemDiscount, 0);
      const orderDisc = (targetOrder.orderDiscount || 0) + (sourceOrder.orderDiscount || 0);
      const taxable = Math.max(0, subtotal - itemDisc - orderDisc);
      const taxRate = targetOrder.taxRate || 0;
      const taxAmount = Math.round((taxable * taxRate) / 100);
      const grandTotal = taxable + taxAmount;
      const costTotal = (targetOrder.costTotal || 0) + (sourceOrder.costTotal || 0);

      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', targetOrder.id), {
        items: combinedItems,
        subtotal,
        itemDiscountTotal: itemDisc,
        orderDiscount: orderDisc,
        taxAmount,
        grandTotal,
        costTotal,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orders', sourceOrder.id), {
        status: 'cancelled',
        cancelledReason: `Merged into ${targetOrder.orderNumber}`,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tables', mergeSource.id), {
        status: 'available',
        currentOrderId: '',
        currentOrderNumber: '',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      notify(`Merged ${sourceOrder.orderNumber} into ${targetOrder.orderNumber}`, 'success');
      setMergeSource(null);
      setMergeTargetId('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tables/merge');
    }
  };

  const handleSplitOrder = async () => {
    if (!splitOrder || !profile || splitLineIds.length === 0 || splitLineIds.length >= splitOrder.items.length) {
      notify('Select at least one item, leaving at least one on the original bill', 'error');
      return;
    }
    const moveItems = splitOrder.items.filter((i) => splitLineIds.includes(i.lineId));
    const keepItems = splitOrder.items.filter((i) => !splitLineIds.includes(i.lineId));
    const calcTotals = (items: typeof moveItems) => {
      const subtotal = items.reduce((s, i) => s + i.lineTotal + i.itemDiscount, 0);
      const itemDisc = items.reduce((s, i) => s + i.itemDiscount, 0);
      const taxRate = splitOrder.taxRate || 0;
      const taxAmount = Math.round((Math.max(0, subtotal - itemDisc) * taxRate) / 100);
      const grandTotal = Math.max(0, subtotal - itemDisc + taxAmount);
      const costTotal = items.reduce((s, i) => s + (i.costPrice || 0) * i.quantity, 0);
      return { subtotal, itemDisc, taxAmount, grandTotal, costTotal };
    };
    const keepT = calcTotals(keepItems);
    const moveT = calcTotals(moveItems);
    const newId = generateSafeId('ord');
    const splitSuffix = `${splitOrder.orderNumber}-B`;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', splitOrder.id), {
        items: keepItems,
        subtotal: keepT.subtotal,
        itemDiscountTotal: keepT.itemDisc,
        taxAmount: keepT.taxAmount,
        grandTotal: keepT.grandTotal,
        costTotal: keepT.costTotal,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'orders', newId), stripUndefined({
        invoiceNumber: `${splitOrder.invoiceNumber}-B`,
        orderNumber: splitSuffix,
        orderType: splitOrder.orderType,
        status: splitOrder.status,
        paymentStatus: 'unpaid',
        tableId: splitOrder.tableId,
        tableName: splitOrder.tableName,
        items: moveItems,
        subtotal: moveT.subtotal,
        itemDiscountTotal: moveT.itemDisc,
        orderDiscount: 0,
        taxRate: splitOrder.taxRate || 0,
        taxAmount: moveT.taxAmount,
        grandTotal: moveT.grandTotal,
        costTotal: moveT.costTotal,
        cashierId: profile.uid,
        cashierName: profile.fullName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
      await batch.commit();
      notify(`Bill split into ${splitOrder.orderNumber} and ${splitSuffix}`, 'success');
      setSplitOrder(null);
      setSplitLineIds([]);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders/split');
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Floor & Tables"
        subtitle="Manage seating occupancy, table transfers, bill merging, and splitting"
        actions={
          canManage && (
            <button type="button" onClick={openAdd} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Add Table
            </button>
          )
        }
      />

      {tables.length === 0 ? (
        <Surface>
          <EmptyState
            icon={LayoutGrid}
            title="No dining tables configured"
            description="Create tables to track dine-in occupancy, transfer orders, and merge or split bills."
            action={
              canManage && (
                <button type="button" onClick={openAdd} className={btnPrimaryClass}>
                  <Plus className="h-4 w-4" />
                  Add First Table
                </button>
              )
            }
          />
        </Surface>
      ) : (
        <div className="space-y-8">
          {sections.map(([sectionName, sectionTables]) => (
            <div key={sectionName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-black/[0.07] dark:border-white/[0.07] pb-2">
                <h2 className="text-sm font-semibold text-[#111114] dark:text-white">{sectionName}</h2>
                <span className="text-xs text-neutral-500 font-mono tabular-nums">
                  {sectionTables.filter((t) => t.status === 'available').length} free · {sectionTables.length} total
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {sectionTables.map((t) => {
                  const ord = activeOrderForTable(t);
                  const borderTone =
                    t.status === 'occupied'
                      ? 'border-[#E63946]/45'
                      : t.status === 'reserved'
                        ? 'border-[#D4AF37]/45'
                        : 'border-emerald-500/35';
                  return (
                    <div
                      key={t.id}
                      className={`rounded-2xl border ${borderTone} bg-white dark:bg-[#121216] p-5 flex flex-col justify-between gap-4`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold">{t.name}</h3>
                          <p className="text-xs text-neutral-500 flex items-center gap-1 mt-0.5">
                            <Users className="h-3.5 w-3.5" />
                            {t.capacity} seats
                          </p>
                        </div>
                        <StatusText
                          label={t.status.toUpperCase()}
                          tone={t.status === 'occupied' ? 'red' : t.status === 'reserved' ? 'gold' : 'green'}
                        />
                      </div>

                      {ord ? (
                        <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.04] p-3 text-xs space-y-1">
                          <div className="flex justify-between font-mono font-semibold">
                            <span>{ord.orderNumber}</span>
                            <span>{formatCurrency(ord.grandTotal, currency)}</span>
                          </div>
                          <p className="text-neutral-500">{ord.items.length} items · {ord.status}</p>
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-500">
                          {t.status === 'reserved' ? 'Reserved for upcoming guests' : 'Ready for seating'}
                        </p>
                      )}

                      <div className="flex items-center flex-wrap gap-1.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                        {t.status !== 'occupied' && (
                          <button
                            type="button"
                            onClick={() => void handleToggleReserve(t)}
                            className="px-2.5 py-1.5 rounded-lg text-xs border border-black/10 dark:border-white/12 hover:border-[#D4AF37] cursor-pointer"
                          >
                            {t.status === 'reserved' ? 'Release' : 'Reserve'}
                          </button>
                        )}
                        {ord && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setTransferSource(t);
                                setTransferTargetId('');
                              }}
                              className="p-1.5 rounded-lg border border-black/10 dark:border-white/12 hover:border-[#D4AF37] cursor-pointer"
                              title="Transfer order"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMergeSource(t);
                                setMergeTargetId('');
                              }}
                              className="p-1.5 rounded-lg border border-black/10 dark:border-white/12 hover:border-[#D4AF37] cursor-pointer"
                              title="Merge bill"
                            >
                              <GitMerge className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSplitOrder(ord);
                                setSplitLineIds([]);
                              }}
                              className="p-1.5 rounded-lg border border-black/10 dark:border-white/12 hover:border-[#D4AF37] cursor-pointer"
                              title="Split bill"
                            >
                              <Scissors className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {canManage && (
                          <div className="ml-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer"
                              aria-label="Edit table"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTable(t)}
                              className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer"
                              aria-label="Delete table"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Table Modal */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={editingTable ? 'Edit Table' : 'Add Dining Table'}
      >
        <form onSubmit={(e) => void saveTable(e)} className="space-y-4">
          <Field label="Table Name" required>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className={inputClass}
              placeholder="e.g. Table 09"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Section" required>
              <input
                type="text"
                required
                value={formSection}
                onChange={(e) => setFormSection(e.target.value)}
                className={inputClass}
                placeholder="Main Hall"
              />
            </Field>
            <Field label="Capacity" required>
              <input
                type="number"
                min="1"
                max="40"
                required
                value={formCapacity}
                onChange={(e) => setFormCapacity(Number(e.target.value))}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <Field label="Status">
            <select
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as TableStatus)}
              className={inputClass}
            >
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="reserved">Reserved</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTableModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Save Table
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        open={!!transferSource}
        onClose={() => setTransferSource(null)}
        title={`Transfer from ${transferSource?.name}`}
      >
        <div className="space-y-4">
          <Field label="Select Available Destination Table" required>
            <select
              value={transferTargetId}
              onChange={(e) => setTransferTargetId(e.target.value)}
              className={inputClass}
            >
              <option value="">Choose table…</option>
              {tables
                .filter((t) => t.id !== transferSource?.id && t.status === 'available')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.section} · {t.capacity} seats)
                  </option>
                ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTransferSource(null)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleTransferOrder()} className={btnPrimaryClass}>
              Transfer Order
            </button>
          </div>
        </div>
      </Modal>

      {/* Merge Modal */}
      <Modal
        open={!!mergeSource}
        onClose={() => setMergeSource(null)}
        title={`Merge Bill from ${mergeSource?.name}`}
        subtitle="Combines all line items into the destination table's active order."
      >
        <div className="space-y-4">
          <Field label="Destination Occupied Table" required>
            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className={inputClass}
            >
              <option value="">Choose occupied table…</option>
              {tables
                .filter((t) => t.id !== mergeSource?.id && activeOrderForTable(t))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.currentOrderNumber})
                  </option>
                ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMergeSource(null)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="button" onClick={() => void handleMergeBills()} className={btnPrimaryClass}>
              Merge Bills
            </button>
          </div>
        </div>
      </Modal>

      {/* Split Bill Modal */}
      <Modal
        open={!!splitOrder}
        onClose={() => setSplitOrder(null)}
        title={`Split Bill ${splitOrder?.orderNumber}`}
        subtitle="Select items to move into a separate ticket."
      >
        {splitOrder && (
          <div className="space-y-4">
            <div className="space-y-2">
              {splitOrder.items.map((item) => {
                const checked = splitLineIds.includes(item.lineId);
                return (
                  <label
                    key={item.lineId}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer ${
                      checked ? 'border-[#D4AF37] bg-[#D4AF37]/10' : 'border-black/10 dark:border-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSplitLineIds((prev) =>
                            checked ? prev.filter((id) => id !== item.lineId) : [...prev, item.lineId]
                          )
                        }
                      />
                      <span>{item.quantity}x {item.name}</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {formatCurrency(item.lineTotal, currency)}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSplitOrder(null)} className={btnSecondaryClass}>
                Cancel
              </button>
              <button type="button" onClick={() => void handleSplitOrder()} className={btnPrimaryClass}>
                Split Selected Items
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
