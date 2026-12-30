import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { isPlatformAdminRole } from '@/domain/roles';
import type { UserProfile } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { getUserProfile, logoutAccount } from '@/services/authService';
import {
  listUserOrganisations,
  type UserOrganisationMembership,
} from '@/services/organisationService';

export interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  memberships: UserOrganisationMembership[];
  activeOrgId: string | null;
  activeMembership: UserOrganisationMembership | null;
  loading: boolean;
  sessionError: string | null;
  isSuspended: boolean;
  isDeletionRequested: boolean;
  isPlatformAdmin: boolean;
  setActiveOrgId: (orgId: string | null) => void;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<UserOrganisationMembership[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadUserData = useCallback(async (user: FirebaseUser | null) => {
    if (!user) {
      setProfile(null);
      setMemberships([]);
      setActiveOrgId(null);
      setSessionError(null);
      setLoading(false);
      return;
    }

    setSessionError(null);
    try {
      const [userProfile, orgResult] = await Promise.allSettled([
        getUserProfile(user.uid),
        listUserOrganisations(user.uid),
      ]);

      if (userProfile.status === 'fulfilled') {
        setProfile(userProfile.value);
      } else {
        setProfile(null);
        setSessionError('Unable to load your user profile from Firestore.');
      }

      if (orgResult.status === 'fulfilled') {
        const userOrgs = orgResult.value;
        setMemberships(userOrgs);
        setActiveOrgId((prev) => {
          if (prev && userOrgs.some((m) => m.organisation.id === prev)) return prev;
          return userOrgs[0]?.organisation.id ?? null;
        });
      } else {
        setMemberships([]);
        setSessionError((prev) => prev ?? 'Unable to load organisation memberships.');
      }
    } catch {
      setProfile(null);
      setMemberships([]);
      setSessionError('Session verification failed. Please retry or sign in again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const { auth } = getFirebaseServices();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void loadUserData(user);
    });
    return () => unsubscribe();
  }, [loadUserData]);

  const refreshSession = useCallback(async () => {
    const { auth } = getFirebaseServices();
    const target = auth.currentUser ?? firebaseUser;
    if (target && typeof target.reload === 'function') {
      try {
        await target.reload();
      } catch {
        // Keep existing Auth object if offline/reload fails; Firestore refresh still runs below
      }
    }
    const refreshedUser = auth.currentUser ?? firebaseUser;
    setFirebaseUser(refreshedUser);
    await loadUserData(refreshedUser);
  }, [firebaseUser, loadUserData]);

  const signOut = useCallback(async () => {
    await logoutAccount();
  }, []);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.organisation.id === activeOrgId) ?? null,
    [memberships, activeOrgId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      memberships,
      activeOrgId,
      activeMembership,
      loading,
      sessionError,
      isSuspended: profile?.status === 'SUSPENDED',
      isDeletionRequested: profile?.status === 'DELETION_REQUESTED',
      isPlatformAdmin: isPlatformAdminRole(profile?.platformRole),
      setActiveOrgId,
      refreshSession,
      signOut,
    }),
    [
      firebaseUser,
      profile,
      memberships,
      activeOrgId,
      activeMembership,
      loading,
      sessionError,
      refreshSession,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
