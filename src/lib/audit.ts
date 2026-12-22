import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, generateSafeId, handleFirestoreError, OperationType } from './firebase';
import { UserProfile } from '../types';

export async function logAudit(
  actor: UserProfile,
  action: string,
  module: string,
  summary: string,
  targetId?: string
): Promise<void> {
  const id = generateSafeId('audit');
  const payload: Record<string, unknown> = {
    actorId: actor.uid,
    actorName: actor.fullName.slice(0, 120),
    actorRole: actor.role,
    action: action.slice(0, 80),
    module: module.slice(0, 60),
    summary: summary.slice(0, 400),
    createdAt: serverTimestamp(),
  };
  if (targetId) {
    payload.targetId = targetId.slice(0, 128);
  }
  try {
    await setDoc(doc(db, 'auditLogs', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${id}`);
  }
}
