import React, { useState } from 'react';
import { Shield, Trash2, UserPlus, Users } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { logAudit } from '../lib/audit';
import { db, emailToKey, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatDateTime } from '../lib/format';
import { ROLE_LABELS, UserProfile, UserRole } from '../types';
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

export function StaffPage() {
  const { profile } = useAuth();
  const { staffUsers, staffInvites, auditLogs, settings } = useData();
  const { notify, confirm } = useToast();
  const isOwner = profile?.role === 'owner';

  const [tab, setTab] = useState<'active' | 'invites' | 'audit'>('active');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invPhone, setInvPhone] = useState('');
  const [invRole, setInvRole] = useState<UserRole>('cashier');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !invEmail.trim() || !invName.trim()) return;
    const normalizedEmail = invEmail.trim().toLowerCase();
    const key = emailToKey(normalizedEmail);
    const trimmedPhone = invPhone.trim().slice(0, 40);
    const existingInvite = staffInvites.find((i) => i.id === key);

    try {
      const baseFields = stripUndefined({
        email: normalizedEmail.slice(0, 160),
        fullName: invName.trim().slice(0, 120),
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        role: invRole,
        status: 'active',
        invitedById: profile.uid,
        updatedAt: serverTimestamp(),
      });

      if (existingInvite) {
        await updateDoc(doc(db, 'staffInvites', key), baseFields);
      } else {
        await setDoc(doc(db, 'staffInvites', key), {
          ...baseFields,
          createdAt: serverTimestamp(),
        });
      }

      void logAudit(
        profile,
        existingInvite ? 'staff_invite_updated' : 'staff_invited',
        'Staff',
        `${existingInvite ? 'Updated invite for' : 'Invited'} ${normalizedEmail} as ${invRole}`,
        key
      );
      notify(
        existingInvite ? 'Staff invite updated' : 'Staff invite created',
        'success',
        `${normalizedEmail} can now sign in with Google.`
      );
      setInviteOpen(false);
      setInvEmail('');
      setInvName('');
      setInvPhone('');
    } catch (error) {
      notify(
        'Could not save staff invite',
        'error',
        error instanceof Error ? error.message : 'Permission denied'
      );
      handleFirestoreError(
        error,
        existingInvite ? OperationType.UPDATE : OperationType.CREATE,
        `staffInvites/${key}`
      );
    }
  };

  const changeRole = async (user: UserProfile, nextRole: UserRole) => {
    if (!isOwner || !profile) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      void logAudit(profile, 'role_changed', 'Staff', `Changed ${user.email} role to ${nextRole}`, user.uid);
      notify('Role updated', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const toggleStatus = async (user: UserProfile) => {
    if (!isOwner || !profile || user.uid === profile.uid) return;
    const next = user.status === 'active' ? 'disabled' : 'active';
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      void logAudit(profile, 'staff_status', 'Staff', `${next} account for ${user.email}`, user.uid);
      notify(`Account ${next}`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Staff & Audit Logs"
        subtitle="Owner-controlled private access, roles, and immutable activity history"
        actions={
          isOwner && (
            <button type="button" onClick={() => setInviteOpen(true)} className={btnPrimaryClass}>
              <UserPlus className="h-4 w-4" />
              Invite Staff
            </button>
          )
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5 w-fit">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            tab === 'active' ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm' : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          Staff ({staffUsers.length})
        </button>
        {isOwner && (
          <>
            <button
              type="button"
              onClick={() => setTab('invites')}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                tab === 'invites' ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm' : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Pre-Authorized ({staffInvites.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                tab === 'audit' ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm' : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Audit Logs ({auditLogs.length})
            </button>
          </>
        )}
      </div>

      {tab === 'active' && (
        <Surface className="overflow-hidden">
          {staffUsers.length === 0 ? (
            <EmptyState icon={Users} title="No staff profiles" description="Invited team members will appear here once they sign in." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-xs text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Name</th>
                    <th className="py-3 px-3 font-medium">Email</th>
                    <th className="py-3 px-3 font-medium">Role</th>
                    <th className="py-3 px-3 font-medium">Joined</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {staffUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-3 px-5 font-semibold">{u.fullName}</td>
                      <td className="py-3 px-3 text-xs text-neutral-500">{u.email}</td>
                      <td className="py-3 px-3">
                        {isOwner && u.uid !== profile?.uid ? (
                          <select
                            value={u.role}
                            onChange={(e) => void changeRole(u, e.target.value as UserRole)}
                            className="rounded-md border border-black/10 dark:border-white/12 bg-transparent px-2 py-1 text-xs"
                          >
                            {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k} className="bg-[#141418] text-white">{lbl}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium">{ROLE_LABELS[u.role]}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-neutral-500">{u.joiningDate || '—'}</td>
                      <td className="py-3 px-3">
                        <StatusText label={u.status === 'active' ? 'Active' : 'Disabled'} tone={u.status === 'active' ? 'green' : 'red'} />
                      </td>
                      <td className="py-3 px-5 text-right">
                        {isOwner && u.uid !== profile?.uid && (
                          <button
                            type="button"
                            onClick={() => void toggleStatus(u)}
                            className="text-xs px-3 py-1 rounded-md border border-black/10 dark:border-white/15 hover:border-[#D4AF37] cursor-pointer"
                          >
                            {u.status === 'active' ? 'Disable' : 'Enable'}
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
      )}

      {tab === 'invites' && (
        <Surface className="overflow-hidden">
          {staffInvites.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="No pending invites"
              description="Pre-authorize a staff member's verified Google email to grant portal access."
              action={<button type="button" onClick={() => setInviteOpen(true)} className={btnPrimaryClass}>Invite Staff</button>}
            />
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              {staffInvites.map((inv) => (
                <div key={inv.id} className="p-4 px-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{inv.fullName}</p>
                    <p className="text-xs text-neutral-500">{inv.email} · {ROLE_LABELS[inv.role]}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({ title: 'Revoke invite?', message: `Remove pre-authorization for ${inv.email}.`, confirmLabel: 'Revoke', danger: true });
                      if (ok) await deleteDoc(doc(db, 'staffInvites', inv.id));
                    }}
                    className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {tab === 'audit' && (
        <Surface className="overflow-hidden">
          {auditLogs.length === 0 ? (
            <EmptyState icon={Shield} title="No audit events yet" description="Sensitive operations are automatically recorded here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Time</th>
                    <th className="py-3 px-3 font-medium">Actor</th>
                    <th className="py-3 px-3 font-medium">Module</th>
                    <th className="py-3 px-3 font-medium">Action</th>
                    <th className="py-3 px-5 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-5 text-neutral-500 whitespace-nowrap">{formatDateTime(l.createdAt, settings.timezone)}</td>
                      <td className="py-3 px-3 font-medium">{l.actorName} ({l.actorRole})</td>
                      <td className="py-3 px-3 text-neutral-500">{l.module}</td>
                      <td className="py-3 px-3 font-mono">{l.action}</td>
                      <td className="py-3 px-5 text-neutral-600 dark:text-neutral-300">{l.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Staff Member" subtitle="Staff sign in using their authorized Google account.">
        <form onSubmit={(e) => void handleInvite(e)} className="space-y-4">
          <Field label="Full Name" required>
            <input type="text" required value={invName} onChange={(e) => setInvName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Google Email Address" required>
            <input type="email" required value={invEmail} onChange={(e) => setInvEmail(e.target.value)} className={inputClass} placeholder="staff@gmail.com" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <input type="tel" value={invPhone} onChange={(e) => setInvPhone(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Role" required>
              <select value={invRole} onChange={(e) => setInvRole(e.target.value as UserRole)} className={inputClass}>
                <option value="manager">Manager</option>
                <option value="cashier">Cashier</option>
                <option value="kitchen">Kitchen Staff</option>
                <option value="owner">Owner</option>
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInviteOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Authorize Account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
