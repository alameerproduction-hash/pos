import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_OWNER_EMAIL,
  db,
  emailToKey,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { StaffInvite, UserProfile } from '../types';

type AccessState = 'loading' | 'signed_out' | 'unauthorized' | 'disabled' | 'authorized';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  accessState: AccessState;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accessState, setAccessState] = useState<AccessState>('loading');
  const [authError, setAuthError] = useState<string | null>(null);

  const resolveUserProfile = useCallback(async (user: User | null) => {
    setFirebaseUser(user);
    setAuthError(null);

    if (!user) {
      setProfile(null);
      setAccessState('signed_out');
      return;
    }

    if (!user.email || !user.emailVerified) {
      setProfile(null);
      setAccessState('unauthorized');
      setAuthError('A verified email account is required to access MUDASSAR KITCHEN.');
      return;
    }

    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        setProfile(data);
        if (data.status === 'disabled') {
          setAccessState('disabled');
        } else {
          setAccessState('authorized');
        }
        return;
      }

      // Auto-bootstrap designated restaurant owner
      if (user.email.toLowerCase() === BOOTSTRAP_OWNER_EMAIL.toLowerCase()) {
        const ownerPayload = {
          uid: user.uid,
          fullName: (user.displayName || 'Mudassar Owner').slice(0, 120),
          email: user.email,
          role: 'owner' as const,
          status: 'active' as const,
          joiningDate: new Date().toISOString().slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, ownerPayload);
        const createdSnap = await getDoc(userRef);
        setProfile(createdSnap.data() as UserProfile);
        setAccessState('authorized');
        return;
      }

      // Check owner-created staff invite
      const inviteKey = emailToKey(user.email);
      const inviteRef = doc(db, 'staffInvites', inviteKey);
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists()) {
        const invite = inviteSnap.data() as StaffInvite;
        if (invite.status === 'active' && invite.email.toLowerCase() === user.email.toLowerCase()) {
          const staffPayload: Record<string, unknown> = {
            uid: user.uid,
            fullName: (invite.fullName || user.displayName || 'Staff Member').slice(0, 120),
            email: user.email,
            role: invite.role,
            status: 'active',
            joiningDate: new Date().toISOString().slice(0, 10),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (invite.phone) {
            staffPayload.phone = invite.phone;
          }
          await setDoc(userRef, staffPayload);
          const createdSnap = await getDoc(userRef);
          setProfile(createdSnap.data() as UserProfile);
          setAccessState('authorized');
          return;
        }
      }

      // Not invited or disabled
      setProfile(null);
      setAccessState('unauthorized');
    } catch (error) {
      console.error('Auth resolution error:', error);
      setAuthError(
        error instanceof Error ? error.message : 'Unable to verify staff authorization.'
      );
      setAccessState('unauthorized');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      void resolveUserProfile(user);
    });
    return unsubscribe;
  }, [resolveUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(error instanceof Error ? error.message : 'Sign-in failed. Please try again.');
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      setProfile(null);
      setAccessState('signed_out');
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'auth/signOut');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await resolveUserProfile(auth.currentUser);
    }
  }, [resolveUserProfile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        accessState,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
