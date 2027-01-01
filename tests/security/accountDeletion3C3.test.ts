import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { registrationRules } from './registrationModes';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import { registerAccount, requestAccountDeletion } from '@/services/authService';

const services = vi.hoisted(() => ({
  get: vi.fn(), create: vi.fn(), verify: vi.fn(), setProfile: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: services.create,
  sendEmailVerification: services.verify,
  updateProfile: services.setProfile,
}));
vi.mock('@/infrastructure/firebase/client', () => ({ getFirebaseServices: services.get }));

const denyFixture = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} { allow read, update: if request.auth.uid == uid; }
    match /auditLogs/{id} { allow create: if false; }
  }
}`;

describe.each(['A', 'D', 'deny'] as const)('Deletion request, local emulator %s', (stage) => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-rb-deletion-' + stage.toLowerCase(),
      firestore: {
        host: '127.0.0.1',
        port: 8080,
        rules: stage === 'deny' ? denyFixture : registrationRules(stage, false),
      },
    });
    await env.clearFirestore();
  });

  afterAll(async () => {
    await env?.cleanup();
  });

  async function setup(uid: string, status: string) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', uid), {
        uid, platformRole: 'USER', status, displayName: 'Fixture',
      });
    });
    const db = env.authenticatedContext(uid).firestore();
    services.get.mockReturnValue({ auth: { currentUser: { uid } }, db });
  }

  async function inspect(uid: string) {
    let result!: { status: string; updatedAt?: string; logs: Record<string, unknown>[] };
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const profile = (await getDoc(doc(db, 'users', uid))).data()!;
      const logs = (await getDocs(collection(db, 'auditLogs'))).docs
        .map((entry) => entry.data()).filter((entry) => entry.actorUid === uid);
      result = { status: profile.status, updatedAt: profile.updatedAt, logs };
    });
    return result;
  }

  if (stage === 'deny') {
    it('leaves the profile unchanged when the audit write fails', async () => {
      await setup('failed', 'ACTIVE');
      await expect(requestAccountDeletion('failed')).rejects.toMatchObject({ code: 'permission-denied' });
      expect(await inspect('failed')).toEqual({ status: 'ACTIVE', logs: [] });
    });
    return;
  }

  it('persists the displayed versions and audit even if the verification email fails', async () => {
    const uid = 'signup';
    const db = env.authenticatedContext(uid).firestore();
    const user = { uid, email: 'fixture@example.invalid' };
    services.get.mockReturnValue({ auth: { currentUser: null }, db });
    services.create.mockResolvedValueOnce({ user });
    services.verify.mockRejectedValueOnce(new Error('mail offline'));
    const profile = await registerAccount({
      email: user.email, displayName: 'Fixture', password: 'test-only-fixture',
      countryCode: 'NG', locale: 'en-NG', acceptedTerms: true,
    });
    expect(services.verify).toHaveBeenCalledWith(user);
    const stored = (await getDoc(doc(db, 'users', uid))).data()!;
    expect(stored.latestPolicyAcceptanceId).toBe(profile.latestPolicyAcceptanceId);
    const receipt = await getDoc(doc(db, 'users', uid, 'policyAcceptances', stored.latestPolicyAcceptanceId));
    expect(receipt.data()).toMatchObject({
      uid, termsVersion: CURRENT_TERMS_VERSION, privacyVersion: CURRENT_PRIVACY_VERSION,
      source: 'REGISTRATION', acceptedAt: stored.termsAcceptedAt,
    });
    expect((await inspect(uid)).logs).toMatchObject([{
      action: 'ACCOUNT_REGISTERED', metadata: { policyAcceptanceId: receipt.id },
    }]);
  });

  it('accepts a single request for an active user', async () => {
    await setup('single', 'ACTIVE');
    await requestAccountDeletion('single');
    const state = await inspect('single');
    expect(state.status).toBe('DELETION_REQUESTED');
    expect(state.logs).toHaveLength(1);
  });

  it('records one audit entry across concurrent requests and a later retry', async () => {
    await setup('owner', 'ACTIVE');
    await Promise.all([requestAccountDeletion('owner'), requestAccountDeletion('owner')]);
    await requestAccountDeletion('owner');
    const state = await inspect('owner');
    expect(state.status).toBe('DELETION_REQUESTED');
    expect(state.updatedAt).toEqual(expect.any(String));
    expect(state.logs).toEqual([{
      actorUid: 'owner', organisationId: null, targetCollection: 'users', targetId: 'owner',
      action: 'ACCOUNT_DELETION_REQUESTED', createdAt: state.updatedAt, metadata: {},
    }]);
  });

  it('rejects another account, a missing profile, suspended and signed-out requests', async () => {
    await setup('blocked', 'SUSPENDED');
    await expect(requestAccountDeletion('other')).rejects.toThrow(/Sign in/);
    await expect(requestAccountDeletion('blocked')).rejects.toThrow(/not active/);
    expect(await inspect('blocked')).toEqual({ status: 'SUSPENDED', logs: [] });
    services.get.mockReturnValue({
      auth: { currentUser: { uid: 'missing' } }, db: env.authenticatedContext('missing').firestore(),
    });
    await expect(requestAccountDeletion('missing')).rejects.toThrow(/unavailable/);
    services.get.mockReturnValue({ auth: { currentUser: null } });
    await expect(requestAccountDeletion('blocked')).rejects.toThrow(/Sign in/);
  });
});
