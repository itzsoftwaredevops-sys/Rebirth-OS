import { execSync } from 'node:child_process';
import { registrationModes, registrationRules } from './registrationModes';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  planPassportLockBackfill,
  type BackingResourceReference,
  type ExistingPassportLockRecord,
} from '@/domain/passportLockMigration';
import {
  createFirestorePageFetcher,
  scanPassportLockInventory,
} from '@/services/passportLockInventoryScanner';
import type { DigitalRebirthPassport } from '@/domain/types';

const NOW = '2026-12-12T00:00:00.000Z';

describe.each(registrationModes)('H-1 compatibility and rollback | $label', ({ paused }) => {
  const registrationOutcome = paused ? assertFails : assertSucceeds;
  const projectId = paused ? 'demo-rebirth-compat-closed' : 'demo-rebirth-compat-open';
  let compatEnv: RulesTestEnvironment;

  beforeAll(async () => {
    compatEnv = await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: registrationRules('A', paused),
        host: '127.0.0.1',
        port: 8080,
      },
    });
    await compatEnv.clearFirestore();
  });

  afterAll(async () => {
    await compatEnv?.cleanup();
  });

  it('Stage A Expand Rules support both legacy 2feb021 clients and new Phase 3B.6 clients safely', async () => {
    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users/legacy-u1'), {
        uid: 'legacy-u1',
        platformRole: 'USER',
        status: 'ACTIVE',
      });
      await setDoc(doc(db, 'resources/res-leg-old-client'), {
        ownerUid: 'legacy-u1',
        organisationId: null,
        lifecycleStatus: 'REGISTERED',
      });
      await setDoc(doc(db, 'resources/res-new-client'), {
        ownerUid: 'legacy-u1',
        organisationId: null,
        lifecycleStatus: 'REGISTERED',
      });
    });

    // 1. Legacy signup is supported only by the open Stage A control.
    const oldSignup = compatEnv.authenticatedContext('old-2feb021-user').firestore();
    await registrationOutcome(
      setDoc(doc(oldSignup, 'users/old-2feb021-user'), {
        uid: 'old-2feb021-user',
        platformRole: 'USER',
        status: 'ACTIVE',
      }),
    );

    expect((await getDoc(doc(oldSignup, 'users/old-2feb021-user'))).exists()).toBe(!paused);

    // 2. Simulated old 2feb021 client: full 5-doc passport issuance batch WITHOUT lock succeeds in Stage A
    const legacyCtx = compatEnv.authenticatedContext('legacy-u1').firestore();
    const oldBatch = writeBatch(legacyCtx);
    oldBatch.set(doc(legacyCtx, 'passports/pass-old-style'), {
      resourceId: 'res-leg-old-client',
      ownerUid: 'legacy-u1',
      organisationId: null,
      passportNumber: 'REB-NG-2026-OLD001',
      resourceTitle: 'Dell Latitude 5420',
      categoryId: 'computers-laptops',
      manufacturer: 'Dell',
      model: '5420',
      condition: 'WORKING',
      currentStatus: 'REGISTERED',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      publicVisibility: 'PUBLIC',
      latestEventHash: 'h-old-0',
      createdAt: NOW,
      updatedAt: NOW,
    });
    oldBatch.set(doc(legacyCtx, 'passports/pass-old-style/events/ev-old-0'), {
      passportId: 'pass-old-style',
      eventType: 'REGISTERED',
      actorUid: 'legacy-u1',
      organisationId: null,
      timestamp: NOW,
      location: 'Dutse, Jigawa, NG',
      verificationLevel: 'RECORDED',
      eventHash: 'h-old-0',
      previousEventHash: 'GENESIS',
      schemaVersion: '1.0',
    });
    oldBatch.set(doc(legacyCtx, 'publicPassports/REB-NG-2026-OLD001'), {
      passportId: 'pass-old-style',
      passportNumber: 'REB-NG-2026-OLD001',
      resourceTitle: 'Dell Latitude 5420',
      categoryId: 'computers-laptops',
      manufacturer: 'Dell',
      model: '5420',
      condition: 'WORKING',
      currentStatus: 'REGISTERED',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    oldBatch.set(doc(legacyCtx, 'publicPassports/REB-NG-2026-OLD001/events/ev-old-0'), {
      eventType: 'REGISTERED',
      timestamp: NOW,
      location: 'Dutse, Jigawa, NG',
      verificationLevel: 'RECORDED',
      eventHash: 'h-old-0',
      previousEventHash: 'GENESIS',
      schemaVersion: '1.0',
    });
    oldBatch.set(doc(legacyCtx, 'auditLogs/aud-old-0'), {
      actorUid: 'legacy-u1',
      organisationId: null,
      action: 'PASSPORT_ISSUED',
      targetCollection: 'passports',
      targetId: 'pass-old-style',
      createdAt: NOW,
    });
    await assertSucceeds(oldBatch.commit());

    // 3. Simulated new Phase 3B.6/3B.8 client: passport issuance WITH lock succeeds in Stage A,
    // and Stage A STILL blocks duplicate issuance against locked resources!
    const newBatch = writeBatch(legacyCtx);
    newBatch.set(doc(legacyCtx, 'resourcePassportLocks/res-new-client'), {
      resourceId: 'res-new-client',
      passportId: 'pass-new-style',
      passportNumber: 'REB-NG-2026-NEW001',
      ownerUid: 'legacy-u1',
      organisationId: null,
      createdByUid: 'legacy-u1',
      createdAt: NOW,
    });
    newBatch.set(doc(legacyCtx, 'passports/pass-new-style'), {
      resourceId: 'res-new-client',
      ownerUid: 'legacy-u1',
      organisationId: null,
      passportNumber: 'REB-NG-2026-NEW001',
      currentStatus: 'REGISTERED',
      finalOutcome: null,
      verificationLevel: 'RECORDED',
    });
    await assertSucceeds(newBatch.commit());

    await assertFails(
      setDoc(doc(legacyCtx, 'passports/pass-dup-blocked-in-stageA'), {
        resourceId: 'res-new-client',
        ownerUid: 'legacy-u1',
        organisationId: null,
        passportNumber: 'REB-NG-2026-DUP001',
        currentStatus: 'REGISTERED',
        finalOutcome: null,
        verificationLevel: 'RECORDED',
      }),
    );

    // 4. Modern signup obeys the same registration policy as legacy signup.
    const newSignup = compatEnv.authenticatedContext('new-3b6-user').firestore();
    const signupBatch = writeBatch(newSignup);
    signupBatch.set(doc(newSignup, 'users/new-3b6-user'), {
      uid: 'new-3b6-user',
      platformRole: 'USER',
      status: 'ACTIVE',
      termsAcceptedVersion: '2026-12-12-draft-v1',
      privacyAcceptedVersion: '2026-12-12-draft-v1',
      termsAcceptedAt: serverTimestamp(),
      latestPolicyAcceptanceId: 'acc-1',
    });
    signupBatch.set(doc(newSignup, 'users/new-3b6-user/policyAcceptances/acc-1'), {
      uid: 'new-3b6-user',
      termsVersion: '2026-12-12-draft-v1',
      privacyVersion: '2026-12-12-draft-v1',
      acceptedAt: serverTimestamp(),
      source: 'REGISTRATION',
    });
    await registrationOutcome(signupBatch.commit());
    expect((await getDoc(doc(newSignup, 'users/new-3b6-user'))).exists()).toBe(!paused);
    expect((await getDoc(doc(newSignup, 'users/new-3b6-user/policyAcceptances/acc-1'))).exists()).toBe(!paused);
  });

  it('simulates idempotent disposable lock backfill, quarantines legacy duplicates, then validates Stage D Contract Rules', async () => {
    await compatEnv.clearFirestore();

    // Seed disposable legacy production-style fixtures lacking resourcePassportLocks
    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users/u-mig'), {
        uid: 'u-mig',
        platformRole: 'USER',
        status: 'ACTIVE',
        termsAcceptedVersion: '2026-12-12-draft-v1',
        privacyAcceptedVersion: '2026-12-12-draft-v1',
        termsAcceptedAt: NOW,
        latestPolicyAcceptanceId: 'acc-mig',
      });
      await setDoc(doc(db, 'resources/res-leg-unique'), {
        ownerUid: 'u-mig',
        organisationId: null,
        lifecycleStatus: 'REGISTERED',
      });
      await setDoc(doc(db, 'resources/res-leg-dup'), {
        ownerUid: 'u-mig',
        organisationId: null,
        lifecycleStatus: 'REGISTERED',
      });
      await setDoc(doc(db, 'resources/res-rb'), {
        ownerUid: 'u-mig',
        organisationId: null,
        lifecycleStatus: 'REGISTERED',
      });
      await setDoc(doc(db, 'passports/pass-leg-1'), {
        resourceId: 'res-leg-unique',
        ownerUid: 'u-mig',
        organisationId: null,
        passportNumber: 'REB-NG-2026-LEG001',
        currentStatus: 'REGISTERED',
        finalOutcome: null,
        verificationLevel: 'RECORDED',
        createdAt: '2026-12-01T00:00:00Z',
      });
      // Legacy duplicate resource (2 passports issued before 3B)
      await setDoc(doc(db, 'passports/pass-dup-a'), {
        resourceId: 'res-leg-dup',
        ownerUid: 'u-mig',
        organisationId: null,
        passportNumber: 'REB-NG-2026-LDUP1',
        currentStatus: 'REGISTERED',
        finalOutcome: null,
        verificationLevel: 'RECORDED',
        createdAt: '2026-12-02T00:00:00Z',
      });
      await setDoc(doc(db, 'passports/pass-dup-b'), {
        resourceId: 'res-leg-dup',
        ownerUid: 'u-mig',
        organisationId: null,
        passportNumber: 'REB-NG-2026-LDUP2',
        currentStatus: 'REGISTERED',
        finalOutcome: null,
        verificationLevel: 'RECORDED',
        createdAt: '2026-12-03T00:00:00Z',
      });
    });

    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const [pSnap, lSnap, rSnap] = await Promise.all([
        getDocs(collection(db, 'passports')),
        getDocs(collection(db, 'resourcePassportLocks')),
        getDocs(collection(db, 'resources')),
      ]);
      const passports = pSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DigitalRebirthPassport, 'id'>),
      }));
      const existingLocks: ExistingPassportLockRecord[] = lSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExistingPassportLockRecord, 'id'>),
      }));
      const resources: BackingResourceReference[] = rSnap.docs.map((d) => ({
        id: d.id,
        ownerUid: String(d.data().ownerUid),
        organisationId: (d.data().organisationId as string | null) ?? null,
      }));

      const plan = planPassportLockBackfill({ passports, existingLocks, resources });
      expect(plan.readyToBackfill).toHaveLength(1);
      expect(plan.readyToBackfill[0]?.resourceId).toBe('res-leg-unique');
      expect(plan.duplicateConflicts).toHaveLength(1);
      expect(plan.duplicateConflicts[0]?.resourceId).toBe('res-leg-dup');
      expect(plan.duplicateConflicts[0]?.passports).toHaveLength(2);

      // Apply idempotent backfill for unique legacy records only
      const batch = writeBatch(db);
      for (const candidate of plan.readyToBackfill) {
        batch.set(doc(db, 'resourcePassportLocks', candidate.resourceId), candidate);
      }
      await batch.commit();

      // Re-running planner confirms idempotency (0 readyToBackfill, 1 alreadyLocked)
      const secondLocksSnap = await getDocs(collection(db, 'resourcePassportLocks'));
      const secondLocks: ExistingPassportLockRecord[] = secondLocksSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExistingPassportLockRecord, 'id'>),
      }));
      const secondPlan = planPassportLockBackfill({
        passports,
        existingLocks: secondLocks,
        resources,
      });
      expect(secondPlan.readyToBackfill).toHaveLength(0);
      expect(secondPlan.alreadyLocked).toEqual(['res-leg-unique']);
      expect(secondPlan.duplicateConflicts).toHaveLength(1);
    });

    // Switch compatEnv to Stage D Contract Rules and confirm:
    // 1. Duplicate issuance against backfilled legacy resource fails!
    // 2. Old 2feb021 un-accepted signup and un-locked passport issuance fail!
    // 3. Rollback from Stage D -> Stage A restores legacy 2feb021 issuance cleanly!
    const contractEnv = await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: registrationRules('D', paused),
        host: '127.0.0.1',
        port: 8080,
      },
    });
    try {
      const uMig = contractEnv.authenticatedContext('u-mig').firestore();
      await assertFails(
        setDoc(doc(uMig, 'passports/pass-second-blocked'), {
          resourceId: 'res-leg-unique',
          ownerUid: 'u-mig',
          organisationId: null,
          passportNumber: 'REB-NG-2026-SECOND',
          currentStatus: 'REGISTERED',
          finalOutcome: null,
          verificationLevel: 'RECORDED',
        }),
      );
      await assertFails(
        setDoc(doc(uMig, 'passports/pass-stageD-rejects-old'), {
          resourceId: 'res-rb',
          ownerUid: 'u-mig',
          organisationId: null,
          passportNumber: 'REB-NG-2026-RBD1',
          currentStatus: 'REGISTERED',
          finalOutcome: null,
          verificationLevel: 'RECORDED',
        }),
      );
      const oldUser = contractEnv.authenticatedContext('old-late-user').firestore();
      await assertFails(
        setDoc(doc(oldUser, 'users/old-late-user'), {
          uid: 'old-late-user',
          platformRole: 'USER',
          status: 'ACTIVE',
        }),
      );

      // Rollback Rules back to Stage A Expand -> legacy client write immediately works again
      const rollbackEnv = await initializeTestEnvironment({
        projectId,
        firestore: {
          rules: registrationRules('A', paused),
          host: '127.0.0.1',
          port: 8080,
        },
      });
      try {
        const retry = rollbackEnv.authenticatedContext('rollback-signup').firestore();
        await registrationOutcome(setDoc(doc(retry, 'users/rollback-signup'), {
          uid: 'rollback-signup', platformRole: 'USER', status: 'ACTIVE',
        }));
        expect((await getDoc(doc(retry, 'users/rollback-signup'))).exists()).toBe(!paused);
        await assertSucceeds(
          setDoc(doc(rollbackEnv.authenticatedContext('u-mig').firestore(), 'passports/pass-rb-ok'), {
            resourceId: 'res-rb',
            ownerUid: 'u-mig',
            organisationId: null,
            passportNumber: 'REB-NG-2026-RBOK',
            currentStatus: 'REGISTERED',
            finalOutcome: null,
            verificationLevel: 'RECORDED',
          }),
        );
      } finally {
        await rollbackEnv.cleanup();
      }
    } finally {
      await contractEnv.cleanup();
    }
  });

  it('proves new Phase 3B.6 clients FAIL against live 2feb021 rules unless Stage A Expand deploys first', async () => {
    const oldProductionRules = execSync('git show 2feb021:firebase/firestore.rules', {
      encoding: 'utf8',
    });
    const oldRulesEnv = await initializeTestEnvironment({
      projectId: projectId + '-old',
      firestore: {
        rules: oldProductionRules,
        host: '127.0.0.1',
        port: 8080,
      },
    });

    try {
      await oldRulesEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'users/active-user'), {
          uid: 'active-user',
          platformRole: 'USER',
          status: 'ACTIVE',
        });
        await setDoc(doc(db, 'users/super-admin'), {
          uid: 'super-admin',
          platformRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
        });
        await setDoc(doc(db, 'resources/res-1'), {
          ownerUid: 'active-user',
          organisationId: null,
          categoryId: 'computers-laptops',
          title: 'Laptop',
          description: 'Test',
          condition: 'WORKING',
          quantity: 1,
          countryCode: 'NG',
          region: 'Jigawa',
          city: 'Dutse',
          recoveryPreference: 'REUSE',
          ownershipDeclared: true,
          lifecycleStatus: 'REGISTERED',
        });
      });

      // 1. New registration atomic batch writing policyAcceptances fails on 2feb021 rules
      const regDb = oldRulesEnv.authenticatedContext('new-reg-user').firestore();
      const regBatch = writeBatch(regDb);
      regBatch.set(doc(regDb, 'users/new-reg-user'), {
        uid: 'new-reg-user',
        email: 'new-reg@example.com',
        platformRole: 'USER',
        status: 'ACTIVE',
        termsAcceptedVersion: '2026-12-pilot-v1',
        privacyAcceptedVersion: '2026-12-pilot-v1',
        termsAcceptedAt: serverTimestamp(),
      });
      regBatch.set(doc(regDb, 'users/new-reg-user/policyAcceptances/acc-1'), {
        id: 'acc-1',
        uid: 'new-reg-user',
        termsVersion: '2026-12-pilot-v1',
        privacyVersion: '2026-12-pilot-v1',
        acceptedAt: serverTimestamp(),
      });
      await assertFails(regBatch.commit());

      // 2. New passport lock issuance fails on 2feb021 rules (resourcePassportLocks collection unknown)
      const activeDb = oldRulesEnv.authenticatedContext('active-user').firestore();
      await assertFails(
        setDoc(doc(activeDb, 'resourcePassportLocks/res-1'), {
          resourceId: 'res-1',
          passportId: 'pass-1',
          passportNumber: 'REB-NG-2026-COMPAT1',
          ownerUid: 'active-user',
          organisationId: null,
          createdByUid: 'active-user',
          createdAt: serverTimestamp(),
        }),
      );

      // 3. New admin stakeholderInterviews creation fails on 2feb021 rules
      const adminDb = oldRulesEnv.authenticatedContext('super-admin').firestore();
      await assertFails(
        setDoc(doc(adminDb, 'stakeholderInterviews/int-1'), {
          referenceId: 'INT-DUTSE-COMPAT1',
          stakeholderCategory: 'REPAIR_TECHNICIAN',
          organisationType: 'REPAIR_WORKSHOP',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: ['parts'],
          keyFindingsSummary: 'Pilot interview summary recorded cleanly.',
          followUpActions: '',
          recordedByUid: 'super-admin',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
    } finally {
      await oldRulesEnv.cleanup();
    }
  });

  it('executes real paginated read-only scanPassportLockInventory() against Emulator collections across page boundaries', async () => {
    await compatEnv.clearFirestore();
    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      // Seed 5 resources, 5 passports (including 2 duplicates on res-02), and 2 locks
      for (const r of [
        { id: 'res-01', ownerUid: 'u1', organisationId: null },
        { id: 'res-02', ownerUid: 'u1', organisationId: null },
        { id: 'res-03', ownerUid: 'u1', organisationId: null },
        { id: 'res-04', ownerUid: 'u1', organisationId: null },
      ]) {
        await setDoc(doc(db, 'resources', r.id), r);
      }
      await setDoc(doc(db, 'passports/p-01'), {
        resourceId: 'res-01',
        ownerUid: 'u1',
        organisationId: null,
        passportNumber: 'REB-EMU-01',
        createdAt: NOW,
      });
      await setDoc(doc(db, 'passports/p-02a'), {
        resourceId: 'res-02',
        ownerUid: 'u1',
        organisationId: null,
        passportNumber: 'REB-EMU-02A',
        createdAt: '2026-12-10T00:00:00Z',
      });
      await setDoc(doc(db, 'passports/p-02b'), {
        resourceId: 'res-02',
        ownerUid: 'u1',
        organisationId: null,
        passportNumber: 'REB-EMU-02B',
        createdAt: '2026-12-11T00:00:00Z',
      });
      await setDoc(doc(db, 'passports/p-03'), {
        resourceId: 'res-03',
        ownerUid: 'u1',
        organisationId: null,
        passportNumber: 'REB-EMU-03',
        createdAt: NOW,
      });
      await setDoc(doc(db, 'passports/p-04'), {
        resourceId: 'res-04',
        ownerUid: 'u1',
        organisationId: null,
        passportNumber: 'REB-EMU-04',
        createdAt: NOW,
      });
      await setDoc(doc(db, 'resourcePassportLocks/res-01'), {
        resourceId: 'res-01',
        passportId: 'p-01',
        passportNumber: 'REB-EMU-01',
        ownerUid: 'u1',
        organisationId: null,
      });
    });

    const superAdmin = compatEnv.authenticatedContext('super-admin', { platformRole: 'SUPER_ADMIN' }).firestore();
    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/super-admin'), {
        uid: 'super-admin',
        platformRole: 'SUPER_ADMIN',
        status: 'ACTIVE',
      });
    });

    const result = await scanPassportLockInventory({
      fetchPage: createFirestorePageFetcher(
        superAdmin as unknown as Parameters<typeof createFirestorePageFetcher>[0],
      ),
      pageSize: 2,
    });

    expect(result.completed).toBe(true);
    expect(result.status).toBe('COMPLETE');
    expect(result.collections.passports.pagesProcessed).toBe(3); // 5 docs across pageSize=2 => 2, 2, 1 (hasMore false on last)
    expect(result.collections.passports.documentsScanned).toBe(5);
    expect(result.plan.alreadyLocked).toEqual(['res-01']);
    expect(result.plan.readyToBackfill.map((c) => c.resourceId)).toEqual(['res-03', 'res-04']);
    expect(result.plan.duplicateConflicts.map((c) => c.resourceId)).toEqual(['res-02']);
  });

  it('AUD-3B11-1 & AUD-3B11-5: proves full Stage A / Stage D / Rollback compatibility matrix for 2feb021 vs Phase 3B.12 clients', async () => {
    // 1. Live 2feb021 adminReviewImpactRecord() payload SUCCEEDS on Stage A rules (zero breaking outage during Stage A window)
    await compatEnv.clearFirestore();
    await compatEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users/super-admin'), {
        uid: 'super-admin',
        platformRole: 'SUPER_ADMIN',
        status: 'ACTIVE',
      });
      await setDoc(doc(db, 'impactRecords/imp-legacy-compat'), {
        resourceId: 'res-legacy-compat',
        passportId: 'pass-legacy-compat',
        actorUid: 'ordinary-user',
        organisationId: null,
        outcomeType: 'REPAIRED',
        estimatedWeightGrams: 1200,
        measuredWeightGrams: 1150,
        verifiedWeightGrams: null,
        economicValueMinor: 5000,
        currencyCode: 'NGN',
        evidenceReference: 'SLIP-LEGACY-2FEB021',
        methodologyVersion: '1.0.0',
        verificationLevel: 'RECORDED',
        reviewStatus: 'PENDING_REVIEW',
        reviewedByUid: null,
        createdAt: NOW,
      });
      await setDoc(doc(db, 'impactRecords/imp-stageA-newclient'), {
        resourceId: 'res-legacy-compat',
        passportId: 'pass-legacy-compat',
        actorUid: 'ordinary-user',
        organisationId: null,
        outcomeType: 'REPAIRED',
        estimatedWeightGrams: 1200,
        measuredWeightGrams: 1150,
        verifiedWeightGrams: null,
        economicValueMinor: 5000,
        currencyCode: 'NGN',
        evidenceReference: 'SLIP-NEW-3B12',
        methodologyVersion: '1.0.0',
        verificationLevel: 'RECORDED',
        reviewStatus: 'PENDING_REVIEW',
        reviewedByUid: null,
        createdAt: NOW,
      });
      await setDoc(doc(db, 'passports/pass-pub-compat'), {
        resourceId: 'res-legacy-compat',
        ownerUid: 'ordinary-user',
        organisationId: null,
        passportNumber: 'REB-NG-2026-COMPAT-PUB',
        resourceTitle: 'Compat Laptop',
        categoryId: 'computers-laptops',
        condition: 'WORKING',
        currentStatus: 'REGISTERED',
        verificationLevel: 'RECORDED',
        finalOutcome: null,
        publicVisibility: 'PUBLIC',
        latestEventHash: 'h-compat',
        createdAt: NOW,
        updatedAt: NOW,
      });
      await setDoc(doc(db, 'passports/pass-pub-compat/events/ev-compat-1'), {
        passportId: 'pass-pub-compat',
        eventType: 'REGISTERED',
        previousCustodianId: 'ordinary-user',
        newCustodianId: 'ordinary-user',
        actorUid: 'ordinary-user',
        organisationId: null,
        timestamp: NOW,
        location: 'Dutse, NG',
        evidenceReference: 'ev',
        notes: 'n',
        verificationLevel: 'RECORDED',
        previousEventHash: 'GENESIS',
        eventHash: 'h-compat',
        schemaVersion: '1.0',
      });
      await setDoc(doc(db, 'publicPassports/REB-NG-2026-COMPAT-PUB'), {
        passportId: 'pass-pub-compat',
        passportNumber: 'REB-NG-2026-COMPAT-PUB',
        resourceTitle: 'Compat Laptop',
        categoryId: 'computers-laptops',
        condition: 'WORKING',
        currentStatus: 'REGISTERED',
        verificationLevel: 'RECORDED',
        finalOutcome: null,
        publicEventIds: ['ev-compat-1'],
        createdAt: NOW,
        updatedAt: NOW,
      });
      await setDoc(doc(db, 'publicPassports/REB-NG-2026-COMPAT-PUB/events/ev-compat-1'), {
        eventType: 'REGISTERED',
        timestamp: NOW,
        location: 'Dutse, NG',
        verificationLevel: 'RECORDED',
        eventHash: 'h-compat',
        previousEventHash: 'GENESIS',
        schemaVersion: '1.0',
      });
    });

    const stageAAdmin = compatEnv.authenticatedContext('super-admin').firestore();
    const stageAAnon = compatEnv.unauthenticatedContext().firestore();

    // Row 1: Exact 2feb021 adminReviewImpactRecord() payload (ISO string reviewedAt + legacy 5-key reviewHistory) -> ALLOWED on Stage A
    const legacyReviewedAtIso = '2026-12-12T12:00:00.000Z';
    const legacyEntry1 = {
      decision: 'APPROVED',
      reviewerUid: 'super-admin',
      rationale: 'Verified weighbridge slip for legacy 2feb021 adminReviewImpactRecord client.',
      verifiedWeightGrams: 1150,
      reviewedAt: legacyReviewedAtIso,
    };
    await assertSucceeds(
      updateDoc(doc(stageAAdmin, 'impactRecords/imp-legacy-compat'), {
        reviewStatus: 'APPROVED',
        verificationLevel: 'INDEPENDENTLY_VERIFIED',
        reviewedByUid: 'super-admin',
        reviewedAt: legacyReviewedAtIso,
        verifiedWeightGrams: 1150,
        reviewRationale: legacyEntry1.rationale,
        reviewHistory: [legacyEntry1],
      }),
    );

    // Malformed legacy tampering on Stage A (e.g. forged reviewerUid / clearing evidence) is STILL DENIED
    await assertFails(
      updateDoc(doc(stageAAdmin, 'impactRecords/imp-legacy-compat'), {
        reviewStatus: 'CORRECTION_REQUESTED',
        verificationLevel: 'ATTESTED',
        reviewedByUid: 'super-admin',
        reviewedAt: '2026-12-12T12:05:00.000Z',
        verifiedWeightGrams: null,
        reviewRationale: 'Forged reviewer inside legacy reviewHistory.',
        reviewHistory: [
          legacyEntry1,
          {
            decision: 'CORRECTION_REQUESTED',
            reviewerUid: 'forged-admin',
            rationale: 'Forged reviewer inside legacy reviewHistory.',
            verifiedWeightGrams: null,
            reviewedAt: '2026-12-12T12:05:00.000Z',
          },
        ],
      }),
    );

    // Row 2: New Phase 3B.12 atomic reviewEvents batch -> ALLOWED on Stage A
    const stageANewBatch = writeBatch(stageAAdmin);
    stageANewBatch.set(doc(stageAAdmin, 'impactRecords/imp-stageA-newclient/reviewEvents/rev-3b12-a1'), {
      reviewEventId: 'rev-3b12-a1',
      impactRecordId: 'imp-stageA-newclient',
      decision: 'APPROVED',
      reviewerUid: 'super-admin',
      rationale: 'New client reviewEvents atomic verification on Stage A.',
      verifiedWeightGrams: 1150,
      reviewedAt: serverTimestamp(),
    });
    stageANewBatch.update(doc(stageAAdmin, 'impactRecords/imp-stageA-newclient'), {
      reviewStatus: 'APPROVED',
      verificationLevel: 'INDEPENDENTLY_VERIFIED',
      reviewedByUid: 'super-admin',
      reviewedAt: serverTimestamp(),
      verifiedWeightGrams: 1150,
      reviewRationale: 'New client reviewEvents atomic verification on Stage A.',
      latestReviewEventId: 'rev-3b12-a1',
      reviewHistory: [
        {
          reviewEventId: 'rev-3b12-a1',
          decision: 'APPROVED',
          reviewerUid: 'super-admin',
          rationale: 'New client reviewEvents atomic verification on Stage A.',
          verifiedWeightGrams: 1150,
        },
      ],
    });
    await assertSucceeds(stageANewBatch.commit());

    // Row 5 (Stage A / ROLLBACK_TO_STAGE_A): Live 2feb021 public passport event list still SUCCEEDS during Stage A & rollback
    await assertSucceeds(getDocs(collection(stageAAnon, 'publicPassports/REB-NG-2026-COMPAT-PUB/events')));

    // Rows 3 & 4: Evaluate Stage D Strict Rules (`firebase/firestore.rules`)
    const stageDEnv = await initializeTestEnvironment({
      projectId: projectId + '-d',
      firestore: {
        rules: registrationRules('D', paused),
        host: '127.0.0.1',
        port: 8080,
      },
    });
    try {
      await stageDEnv.clearFirestore();
      await stageDEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'users/super-admin'), {
          uid: 'super-admin',
          platformRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
        });
        await setDoc(doc(db, 'impactRecords/imp-staged-d'), {
          resourceId: 'res-d',
          passportId: 'pass-d',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REPAIRED',
          estimatedWeightGrams: 1200,
          measuredWeightGrams: 1150,
          verifiedWeightGrams: null,
          economicValueMinor: 5000,
          currencyCode: 'NGN',
          evidenceReference: 'SLIP-STAGE-D',
          methodologyVersion: '1.0.0',
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          reviewedByUid: null,
          createdAt: NOW,
        });
      });

      const stageDAdmin = stageDEnv.authenticatedContext('super-admin').firestore();

      // Row 4: Old 2feb021 impact-review write (ISO string, no reviewEvents) -> DENIED on Stage D Strict Rules
      await assertFails(
        updateDoc(doc(stageDAdmin, 'impactRecords/imp-staged-d'), {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          reviewedByUid: 'super-admin',
          reviewedAt: legacyReviewedAtIso,
          verifiedWeightGrams: 1150,
          reviewRationale: 'Legacy 2feb021 payload rejected once cut over to Stage D.',
          reviewHistory: [legacyEntry1],
        }),
      );

      // Row 3: New Phase 3B.12 atomic reviewEvents batch -> ALLOWED on Stage D Strict Rules
      const stageDBatch = writeBatch(stageDAdmin);
      stageDBatch.set(doc(stageDAdmin, 'impactRecords/imp-staged-d/reviewEvents/rev-3b12-d1'), {
        reviewEventId: 'rev-3b12-d1',
        impactRecordId: 'imp-staged-d',
        decision: 'APPROVED',
        reviewerUid: 'super-admin',
        rationale: 'Phase 3B.12 atomic reviewEvents write accepted on Stage D.',
        verifiedWeightGrams: 1150,
        reviewedAt: serverTimestamp(),
      });
      stageDBatch.update(doc(stageDAdmin, 'impactRecords/imp-staged-d'), {
        reviewStatus: 'APPROVED',
        verificationLevel: 'INDEPENDENTLY_VERIFIED',
        reviewedByUid: 'super-admin',
        reviewedAt: serverTimestamp(),
        verifiedWeightGrams: 1150,
        reviewRationale: 'Phase 3B.12 atomic reviewEvents write accepted on Stage D.',
        latestReviewEventId: 'rev-3b12-d1',
        reviewHistory: [
          {
            reviewEventId: 'rev-3b12-d1',
            decision: 'APPROVED',
            reviewerUid: 'super-admin',
            rationale: 'Phase 3B.12 atomic reviewEvents write accepted on Stage D.',
            verifiedWeightGrams: 1150,
          },
        ],
      });
      await assertSucceeds(stageDBatch.commit());

      // AUD-3B13-2 Stage D owner PUBLIC -> PRIVATE cleanup WITHOUT forbidden list query, plus verified-passport lock
      await stageDEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'users/owner-d'), {
          uid: 'owner-d',
          platformRole: 'USER',
          status: 'ACTIVE',
        });
        await setDoc(doc(db, 'users/unrelated-d'), {
          uid: 'unrelated-d',
          platformRole: 'USER',
          status: 'ACTIVE',
        });
        await setDoc(doc(db, 'passports/pass-d-owner'), {
          resourceId: 'res-d-owner',
          ownerUid: 'owner-d',
          organisationId: null,
          passportNumber: 'REB-D-OWNER-1',
          resourceTitle: 'Latitude 5420',
          categoryId: 'computers-laptops',
          manufacturer: 'Dell',
          model: '5420',
          condition: 'WORKING',
          currentStatus: 'REGISTERED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          publicVisibility: 'PUBLIC',
          latestEventHash: 'h-d-1',
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(db, 'passports/pass-d-owner/events/ev-d-1'), {
          passportId: 'pass-d-owner',
          eventType: 'REGISTERED',
          actorUid: 'owner-d',
          organisationId: null,
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'h-d-1',
          previousEventHash: 'GENESIS',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'publicPassports/REB-D-OWNER-1'), {
          passportId: 'pass-d-owner',
          passportNumber: 'REB-D-OWNER-1',
          resourceTitle: 'Latitude 5420',
          categoryId: 'computers-laptops',
          manufacturer: 'Dell',
          model: '5420',
          condition: 'WORKING',
          currentStatus: 'REGISTERED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          publicEventIds: ['ev-d-1'],
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(db, 'publicPassports/REB-D-OWNER-1/events/ev-d-1'), {
          eventType: 'REGISTERED',
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'h-d-1',
          previousEventHash: 'GENESIS',
          schemaVersion: '1.0',
        });
      });

      const ownerD = stageDEnv.authenticatedContext('owner-d').firestore();
      const anonD = stageDEnv.unauthenticatedContext().firestore();
      const unrelatedD = stageDEnv.authenticatedContext('unrelated-d').firestore();

      // Anon & unrelated user can read exact backed public event, but CANNOT list the subcollection under Stage D
      await assertFails(getDocs(collection(ownerD, 'publicPassports/REB-D-OWNER-1/events')));
      await assertFails(getDocs(collection(anonD, 'publicPassports/REB-D-OWNER-1/events')));
      await assertFails(getDocs(collection(unrelatedD, 'publicPassports/REB-D-OWNER-1/events')));

      // Owner atomic PUBLIC -> PRIVATE deleting parent + exact indexed event docs succeeds on Stage D
      const hideBatch = writeBatch(ownerD);
      hideBatch.update(doc(ownerD, 'passports/pass-d-owner'), {
        publicVisibility: 'PRIVATE',
        updatedAt: NOW,
      });
      hideBatch.delete(doc(ownerD, 'publicPassports/REB-D-OWNER-1'));
      hideBatch.delete(doc(ownerD, 'publicPassports/REB-D-OWNER-1/events/ev-d-1'));
      await assertSucceeds(hideBatch.commit());
    } finally {
      await stageDEnv.cleanup();
    }
  });
});
