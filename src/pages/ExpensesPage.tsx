import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Receipt, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { logAudit } from '../lib/audit';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatCurrency } from '../lib/format';
import { Expense, EXPENSE_CATEGORIES, ExpenseCategory, PaymentMethod } from '../types';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  Surface,
} from '../components/ui/Primitives';

export function ExpensesPage() {
  const { profile } = useAuth();
  const { expenses, settings } = useData();
  const { notify, confirm } = useToast();
  const currency = settings.currency || 'PKR';
  const isOwner = profile?.role === 'owner';

  const [catFilter, setCatFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>('Purchases');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () => expenses.filter((e) => catFilter === 'all' || e.category === catFilter),
    [expenses, catFilter]
  );

  const totalFiltered = useMemo(
    () => filtered.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [filtered]
  );

  const openAdd = () => {
    setEditing(null);
    setCategory('Purchases');
    setTitle('');
    setAmount('');
    setDate(new Date().toISOString().slice(0, 10));
    setMethod('cash');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (ex: Expense) => {
    setEditing(ex);
    setCategory(ex.category);
    setTitle(ex.title);
    setAmount(String(ex.amount));
    setDate(ex.expenseDate);
    setMethod(ex.paymentMethod);
    setNotes(ex.notes || '');
    setModalOpen(true);
  };

  const saveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !title.trim()) return;
    const id = editing?.id || generateSafeId('exp');
    const payload = stripUndefined({
      category,
      title: title.trim().slice(0, 160),
      amount: Math.max(0, Number(amount) || 0),
      expenseDate: date,
      paymentMethod: method,
      notes: notes.trim().slice(0, 400),
      createdById: editing?.createdById || profile.uid,
      createdByName: editing?.createdByName || profile.fullName,
      updatedAt: serverTimestamp(),
      ...(editing ? {} : { createdAt: serverTimestamp() }),
    });
    try {
      if (editing) {
        await updateDoc(doc(db, 'expenses', id), payload);
        notify('Expense updated', 'success');
      } else {
        await setDoc(doc(db, 'expenses', id), payload);
        notify('Expense logged', 'success');
      }
      void logAudit(profile, editing ? 'expense_updated' : 'expense_added', 'Expenses', `${category}: ${title} (${currency} ${amount})`, id);
      setModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editing ? OperationType.UPDATE : OperationType.CREATE, `expenses/${id}`);
    }
  };

  const removeExpense = async (ex: Expense) => {
    if (!isOwner) {
      notify('Only the Owner can delete expense records', 'error');
      return;
    }
    const ok = await confirm({
      title: `Delete "${ex.title}"?`,
      message: `Removes ${formatCurrency(ex.amount, currency)} from expense records.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'expenses', ex.id));
      notify('Expense deleted', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${ex.id}`);
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Expense Ledger"
        subtitle={`Filtered total: ${formatCurrency(totalFiltered, currency)}`}
        actions={
          <button type="button" onClick={openAdd} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        }
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
            catFilter === 'all'
              ? 'gold-btn'
              : 'bg-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.08] text-neutral-600 dark:text-neutral-300'
          }`}
        >
          All
        </button>
        {EXPENSE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              catFilter === cat
                ? 'gold-btn'
                : 'bg-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.08] text-neutral-600 dark:text-neutral-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses recorded"
            description="Log rent, utilities, salaries, purchases, and maintenance for accurate net profit reporting."
            action={<button type="button" onClick={openAdd} className={btnPrimaryClass}>Log First Expense</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-xs text-neutral-500 text-left">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium">Description</th>
                  <th className="py-3 px-3 font-medium">Method</th>
                  <th className="py-3 px-3 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                {filtered.map((ex) => (
                  <tr key={ex.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-5 font-mono text-xs text-neutral-500 whitespace-nowrap">{ex.expenseDate}</td>
                    <td className="py-3 px-3 text-xs font-medium">{ex.category}</td>
                    <td className="py-3 px-3">
                      <p className="font-semibold">{ex.title}</p>
                      {ex.notes && <p className="text-xs text-neutral-500">{ex.notes}</p>}
                    </td>
                    <td className="py-3 px-3 text-xs uppercase text-neutral-500">{ex.paymentMethod.replace('_', ' ')}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatCurrency(ex.amount, currency)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(ex)} className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer">
                        <Edit2 className="h-4 w-4" />
                      </button>
                      {isOwner && (
                        <button type="button" onClick={() => void removeExpense(ex)} className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer ml-1">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Expense' : 'Record Expense'}>
        <form onSubmit={(e) => void saveExpense(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" required>
              <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputClass}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Date" required>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
          </div>
          <Field label="Title / Description" required>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="e.g. Monthly gas cylinder refill" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Amount (${currency})`} required>
              <input type="number" min="0" step="any" required value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Payment Method">
              <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </Field>
          </div>
          <Field label="Notes">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
