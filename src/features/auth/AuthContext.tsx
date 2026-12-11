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
  isSuspended: boolean;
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

  const loadUserData = useCallback(async (user: FirebaseUser | null) => {
    if (!user) {
      setProfile(null);
      setMemberships([]);
      setActiveOrgId(null);
      setLoading(false);
      return;
    }

    try {
      const [userProfile, userOrgs] = await Promise.all([
        getUserProfile(user.uid),
        listUserOrganisations(user.uid).catch(() => []),
      ]);
      setProfile(userProfile);
      setMemberships(userOrgs);
      setActiveOrgId((prev) => {
        if (prev && userOrgs.some((m) => m.organisation.id === prev)) return prev;
        return userOrgs[0]?.organisation.id ?? null;
      });
    } catch {
      setProfile(null);
      setMemberships([]);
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
    await loadUserData(firebaseUser);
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
      isSuspended: profile?.status === 'SUSPENDED',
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
