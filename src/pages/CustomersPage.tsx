import React, { useMemo, useState } from 'react';
import { Award, Edit2, Plus, Search, Trash2, Users } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatCurrency, formatDateTime } from '../lib/format';
import { Customer } from '../types';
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

export function CustomersPage() {
  const { profile } = useAuth();
  const { customers, orders, settings } = useData();
  const { notify, confirm } = useToast();
  const currency = settings.currency || 'PKR';
  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const customerOrders = useMemo(() => {
    if (!historyCustomer) return [];
    return orders.filter((o) => o.customerId === historyCustomer.id);
  }, [historyCustomer, orders]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email || '');
    setNotes(c.notes || '');
    setModalOpen(true);
  };

  const saveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const id = editing?.id || generateSafeId('cust');
    const payload = stripUndefined({
      name: name.trim().slice(0, 120),
      phone: phone.trim().slice(0, 40),
      email: email.trim().slice(0, 160),
      notes: notes.trim().slice(0, 400),
      totalOrders: editing?.totalOrders ?? 0,
      totalSpent: editing?.totalSpent ?? 0,
      loyaltyPoints: editing?.loyaltyPoints ?? 0,
      updatedAt: serverTimestamp(),
      ...(editing ? {} : { createdAt: serverTimestamp() }),
    });
    try {
      if (editing) {
        await updateDoc(doc(db, 'customers', id), payload);
        notify('Customer updated', 'success');
      } else {
        await setDoc(doc(db, 'customers', id), payload);
        notify('Customer added', 'success');
      }
      setModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editing ? OperationType.UPDATE : OperationType.CREATE, `customers/${id}`);
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Customers & Loyalty"
        subtitle="Track guest order history, lifetime spend, and loyalty points"
        actions={
          <button type="button" onClick={openAdd} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            Add Customer
          </button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or phone…"
          className={`${inputClass} pl-10 py-2`}
        />
      </div>

      <Surface className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Create customer profiles here or quickly during POS billing to track loyalty points."
            action={<button type="button" onClick={openAdd} className={btnPrimaryClass}>Add First Customer</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-xs text-neutral-500 text-left">
                  <th className="py-3 px-5 font-medium">Customer</th>
                  <th className="py-3 px-3 font-medium">Phone</th>
                  <th className="py-3 px-3 font-medium text-right">Orders</th>
                  <th className="py-3 px-3 font-medium text-right">Total Spend</th>
                  <th className="py-3 px-3 font-medium text-right">Points</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => setHistoryCustomer(c)}
                        className="font-semibold hover:text-[#D4AF37] text-left cursor-pointer"
                      >
                        {c.name}
                      </button>
                      {c.notes && <p className="text-xs text-neutral-500 truncate max-w-xs">{c.notes}</p>}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-neutral-500">{c.phone}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">{c.totalOrders}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatCurrency(c.totalSpent, currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#9F7A13] dark:text-[#E8C96A]">
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5" />
                        {c.loyaltyPoints}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(c)} className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer">
                        <Edit2 className="h-4 w-4" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({ title: `Delete ${c.name}?`, message: 'Removes customer profile from CRM.', confirmLabel: 'Delete', danger: true });
                            if (ok) await deleteDoc(doc(db, 'customers', c.id));
                          }}
                          className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer ml-1"
                        >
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Customer' : 'Add Customer'}>
        <form onSubmit={(e) => void saveCustomer(e)} className="space-y-4">
          <Field label="Full Name" required>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone" required>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Preferences / Notes">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Customer</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!historyCustomer}
        onClose={() => setHistoryCustomer(null)}
        title={historyCustomer?.name || ''}
        subtitle={`${historyCustomer?.phone} · ${historyCustomer?.loyaltyPoints ?? 0} loyalty points`}
        maxWidth="max-w-xl"
      >
        {customerOrders.length === 0 ? (
          <p className="text-sm text-neutral-500 py-6 text-center">No completed orders linked to this customer yet.</p>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {customerOrders.map((o) => (
              <div key={o.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-mono font-semibold">{o.invoiceNumber}</p>
                  <p className="text-xs text-neutral-500">{formatDateTime(o.createdAt, settings.timezone)} · {o.items.length} items</p>
                </div>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(o.grandTotal, currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
