import { registrationModes, registrationRules } from './registrationModes';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const NOW = '2026-12-12T00:00:00.000Z';

async function seedSecurityFixtures(testEnv: RulesTestEnvironment) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    // Users across roles & statuses
    await setDoc(doc(db, 'users/super-admin'), {
      uid: 'super-admin',
      displayName: 'Super Admin',
      email: 'super@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/plat-admin'), {
      uid: 'plat-admin',
      displayName: 'Platform Admin',
      email: 'plat@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'PLATFORM_ADMIN',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/orgA-admin'), {
      uid: 'orgA-admin',
      displayName: 'Org A Admin',
      email: 'orga@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/orgB-admin'), {
      uid: 'orgB-admin',
      displayName: 'Org B Admin',
      email: 'orgb@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/partner-user'), {
      uid: 'partner-user',
      displayName: 'Partner Tech',
      email: 'partner@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/ordinary-user'), {
      uid: 'ordinary-user',
      displayName: 'Ordinary User',
      email: 'user@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/suspended-user'), {
      uid: 'suspended-user',
      displayName: 'Suspended User',
      email: 'susp@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'SUSPENDED',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'users/deletion-user'), {
      uid: 'deletion-user',
      displayName: 'Deletion User',
      email: 'del@test.local',
      countryCode: 'NG',
      locale: 'en-NG',
      platformRole: 'USER',
      status: 'DELETION_REQUESTED',
      createdAt: NOW,
      updatedAt: NOW,
    });

    // Organisations & Memberships
    await setDoc(doc(db, 'organisations/org-a'), {
      name: 'Org A',
      legalName: 'Org A Ltd',
      organisationType: 'SME',
      countryCode: 'NG',
      currencyCode: 'NGN',
      address: 'Ikeja, Lagos',
      verificationStatus: 'VERIFIED',
      createdByUid: 'orgA-admin',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'organisations/org-a/members/orgA-admin'), {
      uid: 'orgA-admin',
      email: 'orga@test.local',
      displayName: 'Org A Admin',
      role: 'ORGANIZATION_ADMIN',
      membershipStatus: 'ACTIVE',
      joinedAt: NOW,
      invitedBy: 'orgA-admin',
    });
    await setDoc(doc(db, 'organisations/org-a/members/partner-user'), {
      uid: 'partner-user',
      email: 'partner@test.local',
      displayName: 'Partner Tech',
      role: 'RECOVERY_PARTNER',
      membershipStatus: 'ACTIVE',
      joinedAt: NOW,
      invitedBy: 'orgA-admin',
    });

    await setDoc(doc(db, 'organisations/org-b'), {
      name: 'Org B',
      legalName: 'Org B Ltd',
      organisationType: 'SME',
      countryCode: 'NG',
      currencyCode: 'NGN',
      address: 'Yaba, Lagos',
      verificationStatus: 'PENDING',
      createdByUid: 'orgB-admin',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'organisations/org-b/members/orgB-admin'), {
      uid: 'orgB-admin',
      email: 'orgb@test.local',
      displayName: 'Org B Admin',
      role: 'ORGANIZATION_ADMIN',
      membershipStatus: 'ACTIVE',
      joinedAt: NOW,
      invitedBy: 'orgB-admin',
    });

    // Resources
    await setDoc(doc(db, 'resources/res-a'), {
      ownerUid: 'orgA-admin',
      organisationId: 'org-a',
      categoryId: 'computers-laptops',
      title: 'Org A Laptop',
      description: 'Sample laptop for rules verification.',
      condition: 'MINOR_FAULT',
      quantity: 1,
      countryCode: 'NG',
      region: 'Lagos',
      city: 'Ikeja',
      recoveryPreference: 'REPAIR',
      ownershipDeclared: true,
      lifecycleStatus: 'REGISTERED',
      visibility: 'PRIVATE_ORG',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'resources/res-b'), {
      ownerUid: 'orgB-admin',
      organisationId: 'org-b',
      categoryId: 'monitors',
      title: 'Org B Monitor',
      description: 'Confidential Org B monitor.',
      condition: 'WORKING',
      quantity: 1,
      countryCode: 'NG',
      region: 'Lagos',
      city: 'Yaba',
      recoveryPreference: 'REUSE',
      ownershipDeclared: true,
      lifecycleStatus: 'REGISTERED',
      visibility: 'PRIVATE_ORG',
      createdAt: NOW,
      updatedAt: NOW,
    });

    // Passports & Public Passports
    await setDoc(doc(db, 'passports/pass-a'), {
      resourceId: 'res-a',
      ownerUid: 'orgA-admin',
      organisationId: 'org-a',
      passportNumber: 'REB-NG-2026-000001',
      resourceTitle: 'Org A Laptop',
      categoryId: 'computers-laptops',
      manufacturer: 'Dell',
      model: 'Latitude 5420',
      condition: 'MINOR_FAULT',
      currentStatus: 'REGISTERED',
      currentCustodianId: 'org-a',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      publicVisibility: 'PUBLIC',
      latestEventHash: 'hash1',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'passports/pass-a/events/ev-1'), {
      passportId: 'pass-a',
      eventType: 'REGISTERED',
      previousCustodianId: 'org-a',
      newCustodianId: 'org-a',
      actorUid: 'orgA-admin',
      organisationId: 'org-a',
      timestamp: NOW,
      location: 'Ikeja, Lagos, NG',
      evidenceReference: 'private-slip-01',
      notes: 'Private internal note',
      verificationLevel: 'RECORDED',
      previousEventHash: 'GENESIS',
      eventHash: 'hash1',
      schemaVersion: '1.0',
    });
    await setDoc(doc(db, 'publicPassports/REB-NG-2026-000001'), {
      passportId: 'pass-a',
      passportNumber: 'REB-NG-2026-000001',
      resourceTitle: 'Org A Laptop',
      categoryId: 'computers-laptops',
      manufacturer: 'Dell',
      model: 'Latitude 5420',
      condition: 'MINOR_FAULT',
      currentStatus: 'REGISTERED',
      verificationLevel: 'RECORDED',
      finalOutcome: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'publicPassports/REB-NG-2026-000001/events/ev-1'), {
      eventType: 'REGISTERED',
      timestamp: NOW,
      location: 'Ikeja, Lagos, NG',
      verificationLevel: 'RECORDED',
      eventHash: 'hash1',
      previousEventHash: 'GENESIS',
      schemaVersion: '1.0',
    });

    // Marketplace Listings & Transactions
    await setDoc(doc(db, 'listings/lst-pub'), {
      resourceId: 'res-a',
      passportId: 'pass-a',
      sellerUid: 'orgA-admin',
      organisationId: 'org-a',
      listingType: 'RESOURCE',
      categoryId: 'computers-laptops',
      title: 'Refurbishable Dell Latitude',
      description: 'Published listing for E2E/rules check.',
      condition: 'MINOR_FAULT',
      askingPriceMinor: 5000000,
      currencyCode: 'NGN',
      countryCode: 'NG',
      region: 'Lagos',
      status: 'PUBLISHED',
      publishedAt: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'listings/lst-draft'), {
      resourceId: 'res-a',
      passportId: 'pass-a',
      sellerUid: 'orgA-admin',
      organisationId: 'org-a',
      listingType: 'RESOURCE',
      categoryId: 'computers-laptops',
      title: 'Unpublished Draft',
      description: 'Draft listing.',
      condition: 'MINOR_FAULT',
      askingPriceMinor: 100000,
      currencyCode: 'NGN',
      countryCode: 'NG',
      region: 'Lagos',
      status: 'DRAFT',
      publishedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await setDoc(doc(db, 'transactions/tx-1'), {
      listingId: 'lst-pub',
      resourceId: 'res-a',
      buyerUid: 'ordinary-user',
      sellerUid: 'orgA-admin',
      organisationId: 'org-a',
      transactionStatus: 'AGREED',
      agreedAmountMinor: 5000000,
      currencyCode: 'NGN',
      notes: 'Agreed price',
      createdAt: NOW,
      updatedAt: NOW,
      completedAt: null,
    });

    // Audit Log & Notification & Invitation
    await setDoc(doc(db, 'auditLogs/log-1'), {
      actorUid: 'orgA-admin',
      organisationId: 'org-a',
      action: 'RESOURCE_REGISTERED',
      targetCollection: 'resources',
      targetId: 'res-a',
      metadata: {},
      createdAt: NOW,
    });
    await setDoc(doc(db, 'notifications/notif-1'), {
      recipientUid: 'ordinary-user',
      title: 'Welcome',
      message: 'Welcome to REBIRTH OS',
      category: 'SYSTEM',
      read: false,
      createdAt: NOW,
    });
    await setDoc(doc(db, 'invitations/inv-1'), {
      organisationId: 'org-a',
      organisationName: 'Org A',
      inviteeEmail: 'user@test.local',
      role: 'AUDITOR',
      status: 'PENDING',
      invitedByUid: 'orgA-admin',
      createdAt: NOW,
    });
  });
}

describe.each(registrationModes)('Firestore security | $label', ({ paused }) => {
  let testEnv: RulesTestEnvironment;
  const registrationOutcome = paused ? assertFails : assertSucceeds;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: paused ? 'demo-rebirth-rules-closed' : 'demo-rebirth-rules-open',
      firestore: {
        rules: registrationRules('D', paused),
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedSecurityFixtures(testEnv);
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  describe('A. Authentication & Account Status', () => {
    it('denies unauthenticated private reads and writes', async () => {
      const unauth = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauth, 'users/ordinary-user')));
      await assertFails(getDoc(doc(unauth, 'resources/res-a')));
      await assertFails(getDoc(doc(unauth, 'auditLogs/log-1')));
      await assertFails(
        setDoc(doc(unauth, 'resources/res-unauth'), {
          ownerUid: 'anyone',
          organisationId: null,
          ownershipDeclared: true,
        }),
      );
    });

    it('blocks SUSPENDED and DELETION_REQUESTED users from protected writes', async () => {
      const suspended = testEnv.authenticatedContext('suspended-user').firestore();
      const deletion = testEnv.authenticatedContext('deletion-user').firestore();

      await assertFails(
        setDoc(doc(suspended, 'resources/res-s'), {
          ownerUid: 'suspended-user',
          organisationId: null,
          ownershipDeclared: true,
        }),
      );
      await assertFails(
        setDoc(doc(deletion, 'resources/res-d'), {
          ownerUid: 'deletion-user',
          organisationId: null,
          ownershipDeclared: true,
        }),
      );
    });
  });

  describe('B. Organisation Isolation', () => {
    it('prevents Org B from reading or modifying Org A private records', async () => {
      const orgB = testEnv.authenticatedContext('orgB-admin').firestore();
      await assertFails(getDoc(doc(orgB, 'organisations/org-a')));
      await assertFails(getDoc(doc(orgB, 'resources/res-a')));
      await assertFails(getDoc(doc(orgB, 'passports/pass-a')));
      await assertFails(getDoc(doc(orgB, 'auditLogs/log-1')));
      await assertFails(
        updateDoc(doc(orgB, 'resources/res-a'), { title: 'Tampered by Org B' }),
      );
    });

    it('allows collectionGroup(members) queries strictly scoped to own uid', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      await assertSucceeds(
        getDocs(
          query(
            collectionGroup(orgA, 'members'),
            where('uid', '==', 'orgA-admin'),
            where('membershipStatus', '==', 'ACTIVE'),
          ),
        ),
      );
      await assertFails(
        getDocs(query(collectionGroup(orgA, 'members'), where('uid', '==', 'orgB-admin'))),
      );
    });
  });

  describe('C. Privilege Escalation', () => {
    it('prevents ordinary users from self-assigning platformRole or modifying others', async () => {
      const newUser = testEnv.authenticatedContext('new-user').firestore();
      await assertFails(
        setDoc(doc(newUser, 'users/new-user'), {
          uid: 'new-user',
          platformRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
          termsAcceptedVersion: '2026-12-12-draft-v1',
          privacyAcceptedVersion: '2026-12-12-draft-v1',
          termsAcceptedAt: serverTimestamp(),
          latestPolicyAcceptanceId: 'acc-new-1',
        }),
      );
      const validSignupBatch = writeBatch(newUser);
      validSignupBatch.set(doc(newUser, 'users/new-user'), {
        uid: 'new-user',
        platformRole: 'USER',
        status: 'ACTIVE',
        termsAcceptedVersion: '2026-12-12-draft-v1',
        privacyAcceptedVersion: '2026-12-12-draft-v1',
        termsAcceptedAt: serverTimestamp(),
        latestPolicyAcceptanceId: 'acc-new-1',
      });
      validSignupBatch.set(doc(newUser, 'users/new-user/policyAcceptances/acc-new-1'), {
        uid: 'new-user',
        termsVersion: '2026-12-12-draft-v1',
        privacyVersion: '2026-12-12-draft-v1',
        acceptedAt: serverTimestamp(),
        source: 'REGISTRATION',
      });
      await registrationOutcome(validSignupBatch.commit());
      expect((await getDoc(doc(newUser, 'users/new-user'))).exists()).toBe(!paused);

      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      await assertFails(
        updateDoc(doc(ordinary, 'users/ordinary-user'), { platformRole: 'PLATFORM_ADMIN' }),
      );
      await assertFails(
        updateDoc(doc(ordinary, 'users/orgA-admin'), { displayName: 'Hacked' }),
      );
    });

    it('prevents PLATFORM_ADMIN from promoting to SUPER_ADMIN, while allowing SUPER_ADMIN', async () => {
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();
      await assertFails(
        updateDoc(doc(platAdmin, 'users/ordinary-user'), { platformRole: 'SUPER_ADMIN' }),
      );
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'users/ordinary-user'), { status: 'SUSPENDED' }),
      );

      const superAdmin = testEnv.authenticatedContext('super-admin').firestore();
      await assertSucceeds(
        updateDoc(doc(superAdmin, 'users/ordinary-user'), { platformRole: 'PLATFORM_ADMIN' }),
      );
    });

    it('prevents ORGANIZATION_ADMIN from assigning SUPER_ADMIN or PLATFORM_ADMIN in org members', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      await assertFails(
        setDoc(doc(orgA, 'organisations/org-a/members/ordinary-user'), {
          uid: 'ordinary-user',
          role: 'SUPER_ADMIN',
          membershipStatus: 'ACTIVE',
        }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'organisations/org-a/members/partner-user'), {
          role: 'PLATFORM_ADMIN',
        }),
      );
    });
  });

  describe('D. Passport Security & Public Whitelisting', () => {
    it('denies unauthenticated raw passport reads and publicPassports collection scans', async () => {
      const unauth = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauth, 'passports/pass-a')));
      await assertFails(getDoc(doc(unauth, 'passports/pass-a/events/ev-1')));
      await assertFails(getDocs(query(collectionGroup(unauth, 'events'))));
      await assertSucceeds(getDoc(doc(unauth, 'publicPassports/REB-NG-2026-000001')));
      await assertSucceeds(
        getDoc(doc(unauth, 'publicPassports/REB-NG-2026-000001/events/ev-1')),
      );
    });

    it('rejects disallowed PII fields on publicPassports writes', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      await assertFails(
        setDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
          passportId: 'pass-a',
          passportNumber: 'REB-NG-2026-000001',
          resourceTitle: 'Org A Laptop',
          categoryId: 'computers-laptops',
          manufacturer: 'Dell',
          model: 'Latitude 5420',
          condition: 'MINOR_FAULT',
          currentStatus: 'REGISTERED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          createdAt: NOW,
          updatedAt: NOW,
          ownerUid: 'orgA-admin',
        }),
      );
    });
  });

  describe('E. Custody Events & Verification Tiers', () => {
    it('restricts ATTESTED to partner roles and INDEPENDENTLY_VERIFIED to platform admins', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const partner = testEnv.authenticatedContext('partner-user').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();

      await assertFails(
        setDoc(doc(orgA, 'passports/pass-a/events/ev-2'), {
          passportId: 'pass-a',
          eventType: 'COLLECTED',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          verificationLevel: 'ATTESTED',
        }),
      );
      await assertSucceeds(
        setDoc(doc(partner, 'passports/pass-a/events/ev-2'), {
          passportId: 'pass-a',
          eventType: 'COLLECTED',
          actorUid: 'partner-user',
          organisationId: 'org-a',
          verificationLevel: 'ATTESTED',
        }),
      );
      await assertFails(
        setDoc(doc(partner, 'passports/pass-a/events/ev-3'), {
          passportId: 'pass-a',
          eventType: 'RECOVERED',
          actorUid: 'partner-user',
          organisationId: 'org-a',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
        }),
      );
      await assertSucceeds(
        setDoc(doc(platAdmin, 'passports/pass-a/events/ev-3'), {
          passportId: 'pass-a',
          eventType: 'RECOVERED',
          actorUid: 'plat-admin',
          organisationId: 'org-a',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
        }),
      );
      await assertFails(
        updateDoc(doc(platAdmin, 'passports/pass-a/events/ev-1'), { notes: 'Altered' }),
      );
      await assertFails(deleteDoc(doc(platAdmin, 'passports/pass-a/events/ev-1')));
    });
  });

  describe('F. Marketplace & Transactions', () => {
    it('blocks self-transactions, draft/nonexistent listings, negative amounts, and buyer completion', async () => {
      const seller = testEnv.authenticatedContext('orgA-admin').firestore();
      const buyer = testEnv.authenticatedContext('ordinary-user').firestore();

      // Self-transaction denied
      await assertFails(
        setDoc(doc(seller, 'transactions/tx-self'), {
          listingId: 'lst-pub',
          buyerUid: 'orgA-admin',
          sellerUid: 'orgA-admin',
          organisationId: 'org-a',
          transactionStatus: 'IN_NEGOTIATION',
          agreedAmountMinor: 5000000,
          currencyCode: 'NGN',
          createdAt: NOW,
        }),
      );
      // Draft listing denied
      await assertFails(
        setDoc(doc(buyer, 'transactions/tx-draft'), {
          listingId: 'lst-draft',
          buyerUid: 'ordinary-user',
          sellerUid: 'orgA-admin',
          organisationId: 'org-a',
          transactionStatus: 'IN_NEGOTIATION',
          agreedAmountMinor: 100000,
          currencyCode: 'NGN',
          createdAt: NOW,
        }),
      );
      // Nonexistent listing denied
      await assertFails(
        setDoc(doc(buyer, 'transactions/tx-missing'), {
          listingId: 'lst-does-not-exist',
          buyerUid: 'ordinary-user',
          sellerUid: 'orgA-admin',
          organisationId: 'org-a',
          transactionStatus: 'IN_NEGOTIATION',
          agreedAmountMinor: 100000,
          currencyCode: 'NGN',
          createdAt: NOW,
        }),
      );
      // Negative amount denied
      await assertFails(
        setDoc(doc(buyer, 'transactions/tx-neg'), {
          listingId: 'lst-pub',
          buyerUid: 'ordinary-user',
          sellerUid: 'orgA-admin',
          organisationId: 'org-a',
          transactionStatus: 'IN_NEGOTIATION',
          agreedAmountMinor: -100,
          currencyCode: 'NGN',
          createdAt: NOW,
        }),
      );
      // Buyer cannot mark transaction COMPLETED; seller can
      await assertFails(
        updateDoc(doc(buyer, 'transactions/tx-1'), { transactionStatus: 'COMPLETED' }),
      );
      await assertSucceeds(
        updateDoc(doc(seller, 'transactions/tx-1'), { transactionStatus: 'COMPLETED' }),
      );
      // Hazardous-damaged listings are blocked directly by Firestore Rules
      await assertFails(
        setDoc(doc(seller, 'listings/lst-hazardous'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          sellerUid: 'orgA-admin',
          organisationId: 'org-a',
          listingType: 'RESOURCE',
          categoryId: 'computers-laptops',
          title: 'Damaged Battery Pack',
          description: 'Leaking lithium battery.',
          condition: 'HAZARDOUS_DAMAGED',
          askingPriceMinor: 5000,
          currencyCode: 'NGN',
          countryCode: 'NG',
          region: 'Lagos',
          status: 'PUBLISHED',
          publishedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
    });
  });

  describe('G. Audit Logs & Notifications', () => {
    it('prevents audit log forgery/mutation and arbitrary notification creation', async () => {
      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const superAdmin = testEnv.authenticatedContext('super-admin').firestore();

      await assertFails(
        setDoc(doc(ordinary, 'auditLogs/forged-1'), {
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          action: 'FORGED',
          targetCollection: 'resources',
          targetId: 'res-a',
          createdAt: NOW,
        }),
      );
      await assertFails(
        setDoc(doc(ordinary, 'auditLogs/forged-2'), {
          actorUid: 'ordinary-user',
          organisationId: 'org-a',
          action: 'CROSS_TENANT',
          targetCollection: 'resources',
          targetId: 'res-a',
          createdAt: NOW,
        }),
      );
      await assertFails(updateDoc(doc(superAdmin, 'auditLogs/log-1'), { action: 'TAMPER' }));
      await assertFails(deleteDoc(doc(superAdmin, 'auditLogs/log-1')));

      await assertFails(
        setDoc(doc(ordinary, 'notifications/spam-1'), {
          recipientUid: 'orgA-admin',
          title: 'Spam',
          message: 'Arbitrary recipient',
          read: false,
          createdAt: NOW,
        }),
      );
      await assertFails(
        updateDoc(doc(ordinary, 'notifications/notif-1'), { title: 'Tampered', read: true }),
      );
      await assertSucceeds(updateDoc(doc(ordinary, 'notifications/notif-1'), { read: true }));
    });
  });

  describe('H. Support Tickets & Invitations', () => {
    it('validates support ticket schema and invitation email_verified claim', async () => {
      const unauth = testEnv.unauthenticatedContext().firestore();
      await assertFails(
        setDoc(doc(unauth, 'supportTickets/t-bad'), {
          name: 'A',
          email: 'a@b.com',
          organisation: null,
          topic: 'SUPPORT',
          message: 'short',
          userUid: null,
          status: 'OPEN',
          createdAt: NOW,
        }),
      );
      await assertSucceeds(
        setDoc(doc(unauth, 'supportTickets/t-ok'), {
          name: 'Pilot User',
          email: 'pilot@example.com',
          organisation: null,
          topic: 'SUPPORT',
          message: 'Valid enquiry message longer than ten chars.',
          userUid: null,
          status: 'OPEN',
          createdAt: NOW,
        }),
      );

      const unverifiedInvitee = testEnv
        .authenticatedContext('ordinary-user', {
          email: 'user@test.local',
          email_verified: false,
        })
        .firestore();
      const verifiedInvitee = testEnv
        .authenticatedContext('ordinary-user', {
          email: 'user@test.local',
          email_verified: true,
        })
        .firestore();

      await assertFails(getDoc(doc(unverifiedInvitee, 'invitations/inv-1')));
      await assertSucceeds(getDoc(doc(verifiedInvitee, 'invitations/inv-1')));
      await assertFails(
        updateDoc(doc(verifiedInvitee, 'invitations/inv-1'), { role: 'ORGANIZATION_ADMIN' }),
      );
      await assertSucceeds(
        updateDoc(doc(verifiedInvitee, 'invitations/inv-1'), { status: 'ACCEPTED' }),
      );
    });
  });

  describe('I. Immutable Tenant Ownership Fields', () => {
    it('rejects attempts to reassign ownerUid, sellerUid, organisationId, or createdAt', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      await assertFails(
        updateDoc(doc(orgA, 'resources/res-a'), { organisationId: 'org-b' }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'resources/res-a'), { ownerUid: 'ordinary-user' }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'listings/lst-pub'), { sellerUid: 'ordinary-user' }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'passports/pass-a'), { passportNumber: 'REB-NG-2026-999999' }),
      );
    });
  });

  describe('J. Admin Collection Queries & Public Filtering', () => {
    it('allows SUPER_ADMIN collection-wide queries while denying unfiltered scans by non-admins', async () => {
      const superAdmin = testEnv.authenticatedContext('super-admin').firestore();
      const unauth = testEnv.unauthenticatedContext().firestore();
      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();

      // SUPER_ADMIN console queries succeed even with mixed PUBLISHED/DRAFT/tenant docs
      await assertSucceeds(
        getDocs(query(collection(superAdmin, 'listings'), orderBy('createdAt', 'desc'), limit(50))),
      );
      await assertSucceeds(
        getDocs(query(collection(superAdmin, 'transactions'), orderBy('createdAt', 'desc'), limit(50))),
      );
      await assertSucceeds(
        getDocs(query(collection(superAdmin, 'organisations'), orderBy('createdAt', 'desc'), limit(50))),
      );
      await assertSucceeds(
        getDocs(query(collection(superAdmin, 'partners'), orderBy('createdAt', 'desc'), limit(50))),
      );
      await assertSucceeds(
        getDocs(query(collection(superAdmin, 'passports'), orderBy('createdAt', 'desc'), limit(50))),
      );

      // Unauthenticated public queries continue working strictly for published/verified docs
      await assertSucceeds(
        getDocs(query(collection(unauth, 'listings'), where('status', '==', 'PUBLISHED'))),
      );
      await assertSucceeds(
        getDocs(query(collection(unauth, 'partners'), where('verificationStatus', '==', 'VERIFIED'))),
      );

      // Unfiltered collection scans remain strictly denied for unauthenticated and ordinary users
      await assertFails(getDocs(collection(unauth, 'listings')));
      await assertFails(getDocs(collection(unauth, 'transactions')));
      await assertFails(getDocs(collection(unauth, 'organisations')));
      await assertFails(getDocs(collection(unauth, 'passports')));
      await assertFails(getDocs(collection(ordinary, 'listings')));
      await assertFails(getDocs(collection(ordinary, 'transactions')));
    });
  });

  describe('K. Atomic Passport Batches & Transaction Rules (getAfter)', () => {
    it('allows atomic passport+event+publicProjection batch for org owner and rejects unauthorized batch', async () => {
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const orgB = testEnv.authenticatedContext('orgB-admin').firestore();

      const okBatch = writeBatch(orgA);
      okBatch.set(doc(orgA, 'resourcePassportLocks/res-a'), {
        resourceId: 'res-a',
        passportId: 'pass-batch-ok',
        passportNumber: 'REB-NG-2026-BATCH001',
        ownerUid: 'orgA-admin',
        organisationId: 'org-a',
        createdByUid: 'orgA-admin',
        createdAt: NOW,
      });
      okBatch.set(doc(orgA, 'passports/pass-batch-ok'), {
        resourceId: 'res-a',
        ownerUid: 'orgA-admin',
        organisationId: 'org-a',
        passportNumber: 'REB-NG-2026-BATCH001',
        resourceTitle: 'Atomic Laptop',
        categoryId: 'computers-laptops',
        manufacturer: 'Dell',
        model: '5420',
        condition: 'MINOR_FAULT',
        currentStatus: 'REGISTERED',
        currentCustodianId: 'org-a',
        recoveryPartnerId: null,
        verificationLevel: 'RECORDED',
        finalOutcome: null,
        publicVisibility: 'PUBLIC',
        latestEventHash: 'hash-1',
        createdAt: NOW,
        updatedAt: NOW,
      });
      okBatch.set(doc(orgA, 'passports/pass-batch-ok/events/ev-1'), {
        passportId: 'pass-batch-ok',
        eventType: 'REGISTERED',
        previousCustodianId: 'org-a',
        newCustodianId: 'org-a',
        actorUid: 'orgA-admin',
        organisationId: 'org-a',
        timestamp: NOW,
        location: 'Dutse, Jigawa, NG',
        evidenceReference: null,
        notes: 'Atomic genesis.',
        verificationLevel: 'RECORDED',
        previousEventHash: 'GENESIS',
        eventHash: 'hash-1',
        schemaVersion: '1.0',
      });
      okBatch.set(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001'), {
        passportId: 'pass-batch-ok',
        passportNumber: 'REB-NG-2026-BATCH001',
        resourceTitle: 'Atomic Laptop',
        categoryId: 'computers-laptops',
        manufacturer: 'Dell',
        model: '5420',
        condition: 'MINOR_FAULT',
        currentStatus: 'REGISTERED',
        verificationLevel: 'RECORDED',
        finalOutcome: null,
        createdAt: NOW,
        updatedAt: NOW,
      });
      okBatch.set(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001/events/ev-1'), {
        eventType: 'REGISTERED',
        timestamp: NOW,
        location: 'Dutse, Jigawa, NG',
        verificationLevel: 'RECORDED',
        eventHash: 'hash-1',
        previousEventHash: 'GENESIS',
        schemaVersion: '1.0',
      });
      okBatch.set(doc(orgA, 'auditLogs/audit-batch-1'), {
        actorUid: 'orgA-admin',
        organisationId: 'org-a',
        action: 'PASSPORT_ISSUED',
        targetCollection: 'passports',
        targetId: 'pass-batch-ok',
        metadata: { passportNumber: 'REB-NG-2026-BATCH001', resourceId: 'res-a' },
        createdAt: NOW,
      });
      await assertSucceeds(okBatch.commit());

      // Org B cannot forge an atomic batch targeting org-a's passport
      const badBatch = writeBatch(orgB);
      badBatch.set(doc(orgB, 'passports/pass-a/events/ev-rogue'), {
        passportId: 'pass-a',
        eventType: 'REGISTERED',
        actorUid: 'orgB-admin',
        organisationId: 'org-a',
        timestamp: NOW,
        location: 'Dutse, Jigawa, NG',
        verificationLevel: 'RECORDED',
        previousEventHash: 'GENESIS',
        eventHash: 'rogue',
        schemaVersion: '1.0',
      });
      await assertFails(badBatch.commit());

      // F03-5: Second passport issuance for an already-locked resource (res-a) fails even in a full batch
      const dupBatch = writeBatch(orgA);
      dupBatch.set(doc(orgA, 'resourcePassportLocks/res-a'), {
        resourceId: 'res-a',
        passportId: 'pass-batch-dup',
        passportNumber: 'REB-NG-2026-BATCH002',
        ownerUid: 'orgA-admin',
        organisationId: 'org-a',
        createdByUid: 'orgA-admin',
        createdAt: NOW,
      });
      dupBatch.set(doc(orgA, 'passports/pass-batch-dup'), {
        resourceId: 'res-a',
        ownerUid: 'orgA-admin',
        organisationId: 'org-a',
        passportNumber: 'REB-NG-2026-BATCH002',
        resourceTitle: 'Duplicate Attempt',
        categoryId: 'computers-laptops',
        condition: 'MINOR_FAULT',
        currentStatus: 'REGISTERED',
        currentCustodianId: 'org-a',
        recoveryPartnerId: null,
        verificationLevel: 'RECORDED',
        finalOutcome: null,
        publicVisibility: 'PUBLIC',
        latestEventHash: 'hash-dup',
        createdAt: NOW,
        updatedAt: NOW,
      });
      await assertFails(dupBatch.commit());
    });

    it('executes real runTransaction custody attestation, visibility toggle republish, and atomic admin verification', async () => {
      const partner = testEnv.authenticatedContext('partner-user').firestore();
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();

      // F03-1: Illegal lifecycle skip REGISTERED -> COLLECTED fails
      await assertFails(
        updateDoc(doc(partner, 'passports/pass-a'), {
          currentStatus: 'COLLECTED',
          updatedAt: NOW,
        }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'resources/res-a'), {
          lifecycleStatus: 'RECOVERED',
          updatedAt: NOW,
        }),
      );

      // 1. Partner atomically appends an ATTESTED custody event (REGISTERED -> ASSESSED) via runTransaction
      await assertSucceeds(
        runTransaction(partner, async (tx) => {
          const pSnap = await tx.get(doc(partner, 'passports/pass-a'));
          expect(pSnap.exists()).toBe(true);
          tx.set(doc(partner, 'passports/pass-a/events/ev-attested'), {
            passportId: 'pass-a',
            eventType: 'ASSESSED',
            previousCustodianId: 'org-a',
            newCustodianId: 'partner-org',
            actorUid: 'partner-user',
            organisationId: 'org-a',
            timestamp: NOW,
            location: 'Dutse, Jigawa, NG',
            evidenceReference: 'hs-1',
            notes: 'Assessed by verified partner.',
            verificationLevel: 'ATTESTED',
            previousEventHash: 'hash1',
            eventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
          tx.update(doc(partner, 'passports/pass-a'), {
            currentStatus: 'ASSESSED',
            currentCustodianId: 'partner-org',
            verificationLevel: 'ATTESTED',
            latestEventHash: 'hash-att-2',
            updatedAt: NOW,
          });
          tx.set(doc(partner, 'publicPassports/REB-NG-2026-000001'), {
            passportId: 'pass-a',
            passportNumber: 'REB-NG-2026-000001',
            resourceTitle: 'Org A Laptop',
            categoryId: 'computers-laptops',
            manufacturer: 'Dell',
            model: 'Latitude 5420',
            condition: 'MINOR_FAULT',
            currentStatus: 'ASSESSED',
            verificationLevel: 'ATTESTED',
            finalOutcome: null,
            createdAt: NOW,
            updatedAt: NOW,
          });
          tx.set(doc(partner, 'publicPassports/REB-NG-2026-000001/events/ev-attested'), {
            eventType: 'ASSESSED',
            timestamp: NOW,
            location: 'Dutse, Jigawa, NG',
            verificationLevel: 'ATTESTED',
            eventHash: 'hash-att-2',
            previousEventHash: 'hash1',
            schemaVersion: '1.0',
          });
          tx.set(doc(partner, 'auditLogs/log-tx-att'), {
            actorUid: 'partner-user',
            organisationId: 'org-a',
            action: 'CUSTODY_EVENT_RECORDED',
            targetCollection: 'passports/pass-a/events',
            targetId: 'ev-attested',
            metadata: { verificationLevel: 'ATTESTED' },
            createdAt: NOW,
          });
        }),
      );

      // 2. Non-partner ordinary user attempting an ATTESTED transaction fails atomically
      await assertFails(
        runTransaction(ordinary, async (tx) => {
          tx.set(doc(ordinary, 'passports/pass-a/events/ev-forged-att'), {
            passportId: 'pass-a',
            eventType: 'COLLECTED',
            actorUid: 'ordinary-user',
            organisationId: 'org-a',
            timestamp: NOW,
            location: 'Dutse',
            verificationLevel: 'ATTESTED',
            previousEventHash: 'hash-att-2',
            eventHash: 'forged',
            schemaVersion: '1.0',
          });
        }),
      );

      // 3. Toggle PUBLIC -> PRIVATE (deleting public doc & public event mirrors), then PRIVATE -> PUBLIC cleanly
      await assertSucceeds(
        runTransaction(orgA, async (tx) => {
          const pSnap = await tx.get(doc(orgA, 'passports/pass-a'));
          expect(pSnap.exists()).toBe(true);
          tx.update(doc(orgA, 'passports/pass-a'), { publicVisibility: 'PRIVATE', updatedAt: NOW });
          tx.delete(doc(orgA, 'publicPassports/REB-NG-2026-000001'));
          tx.delete(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-1'));
          tx.delete(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-attested'));
          tx.set(doc(orgA, 'auditLogs/log-tx-priv'), {
            actorUid: 'orgA-admin',
            organisationId: 'org-a',
            action: 'PASSPORT_VISIBILITY_UPDATED',
            targetCollection: 'passports',
            targetId: 'pass-a',
            metadata: { publicVisibility: 'PRIVATE' },
            createdAt: NOW,
          });
        }),
      );

      // Unauthorized user cannot delete a public event mirror even if parent public doc exists later
      await assertFails(
        deleteDoc(doc(ordinary, 'publicPassports/REB-NG-2026-000001/events/ev-1')),
      );

      await assertSucceeds(
        runTransaction(orgA, async (tx) => {
          const pSnap = await tx.get(doc(orgA, 'passports/pass-a'));
          const existingEv1 = await tx.get(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-1'));
          const existingEvAtt = await tx.get(
            doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-attested'),
          );
          expect(pSnap.data()?.publicVisibility).toBe('PRIVATE');
          tx.update(doc(orgA, 'passports/pass-a'), { publicVisibility: 'PUBLIC', updatedAt: NOW });
          tx.set(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
            passportId: 'pass-a',
            passportNumber: 'REB-NG-2026-000001',
            resourceTitle: 'Org A Laptop',
            categoryId: 'computers-laptops',
            manufacturer: 'Dell',
            model: 'Latitude 5420',
            condition: 'MINOR_FAULT',
            currentStatus: 'ASSESSED',
            verificationLevel: 'ATTESTED',
            finalOutcome: null,
            createdAt: NOW,
            updatedAt: NOW,
          });
          if (!existingEv1.exists()) {
            tx.set(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-1'), {
              eventType: 'REGISTERED',
              timestamp: NOW,
              location: 'Ikeja, Lagos, NG',
              verificationLevel: 'RECORDED',
              eventHash: 'hash1',
              previousEventHash: 'GENESIS',
              schemaVersion: '1.0',
            });
          }
          if (!existingEvAtt.exists()) {
            tx.set(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-attested'), {
              eventType: 'ASSESSED',
              timestamp: NOW,
              location: 'Dutse, Jigawa, NG',
              verificationLevel: 'ATTESTED',
              eventHash: 'hash-att-2',
              previousEventHash: 'hash1',
              schemaVersion: '1.0',
            });
          }
          tx.set(doc(orgA, 'auditLogs/log-tx-pub'), {
            actorUid: 'orgA-admin',
            organisationId: 'org-a',
            action: 'PASSPORT_VISIBILITY_UPDATED',
            targetCollection: 'passports',
            targetId: 'pass-a',
            metadata: { publicVisibility: 'PUBLIC' },
            createdAt: NOW,
          });
        }),
      );

      // 3b. Non-partner orgA-admin publishes a previously PRIVATE passport containing an ATTESTED event (F-02c)
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const adminDb = ctx.firestore();
        await setDoc(doc(adminDb, 'passports/pass-priv'), {
          resourceId: 'res-a',
          ownerUid: 'orgA-admin',
          organisationId: 'org-a',
          passportNumber: 'REB-NG-2026-PRIV001',
          resourceTitle: 'Private Switch',
          categoryId: 'networking',
          manufacturer: 'Cisco',
          model: '2960',
          condition: 'MINOR_FAULT',
          currentStatus: 'COLLECTED',
          currentCustodianId: 'partner-org',
          verificationLevel: 'ATTESTED',
          finalOutcome: null,
          publicVisibility: 'PRIVATE',
          latestEventHash: 'hash-priv-att',
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(adminDb, 'passports/pass-priv/events/ev-priv-att'), {
          passportId: 'pass-priv',
          eventType: 'COLLECTED',
          previousCustodianId: 'org-a',
          newCustodianId: 'partner-org',
          actorUid: 'partner-user',
          organisationId: 'org-a',
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          evidenceReference: 'slip-priv',
          notes: 'Partner collected switch.',
          verificationLevel: 'ATTESTED',
          previousEventHash: 'GENESIS',
          eventHash: 'hash-priv-att',
          schemaVersion: '1.0',
        });
      });

      await assertSucceeds(
        runTransaction(orgA, async (tx) => {
          const pSnap = await tx.get(doc(orgA, 'passports/pass-priv'));
          const evPubSnap = await tx.get(
            doc(orgA, 'publicPassports/REB-NG-2026-PRIV001/events/ev-priv-att'),
          );
          expect(pSnap.data()?.publicVisibility).toBe('PRIVATE');
          expect(evPubSnap.exists()).toBe(false);
          tx.update(doc(orgA, 'passports/pass-priv'), { publicVisibility: 'PUBLIC', updatedAt: NOW });
          tx.set(doc(orgA, 'publicPassports/REB-NG-2026-PRIV001'), {
            passportId: 'pass-priv',
            passportNumber: 'REB-NG-2026-PRIV001',
            resourceTitle: 'Private Switch',
            categoryId: 'networking',
            manufacturer: 'Cisco',
            model: '2960',
            condition: 'MINOR_FAULT',
            currentStatus: 'COLLECTED',
            verificationLevel: 'ATTESTED',
            finalOutcome: null,
            createdAt: NOW,
            updatedAt: NOW,
          });
          tx.set(doc(orgA, 'publicPassports/REB-NG-2026-PRIV001/events/ev-priv-att'), {
            eventType: 'COLLECTED',
            timestamp: NOW,
            location: 'Dutse, Jigawa, NG',
            verificationLevel: 'ATTESTED',
            eventHash: 'hash-priv-att',
            previousEventHash: 'GENESIS',
            schemaVersion: '1.0',
          });
          tx.set(doc(orgA, 'auditLogs/log-tx-priv-pub'), {
            actorUid: 'orgA-admin',
            organisationId: 'org-a',
            action: 'PASSPORT_VISIBILITY_UPDATED',
            targetCollection: 'passports',
            targetId: 'pass-priv',
            metadata: { publicVisibility: 'PUBLIC' },
            createdAt: NOW,
          });
        }),
      );

      // 4. Platform admin atomically upgrades private & public passports to INDEPENDENTLY_VERIFIED
      await assertSucceeds(
        runTransaction(platAdmin, async (tx) => {
          const pSnap = await tx.get(doc(platAdmin, 'passports/pass-a'));
          const pubSnap = await tx.get(doc(platAdmin, 'publicPassports/REB-NG-2026-000001'));
          expect(pSnap.exists() && pubSnap.exists()).toBe(true);
          tx.update(doc(platAdmin, 'passports/pass-a'), {
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            updatedAt: NOW,
          });
          tx.update(doc(platAdmin, 'publicPassports/REB-NG-2026-000001'), {
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            updatedAt: NOW,
          });
          tx.set(doc(platAdmin, 'auditLogs/log-tx-indep'), {
            actorUid: 'plat-admin',
            organisationId: 'org-a',
            action: 'PASSPORT_INDEPENDENTLY_VERIFIED',
            targetCollection: 'passports',
            targetId: 'pass-a',
            metadata: { verificationLevel: 'INDEPENDENTLY_VERIFIED' },
            createdAt: NOW,
          });
        }),
      );

      const verifiedPublic = await getDoc(
        doc(testEnv.unauthenticatedContext().firestore(), 'publicPassports/REB-NG-2026-000001'),
      );
      expect(verifiedPublic.data()?.verificationLevel).toBe('INDEPENDENTLY_VERIFIED');

      // F03-6: Unlinked public event creation without a matching private event is denied
      await assertFails(
        setDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-fabricated'), {
          eventType: 'RECOVERED',
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'fake-hash',
          previousEventHash: 'hash-att-2',
          schemaVersion: '1.0',
        }),
      );

      // F04-5: Non-admin user cannot mutate an INDEPENDENTLY_VERIFIED passport directly
      await assertFails(
        updateDoc(doc(orgA, 'passports/pass-a'), {
          publicVisibility: 'PRIVATE',
          updatedAt: NOW,
        }),
      );

      // ADV-5: Once INDEPENDENTLY_VERIFIED, owner/org/outsider cannot append private or public custody events,
      // cannot delete existing public events, and cannot delete or rewrite the public projection!
      await assertFails(
        setDoc(doc(orgA, 'passports/pass-a/events/ev-post-ver-priv'), {
          passportId: 'pass-a',
          eventType: 'LISTED',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          timestamp: NOW,
          location: 'Ikeja, Lagos, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'h-post-priv',
          previousEventHash: 'hash-att-2',
          schemaVersion: '1.0',
        }),
      );
      await assertFails(
        runTransaction(orgA, async (tx) => {
          tx.set(doc(orgA, 'passports/pass-a/events/ev-post-ver-both'), {
            passportId: 'pass-a',
            eventType: 'LISTED',
            actorUid: 'orgA-admin',
            organisationId: 'org-a',
            timestamp: NOW,
            location: 'Ikeja, Lagos, NG',
            verificationLevel: 'RECORDED',
            eventHash: 'h-post-both',
            previousEventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
          tx.set(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-post-ver-both'), {
            eventType: 'LISTED',
            timestamp: NOW,
            location: 'Ikeja, Lagos, NG',
            verificationLevel: 'RECORDED',
            eventHash: 'h-post-both',
            previousEventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
        }),
      );
      await assertFails(
        deleteDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001/events/ev-1')),
      );
      await assertFails(
        deleteDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001')),
      );
      await assertFails(
        setDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
          passportId: 'pass-a',
          passportNumber: 'REB-NG-2026-000001',
          resourceTitle: 'Rewritten After Verification',
          categoryId: 'computers-laptops',
          manufacturer: 'Dell',
          model: 'Latitude 5420',
          condition: 'MINOR_FAULT',
          currentStatus: 'ASSESSED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          finalOutcome: null,
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      const orgB = testEnv.authenticatedContext('orgB-admin').firestore();
      await assertFails(
        updateDoc(doc(orgB, 'passports/pass-a'), { currentStatus: 'LISTED' }),
      );

      // Permitted admin correction on INDEPENDENTLY_VERIFIED passport still works atomically & stays audited
      await assertSucceeds(
        runTransaction(platAdmin, async (tx) => {
          tx.update(doc(platAdmin, 'passports/pass-a'), {
            currentStatus: 'LISTED',
            updatedAt: NOW,
          });
          tx.set(doc(platAdmin, 'passports/pass-a/events/ev-admin-corr'), {
            passportId: 'pass-a',
            eventType: 'LISTED',
            actorUid: 'plat-admin',
            organisationId: 'org-a',
            timestamp: NOW,
            location: 'Ikeja, Lagos, NG',
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            eventHash: 'h-adm-corr',
            previousEventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
          tx.update(doc(platAdmin, 'publicPassports/REB-NG-2026-000001'), {
            currentStatus: 'LISTED',
            updatedAt: NOW,
          });
          tx.set(doc(platAdmin, 'publicPassports/REB-NG-2026-000001/events/ev-admin-corr'), {
            eventType: 'LISTED',
            timestamp: NOW,
            location: 'Ikeja, Lagos, NG',
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            eventHash: 'h-adm-corr',
            previousEventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
        }),
      );

      // C-2: Standalone admin illegal lifecycle skip AND standalone ownerUid mutation each fail independently
      await assertFails(
        updateDoc(doc(platAdmin, 'passports/pass-a'), {
          currentStatus: 'RECOVERED',
        }),
      );
      await assertFails(
        updateDoc(doc(platAdmin, 'passports/pass-a'), {
          ownerUid: 'ordinary-user',
        }),
      );

      // C-5 & ADV-6: Public passport status mismatch, real create-time timestamp parity mismatch,
      // post-issuance public event edit, multiline email, @handle, phone, URL, and manufacturer PII fail
      await assertFails(
        updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001'), {
          currentStatus: 'RECOVERED',
        }),
      );
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'passports/pass-batch-ok/events/ev-ts-mismatch'), {
          passportId: 'pass-batch-ok',
          eventType: 'ASSESSED',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          timestamp: NOW,
          location: 'Ikeja, Lagos, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'hash-ts-check',
          previousEventHash: 'hash-1',
          schemaVersion: '1.0',
        });
      });
      await assertFails(
        setDoc(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001/events/ev-ts-mismatch'), {
          eventType: 'ASSESSED',
          timestamp: '1999-01-01T00:00:00Z',
          location: 'Ikeja, Lagos, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'hash-ts-check',
          previousEventHash: 'hash-1',
          schemaVersion: '1.0',
        }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001/events/ev-1'), {
          location: 'Tampered City',
        }),
      );
      await assertFails(
        setDoc(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001/events/ev-ts-mismatch'), {
          eventType: 'ASSESSED',
          timestamp: NOW,
          location: '@abdul_dutse\nleak@example.com +2348031234567',
          verificationLevel: 'RECORDED',
          eventHash: 'hash-ts-check',
          previousEventHash: 'hash-1',
          schemaVersion: '1.0',
        }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-BATCH001'), {
          manufacturer: 'Call +2348031234567',
          model: 'https://evil.test/ref',
        }),
      );
    });

    it('supports authorised org-member issuance and enforces 1:1 lock under real multi-client transaction contention (C-4)', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'resources/res-org-race'), {
          ownerUid: 'orgA-admin',
          organisationId: 'org-a',
          categoryId: 'computers-laptops',
          title: 'Shared Org A Server',
          description: 'Enterprise rack server shared across Org A admins.',
          condition: 'MINOR_FAULT',
          quantity: 1,
          countryCode: 'NG',
          region: 'Jigawa',
          city: 'Dutse',
          recoveryPreference: 'REFURBISH',
          ownershipDeclared: true,
          lifecycleStatus: 'ASSESSED',
          consentAcceptedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        });
      });

      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const partner = testEnv.authenticatedContext('partner-user').firestore();
      const orgB = testEnv.authenticatedContext('orgB-admin').firestore();

      // Cross-org issuance or mismatched organisationId is strictly rejected
      await assertFails(
        runTransaction(orgB, async (tx) => {
          tx.set(doc(orgB, 'resourcePassportLocks/res-org-race'), {
            resourceId: 'res-org-race',
            passportId: 'pass-cross-org',
            passportNumber: 'REB-NG-2026-CROSS1',
            ownerUid: 'orgA-admin',
            organisationId: 'org-a',
            createdByUid: 'orgB-admin',
            createdAt: NOW,
          });
          tx.set(doc(orgB, 'passports/pass-cross-org'), {
            resourceId: 'res-org-race',
            ownerUid: 'orgA-admin',
            organisationId: 'org-a',
            passportNumber: 'REB-NG-2026-CROSS1',
            resourceTitle: 'Shared Org A Server',
            categoryId: 'computers-laptops',
            condition: 'MINOR_FAULT',
            currentStatus: 'ASSESSED',
            verificationLevel: 'RECORDED',
            publicVisibility: 'PUBLIC',
            createdAt: NOW,
            updatedAt: NOW,
          });
        }),
      );

      // Concurrent race between orgA-admin (owner) and partner-user (authorised active org-a member):
      // Exactly ONE must succeed and ONE must fail due to Firestore optimistic concurrency + lock!
      const attemptIssue = (
        db: typeof orgA,
        actorUid: string,
        resourceId: string,
        passportId: string,
        passportNumber: string,
        currentStatus: 'REGISTERED' | 'ASSESSED' = 'ASSESSED',
      ) =>
        runTransaction(db, async (tx) => {
          const lockRef = doc(db, 'resourcePassportLocks', resourceId);
          const lockSnap = await tx.get(lockRef);
          if (lockSnap.exists()) {
            throw new Error('Already locked');
          }
          tx.set(lockRef, {
            resourceId,
            passportId,
            passportNumber,
            ownerUid: 'orgA-admin',
            organisationId: 'org-a',
            createdByUid: actorUid,
            createdAt: NOW,
          });
          tx.set(doc(db, 'passports', passportId), {
            resourceId,
            ownerUid: 'orgA-admin',
            organisationId: 'org-a',
            passportNumber,
            resourceTitle: 'Shared Org A Server',
            categoryId: 'computers-laptops',
            condition: 'MINOR_FAULT',
            currentStatus,
            currentCustodianId: 'org-a',
            recoveryPartnerId: null,
            verificationLevel: 'RECORDED',
            finalOutcome: null,
            publicVisibility: 'PUBLIC',
            latestEventHash: 'h-race',
            createdAt: NOW,
            updatedAt: NOW,
          });
        });

      const outcomes = await Promise.allSettled([
        attemptIssue(partner, 'partner-user', 'res-org-race', 'pass-race-partner', 'REB-NG-2026-RACE01', 'ASSESSED'),
        attemptIssue(orgA, 'orgA-admin', 'res-org-race', 'pass-race-owner', 'REB-NG-2026-RACE02', 'ASSESSED'),
      ]);
      const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
      const rejected = outcomes.filter((o) => o.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      // Authorising non-creator org member when lock doesn't exist already works cleanly too
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'resources/res-partner-only'), {
          ownerUid: 'orgA-admin',
          organisationId: 'org-a',
          categoryId: 'monitors',
          title: 'Org A Monitor Issued by Partner',
          description: 'Shared monitor issued by authorised org partner.',
          condition: 'WORKING',
          quantity: 1,
          countryCode: 'NG',
          region: 'Jigawa',
          city: 'Dutse',
          recoveryPreference: 'REUSE',
          ownershipDeclared: true,
          lifecycleStatus: 'REGISTERED',
          consentAcceptedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        });
      });
      await assertSucceeds(
        attemptIssue(
          partner,
          'partner-user',
          'res-partner-only',
          'pass-by-partner',
          'REB-NG-2026-PART01',
          'REGISTERED',
        ),
      );
    });

    it('rejects ADV-4 forbidden initial passport lifecycle states and forged finalOutcome on creation', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'resources/res-init-guard'), {
          ownerUid: 'ordinary-user',
          organisationId: null,
          categoryId: 'computers-laptops',
          title: 'Initial Status Test Laptop',
          description: 'Resource for testing initial passport lifecycle constraints.',
          condition: 'WORKING',
          quantity: 1,
          countryCode: 'NG',
          region: 'Jigawa',
          city: 'Dutse',
          recoveryPreference: 'REUSE',
          ownershipDeclared: true,
          lifecycleStatus: 'REGISTERED',
          consentAcceptedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        });
      });

      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const forbiddenStatuses = [
        'LISTED',
        'MATCHED',
        'COLLECTED',
        'IN_PROCESSING',
        'RECOVERED',
        'UNRECOVERABLE',
        'CANCELLED',
        'DISPUTED',
        'SUSPENDED',
        'REVOKED',
        'ASSESSED', // mismatch with backing REGISTERED resource
      ];

      for (const badStatus of forbiddenStatuses) {
        const b = writeBatch(ordinary);
        const pid = `pass-bad-init-${badStatus}`;
        b.set(doc(ordinary, 'resourcePassportLocks/res-init-guard'), {
          resourceId: 'res-init-guard',
          passportId: pid,
          passportNumber: `REB-NG-2026-${badStatus}`,
          ownerUid: 'ordinary-user',
          organisationId: null,
          createdByUid: 'ordinary-user',
          createdAt: NOW,
        });
        b.set(doc(ordinary, 'passports', pid), {
          resourceId: 'res-init-guard',
          ownerUid: 'ordinary-user',
          organisationId: null,
          passportNumber: `REB-NG-2026-${badStatus}`,
          resourceTitle: 'Initial Status Test Laptop',
          categoryId: 'computers-laptops',
          condition: 'WORKING',
          currentStatus: badStatus,
          verificationLevel: 'RECORDED',
          finalOutcome: badStatus === 'RECOVERED' ? 'RECYCLED' : null,
          publicVisibility: 'PUBLIC',
          createdAt: NOW,
          updatedAt: NOW,
        });
        await assertFails(b.commit());
      }

      // Non-null finalOutcome on REGISTERED initial creation fails too
      const badOutcomeBatch = writeBatch(ordinary);
      badOutcomeBatch.set(doc(ordinary, 'resourcePassportLocks/res-init-guard'), {
        resourceId: 'res-init-guard',
        passportId: 'pass-bad-outcome',
        passportNumber: 'REB-NG-2026-BADOUT',
        ownerUid: 'ordinary-user',
        organisationId: null,
        createdByUid: 'ordinary-user',
        createdAt: NOW,
      });
      badOutcomeBatch.set(doc(ordinary, 'passports/pass-bad-outcome'), {
        resourceId: 'res-init-guard',
        ownerUid: 'ordinary-user',
        organisationId: null,
        passportNumber: 'REB-NG-2026-BADOUT',
        resourceTitle: 'Initial Status Test Laptop',
        categoryId: 'computers-laptops',
        condition: 'WORKING',
        currentStatus: 'REGISTERED',
        verificationLevel: 'RECORDED',
        finalOutcome: 'REUSED',
        publicVisibility: 'PUBLIC',
        createdAt: NOW,
        updatedAt: NOW,
      });
      await assertFails(badOutcomeBatch.commit());
    });
  });

  describe('L. Impact Record Review & Self-Approval Prevention', () => {
    it('prevents ordinary users and self-reviewing admins from approving impact records, while independent admins succeed', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'impactRecords/imp-admin-own'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'plat-admin',
          organisationId: null,
          outcomeType: 'REPAIRED',
          estimatedWeightGrams: 1000,
          measuredWeightGrams: 950,
          verifiedWeightGrams: null,
          economicValueMinor: 10000,
          currencyCode: 'NGN',
          evidenceReference: 'slip-own',
          methodologyVersion: '1.0.0',
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          reviewedByUid: null,
          createdAt: NOW,
        });
        await setDoc(doc(db, 'impactRecords/imp-user-sub'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REUSED',
          estimatedWeightGrams: 1200,
          measuredWeightGrams: 1180,
          verifiedWeightGrams: null,
          economicValueMinor: 20000,
          currencyCode: 'NGN',
          evidenceReference: 'slip-u',
          methodologyVersion: '1.0.0',
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          reviewedByUid: null,
          createdAt: NOW,
        });
        await setDoc(doc(db, 'impactRecords/imp-no-ev'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REUSED',
          estimatedWeightGrams: 1200,
          measuredWeightGrams: 1180,
          verifiedWeightGrams: null,
          economicValueMinor: 20000,
          currencyCode: 'NGN',
          evidenceReference: null,
          methodologyVersion: '1.0.0',
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          reviewedByUid: null,
          createdAt: NOW,
        });
      });

      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();
      const superAdmin = testEnv.authenticatedContext('super-admin').firestore();

      const buildReviewBatch = (
        adminDb: typeof platAdmin,
        recordId: string,
        reviewEventId: string,
        reviewerUid: string,
        priorHistory: Array<{
          reviewEventId: string;
          decision: string;
          reviewerUid: string;
          rationale: string;
          verifiedWeightGrams: number | null;
        }>,
        overrides: {
          reviewStatus: string;
          verificationLevel: string;
          verifiedWeightGrams: number | null;
          reviewRationale: string;
          parentOverrides?: Record<string, unknown>;
          eventOverrides?: Record<string, unknown>;
        },
      ) => {
        const b = writeBatch(adminDb);
        b.set(doc(adminDb, `impactRecords/${recordId}/reviewEvents/${reviewEventId}`), {
          reviewEventId,
          impactRecordId: recordId,
          decision: overrides.reviewStatus,
          reviewerUid,
          rationale: overrides.reviewRationale,
          verifiedWeightGrams: overrides.verifiedWeightGrams,
          reviewedAt: serverTimestamp(),
          ...(overrides.eventOverrides ?? {}),
        });
        const entry = {
          reviewEventId,
          decision: overrides.reviewStatus,
          reviewerUid,
          rationale: overrides.reviewRationale,
          verifiedWeightGrams: overrides.verifiedWeightGrams,
        };
        b.update(doc(adminDb, `impactRecords/${recordId}`), {
          reviewStatus: overrides.reviewStatus,
          verificationLevel: overrides.verificationLevel,
          reviewedByUid: reviewerUid,
          reviewedAt: serverTimestamp(),
          verifiedWeightGrams: overrides.verifiedWeightGrams,
          reviewRationale: overrides.reviewRationale,
          latestReviewEventId: reviewEventId,
          reviewHistory: [...priorHistory, entry],
          ...(overrides.parentOverrides ?? {}),
        });
        return { batch: b, entry };
      };

      // Ordinary user cannot approve their own impact record or set verifiedWeightGrams on create
      await assertFails(
        updateDoc(doc(ordinary, 'impactRecords/imp-user-sub'), {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1180,
          reviewRationale: 'Self approval attempt',
          latestReviewEventId: 'rev-self-ord',
          reviewHistory: [
            {
              reviewEventId: 'rev-self-ord',
              decision: 'APPROVED',
              reviewerUid: 'ordinary-user',
              rationale: 'Self approval attempt',
              verifiedWeightGrams: 1180,
            },
          ],
        }),
      );

      // F03-7: Creating resource without ownershipDeclared or impactRecord pointing to missing passport fails
      await assertFails(
        setDoc(doc(ordinary, 'resources/res-bad-schema'), {
          ownerUid: 'ordinary-user',
          organisationId: null,
          title: 'Incomplete Resource',
          description: 'Too brief',
          ownershipDeclared: false,
          lifecycleStatus: 'REGISTERED',
        }),
      );
      await assertFails(
        setDoc(doc(ordinary, 'impactRecords/imp-bad-ref'), {
          resourceId: 'res-a',
          passportId: 'pass-does-not-exist',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REUSED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          createdAt: NOW,
        }),
      );

      // Platform admin cannot self-approve their own impact record
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-admin-own', 'rev-self-adm', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 950,
          reviewRationale: 'Self approval attempt by admin',
        }).batch.commit(),
      );

      // F03-3 & MET-01: Short rationale, missing evidence, or zero verified weight cannot be APPROVED
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-short', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1180,
          reviewRationale: 'ok',
        }).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-no-ev', 'rev-no-ev', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1180,
          reviewRationale: 'Attempting approval with missing evidence.',
        }).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-zero-mass', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 0,
          reviewRationale: 'Zero mass approval attempt.',
        }).batch.commit(),
      );

      // Independent platform admin can request correction via atomic reviewEvents + serverTimestamp parent update
      const firstDecisionBatch = buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-1', 'plat-admin', [], {
        reviewStatus: 'CORRECTION_REQUESTED',
        verificationLevel: 'RECORDED',
        verifiedWeightGrams: null,
        reviewRationale: 'Requesting clearer photo of weighbridge slip.',
      });
      const firstDecisionEntry = firstDecisionBatch.entry;
      await assertSucceeds(firstDecisionBatch.batch.commit());

      // F03-4: Rewriting/truncating reviewHistory on subsequent admin review fails
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-trunc', 'plat-admin', [], {
          reviewStatus: 'REJECTED',
          verificationLevel: 'ATTESTED',
          verifiedWeightGrams: null,
          reviewRationale: 'Rewriting prior review history attempt.',
        }).batch.commit(),
      );

      // C-1 & C-3: Whitespace-only reviewRationale and forged reviewerUid inside reviewHistory fail
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-ws', 'plat-admin', [firstDecisionEntry], {
          reviewStatus: 'CORRECTION_REQUESTED',
          verificationLevel: 'ATTESTED',
          verifiedWeightGrams: null,
          reviewRationale: '     ',
        }).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-forge', 'plat-admin', [firstDecisionEntry], {
          reviewStatus: 'CORRECTION_REQUESTED',
          verificationLevel: 'ATTESTED',
          verifiedWeightGrams: null,
          reviewRationale: 'Legitimate correction needed.',
          parentOverrides: {
            reviewHistory: [
              firstDecisionEntry,
              {
                reviewEventId: 'rev-forge',
                decision: 'CORRECTION_REQUESTED',
                reviewerUid: 'forged-reviewer',
                rationale: 'Legitimate correction needed.',
                verifiedWeightGrams: null,
              },
            ],
          },
        }).batch.commit(),
      );

      // Append valid 2nd entry (APPROVED + INDEPENDENTLY_VERIFIED) via atomic reviewEvents + parent update
      const secondDecisionBatch = buildReviewBatch(
        platAdmin,
        'imp-user-sub',
        'rev-2',
        'plat-admin',
        [firstDecisionEntry],
        {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1180,
          reviewRationale: 'Verified weighbridge slip and serial log.',
        },
      );
      const secondDecisionEntry = secondDecisionBatch.entry;
      await assertSucceeds(secondDecisionBatch.batch.commit());

      // AUD-3B11-5 & RT-IMP-1 adversarial checks
      // 1. Negative measuredWeightGrams on update DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-neg-mass',
          'plat-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'APPROVED',
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            verifiedWeightGrams: 1180,
            reviewRationale: 'Attempting negative measured mass mutation.',
            parentOverrides: { measuredWeightGrams: -500 },
          },
        ).batch.commit(),
      );
      // 2. Non-integer verifiedWeightGrams (12.5) DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-float-mass',
          'plat-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'APPROVED',
            verificationLevel: 'INDEPENDENTLY_VERIFIED',
            verifiedWeightGrams: 12.5,
            reviewRationale: 'Attempting float verified weight.',
          },
        ).batch.commit(),
      );
      // 3. Reordering existing reviewHistory entries DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-reorder',
          'plat-admin',
          [secondDecisionEntry, firstDecisionEntry],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Reordering existing history entries.',
          },
        ).batch.commit(),
      );
      // 4. Modifying a historical entry rationale DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-tamper-old',
          'plat-admin',
          [{ ...firstDecisionEntry, rationale: 'Tampered historical text' }, secondDecisionEntry],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Tampering with old entry rationale.',
          },
        ).batch.commit(),
      );
      // 5. Deleting a historical entry DENIED
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-user-sub', 'rev-del-old', 'plat-admin', [firstDecisionEntry], {
          reviewStatus: 'CORRECTION_REQUESTED',
          verificationLevel: 'ATTESTED',
          verifiedWeightGrams: null,
          reviewRationale: 'Deleting middle history entry.',
        }).batch.commit(),
      );
      // 6. Appending two entries in one update DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-double',
          'plat-admin',
          [
            firstDecisionEntry,
            secondDecisionEntry,
            {
              reviewEventId: 'rev-double-extra',
              decision: 'CORRECTION_REQUESTED',
              reviewerUid: 'plat-admin',
              rationale: 'Double entry 1.',
              verifiedWeightGrams: null,
            },
          ],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Appending double entry.',
          },
        ).batch.commit(),
      );
      // 7. Client-forged reviewedAt timestamps (-90s, +90s, +1h future, 1999 backdated) ALL DENIED (no tolerance window)
      const nowMs = Date.now();
      for (const offsetSpec of [
        { id: 'rev-minus-90s', ts: Timestamp.fromDate(new Date(nowMs - 90_000)), label: '-90s' },
        { id: 'rev-plus-90s', ts: Timestamp.fromDate(new Date(nowMs + 90_000)), label: '+90s' },
        { id: 'rev-future-1h', ts: Timestamp.fromDate(new Date(nowMs + 3_600_000)), label: '+1h future' },
        { id: 'rev-backdate-1999', ts: Timestamp.fromDate(new Date('1999-01-01T00:00:00Z')), label: '1999 backdated' },
      ]) {
        await assertFails(
          buildReviewBatch(
            platAdmin,
            'imp-user-sub',
            offsetSpec.id,
            'plat-admin',
            [firstDecisionEntry, secondDecisionEntry],
            {
              reviewStatus: 'CORRECTION_REQUESTED',
              verificationLevel: 'ATTESTED',
              verifiedWeightGrams: null,
              reviewRationale: `Forged ${offsetSpec.label} client timestamp attempt.`,
              parentOverrides: { reviewedAt: offsetSpec.ts },
              eventOverrides: { reviewedAt: offsetSpec.ts },
            },
          ).batch.commit(),
        );
      }
      // 8. reviewHistory entry with injected extra key OR missing required reviewEventId DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-injected-key',
          'plat-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Injected key schema bypass test.',
            parentOverrides: {
              reviewHistory: [
                firstDecisionEntry,
                secondDecisionEntry,
                {
                  reviewEventId: 'rev-injected-key',
                  decision: 'CORRECTION_REQUESTED',
                  reviewerUid: 'plat-admin',
                  rationale: 'Injected key schema bypass test.',
                  verifiedWeightGrams: null,
                  injectedKey: 'evil-value',
                },
              ],
            },
          },
        ).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-missing-key',
          'plat-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Missing required entry key test.',
            parentOverrides: {
              reviewHistory: [
                firstDecisionEntry,
                secondDecisionEntry,
                {
                  decision: 'CORRECTION_REQUESTED',
                  reviewerUid: 'plat-admin',
                  rationale: 'Missing required entry key test.',
                  verifiedWeightGrams: null,
                },
              ],
            },
          },
        ).batch.commit(),
      );
      // 9. Duplicate/replayed reviewEventId ('rev-1' already exists!) DENIED
      await assertFails(
        buildReviewBatch(
          platAdmin,
          'imp-user-sub',
          'rev-1',
          'plat-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'REJECTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Replay existing reviewEventId attempt.',
          },
        ).batch.commit(),
      );
      // 10. Parent-only update WITHOUT creating reviewEvents subdoc AND orphan reviewEvents create WITHOUT parent update DENIED
      await assertFails(
        updateDoc(doc(platAdmin, 'impactRecords/imp-user-sub'), {
          reviewStatus: 'CORRECTION_REQUESTED',
          verificationLevel: 'ATTESTED',
          reviewedByUid: 'plat-admin',
          reviewedAt: serverTimestamp(),
          verifiedWeightGrams: null,
          reviewRationale: 'Parent-only update skipping reviewEvents.',
          latestReviewEventId: 'rev-no-subdoc',
          reviewHistory: [
            firstDecisionEntry,
            secondDecisionEntry,
            {
              reviewEventId: 'rev-no-subdoc',
              decision: 'CORRECTION_REQUESTED',
              reviewerUid: 'plat-admin',
              rationale: 'Parent-only update skipping reviewEvents.',
              verifiedWeightGrams: null,
            },
          ],
        }),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'impactRecords/imp-user-sub/reviewEvents/rev-orphan-only'), {
          reviewEventId: 'rev-orphan-only',
          impactRecordId: 'imp-user-sub',
          decision: 'REJECTED',
          reviewerUid: 'plat-admin',
          rationale: 'Orphan review event without parent update.',
          verifiedWeightGrams: null,
          reviewedAt: serverTimestamp(),
        }),
      );
      // 11. Immutable reviewEvents subcollection: update & delete DENIED even for admin; unauthorised actor DENIED on create
      await assertFails(
        updateDoc(doc(platAdmin, 'impactRecords/imp-user-sub/reviewEvents/rev-1'), {
          rationale: 'Mutating historical audit event',
        }),
      );
      await assertFails(deleteDoc(doc(platAdmin, 'impactRecords/imp-user-sub/reviewEvents/rev-1')));
      await assertFails(
        setDoc(doc(ordinary, 'impactRecords/imp-user-sub/reviewEvents/rev-ord-unauth'), {
          reviewEventId: 'rev-ord-unauth',
          impactRecordId: 'imp-user-sub',
          decision: 'APPROVED',
          reviewerUid: 'ordinary-user',
          rationale: 'Ordinary user attempting reviewEvent creation.',
          verifiedWeightGrams: 1180,
          reviewedAt: serverTimestamp(),
        }),
      );
      // 12. Concurrent reviewer check: stale prefix from super-admin fails; full prefix from super-admin succeeds cleanly
      await assertFails(
        buildReviewBatch(superAdmin, 'imp-user-sub', 'rev-stale-concurrent', 'super-admin', [firstDecisionEntry], {
          reviewStatus: 'REJECTED',
          verificationLevel: 'ATTESTED',
          verifiedWeightGrams: null,
          reviewRationale: 'Concurrent reviewer with stale reviewHistory prefix.',
        }).batch.commit(),
      );
      await assertSucceeds(
        buildReviewBatch(
          superAdmin,
          'imp-user-sub',
          'rev-3-super',
          'super-admin',
          [firstDecisionEntry, secondDecisionEntry],
          {
            reviewStatus: 'CORRECTION_REQUESTED',
            verificationLevel: 'ATTESTED',
            verifiedWeightGrams: null,
            reviewRationale: 'Sequential super-admin review preserving full prefix.',
          },
        ).batch.commit(),
      );

      // C-6: Direct SDK cross-tenant / cross-resource impactRecords spoofing tests (all denied)
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'resources/res-ord-1'), {
          ownerUid: 'ordinary-user',
          organisationId: null,
          categoryId: 'monitors',
          title: 'Ordinary User Personal Monitor',
          description: 'Personal monitor owned by ordinary user.',
          condition: 'WORKING',
          quantity: 1,
          countryCode: 'NG',
          region: 'Jigawa',
          city: 'Dutse',
          recoveryPreference: 'REUSE',
          ownershipDeclared: true,
          lifecycleStatus: 'REGISTERED',
          consentAcceptedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        });
      });

      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      // 1. Cross-tenant: ordinary user binds impactRecord to Org A's passportId & resourceId
      await assertFails(
        setDoc(doc(ordinary, 'impactRecords/imp-xtenant-1'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REUSED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'RECORDED',
          createdAt: NOW,
        }),
      );
      // 2. Valid own resource paired with Org A's passport
      await assertFails(
        setDoc(doc(ordinary, 'impactRecords/imp-xtenant-2'), {
          resourceId: 'res-ord-1',
          passportId: 'pass-a',
          actorUid: 'ordinary-user',
          organisationId: null,
          outcomeType: 'REUSED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'RECORDED',
          createdAt: NOW,
        }),
      );
      // 3. Valid Org A passport paired with wrong Org A resource (res-b belongs to org-b)
      await assertFails(
        setDoc(doc(orgA, 'impactRecords/imp-xtenant-3'), {
          resourceId: 'res-b',
          passportId: 'pass-a',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          outcomeType: 'REUSED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'RECORDED',
          createdAt: NOW,
        }),
      );
      // 4. Valid Org A passport + res-a, but malformed/wrong organisationId
      await assertFails(
        setDoc(doc(orgA, 'impactRecords/imp-xtenant-4'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'orgA-admin',
          organisationId: 'org-b',
          outcomeType: 'REUSED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'RECORDED',
          createdAt: NOW,
        }),
      );
      // 5. Legitimate Org A create succeeds cleanly & cannot mutate references post-creation
      await assertSucceeds(
        setDoc(doc(orgA, 'impactRecords/imp-orgA-valid'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          outcomeType: 'REPAIRED',
          estimatedWeightGrams: 1400,
          measuredWeightGrams: 1350,
          verifiedWeightGrams: null,
          economicValueMinor: 15000,
          currencyCode: 'NGN',
          evidenceReference: 'SLIP-ORGA-01',
          methodologyVersion: '1.0.0',
          verificationLevel: 'RECORDED',
          reviewStatus: 'PENDING_REVIEW',
          reviewedByUid: null,
          createdAt: NOW,
        }),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-orgA-valid', 'rev-xorg', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1350,
          reviewRationale: 'Cross-org tamper attempt',
          parentOverrides: { organisationId: 'org-b' },
        }).batch.commit(),
      );

      // ADV-7a & ADV-7b: Approving while clearing evidenceReference, whitespace/<3 evidence,
      // verifying while PENDING_REVIEW, and direct create in INDEPENDENTLY_VERIFIED all fail!
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-orgA-valid', 'rev-wipe-ev', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1350,
          reviewRationale: 'Trying to wipe evidence while approving.',
          parentOverrides: { evidenceReference: '' },
        }).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-orgA-valid', 'rev-ws-ev', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1350,
          reviewRationale: 'Whitespace evidence attempt.',
          parentOverrides: { evidenceReference: '   ' },
        }).batch.commit(),
      );
      await assertFails(
        buildReviewBatch(platAdmin, 'imp-orgA-valid', 'rev-pending-ver', 'plat-admin', [], {
          reviewStatus: 'PENDING_REVIEW',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1350,
          reviewRationale: 'Verified without APPROVED status.',
        }).batch.commit(),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'impactRecords/imp-adm-direct-ver'), {
          resourceId: 'res-a',
          passportId: 'pass-a',
          actorUid: 'plat-admin',
          organisationId: 'org-a',
          outcomeType: 'REPAIRED',
          verifiedWeightGrams: null,
          economicValueMinor: 0,
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          reviewStatus: 'PENDING_REVIEW',
          createdAt: NOW,
        }),
      );
      await assertSucceeds(
        buildReviewBatch(platAdmin, 'imp-orgA-valid', 'rev-orga-ok', 'plat-admin', [], {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1350,
          reviewRationale: 'Legitimate evidence SLIP-ORGA-01 verified.',
        }).batch.commit(),
      );
    });
  });

  describe('M. Support Tickets, Disputes & 7-State Partner Verification Rules', () => {
    it('enforces admin-only support/dispute triage and prevents partner self-approval across 7 states', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'supportTickets/t-user'), {
          name: 'Ordinary User',
          email: 'user@test.local',
          organisation: null,
          topic: 'SUPPORT',
          message: 'Please check my account deletion status.',
          userUid: 'ordinary-user',
          status: 'OPEN',
          createdAt: NOW,
        });
        await setDoc(doc(db, 'disputes/dsp-1'), {
          reporterUid: 'ordinary-user',
          organisationId: 'org-a',
          transactionId: 'tx-1',
          reason: 'Delayed pickup.',
          status: 'OPEN',
          createdAt: NOW,
        });
      });

      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();

      // Ordinary user can read their own ticket, but cannot update status or add internalNotes
      await assertSucceeds(getDoc(doc(ordinary, 'supportTickets/t-user')));
      await assertFails(
        updateDoc(doc(ordinary, 'supportTickets/t-user'), {
          status: 'RESOLVED',
          internalNotes: 'Self-closed',
        }),
      );

      // Platform admin cannot write internalNotes onto user-readable ticket doc, must isolate to privateNotes subcollection
      await assertSucceeds(getDocs(collection(platAdmin, 'supportTickets')));
      await assertFails(
        updateDoc(doc(platAdmin, 'supportTickets/t-user'), {
          status: 'RESOLVED',
          internalNotes: 'Leaked onto parent doc',
          resolutionSummary: 'Resolved.',
        }),
      );
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'supportTickets/t-user'), {
          status: 'RESOLVED',
          resolutionSummary: 'Resolved by coordinator.',
        }),
      );
      await assertSucceeds(
        setDoc(doc(platAdmin, 'supportTickets/t-user/privateNotes/admin'), {
          notes: 'Verified offline.',
          updatedByUid: 'plat-admin',
          updatedAt: NOW,
        }),
      );
      // Ticket submitter is strictly denied read or write access to privateNotes
      await assertFails(getDoc(doc(ordinary, 'supportTickets/t-user/privateNotes/admin')));
      await assertFails(
        setDoc(doc(ordinary, 'supportTickets/t-user/privateNotes/admin'), {
          notes: 'Forged',
        }),
      );

      // Legacy migration batch: platAdmin atomically moves parent internalNotes into privateNotes/admin and deletes parent field
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'supportTickets/t-legacy'), {
          name: 'Ordinary User',
          email: 'user@test.local',
          organisation: null,
          topic: 'SUPPORT',
          message: 'Legacy ticket seeded before privateNotes isolation.',
          userUid: 'ordinary-user',
          status: 'IN_REVIEW',
          internalNotes: 'Legacy admin triage note',
          createdAt: NOW,
        });
      });

      const migrateBatch = writeBatch(platAdmin);
      migrateBatch.set(doc(platAdmin, 'supportTickets/t-legacy/privateNotes/admin'), {
        notes: 'Legacy admin triage note',
        updatedByUid: 'plat-admin',
        updatedAt: NOW,
        migratedFromParent: true,
      });
      migrateBatch.update(doc(platAdmin, 'supportTickets/t-legacy'), {
        internalNotes: deleteField(),
        updatedAt: NOW,
      });
      migrateBatch.set(doc(platAdmin, 'auditLogs/log-legacy-migrate'), {
        actorUid: 'plat-admin',
        organisationId: null,
        action: 'SUPPORT_TICKETS_LEGACY_NOTES_MIGRATED',
        targetCollection: 'supportTickets',
        targetId: 'legacy-internal-notes-migration',
        metadata: { migratedCount: 1, migratedTicketIds: ['t-legacy'] },
        createdAt: NOW,
      });
      await assertSucceeds(migrateBatch.commit());

      const cleanedLegacySnap = await assertSucceeds(
        getDoc(doc(ordinary, 'supportTickets/t-legacy')),
      );
      expect(Object.prototype.hasOwnProperty.call(cleanedLegacySnap.data() ?? {}, 'internalNotes')).toBe(
        false,
      );
      await assertFails(getDoc(doc(ordinary, 'supportTickets/t-legacy/privateNotes/admin')));
      await assertSucceeds(getDocs(collection(platAdmin, 'disputes')));
      // F03-3 & C-1: Terminal dispute resolution requires trimmed >= 5 character resolutionReason
      await assertFails(
        updateDoc(doc(platAdmin, 'disputes/dsp-1'), {
          status: 'RESOLVED',
          resolutionReason: 'ok',
        }),
      );
      await assertFails(
        updateDoc(doc(platAdmin, 'disputes/dsp-1'), {
          status: 'RESOLVED',
          resolutionReason: '     ',
        }),
      );
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'disputes/dsp-1'), {
          status: 'RESOLVED',
          resolutionReason: 'Rescheduled pickup completed.',
        }),
      );

      // Partner 7-state rules (F03-2, F03-3): orgA admin can create DRAFT and transition DRAFT -> SUBMITTED, not VERIFIED
      await assertSucceeds(
        setDoc(doc(orgA, 'partners/p-orgA'), {
          organisationId: 'org-a',
          organisationName: 'Org A',
          partnerType: 'REPAIR_TECHNICIAN',
          capabilities: ['computers-laptops'],
          handlesHazardous: false,
          serviceRegions: ['Jigawa'],
          countryCode: 'NG',
          verificationStatus: 'DRAFT',
          verificationExpiresAt: null,
          permitReference: null,
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      // Skipping UNDER_REVIEW -> VERIFIED directly fails even for platform admin
      await assertFails(
        updateDoc(doc(platAdmin, 'partners/p-orgA'), { verificationStatus: 'VERIFIED' }),
      );
      await assertSucceeds(
        updateDoc(doc(orgA, 'partners/p-orgA'), { verificationStatus: 'SUBMITTED' }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'partners/p-orgA'), { verificationStatus: 'VERIFIED' }),
      );

      // F03-3 & C-1: REJECTED requires trimmed statusReason >= 5 chars
      await assertFails(
        updateDoc(doc(platAdmin, 'partners/p-orgA'), {
          verificationStatus: 'REJECTED',
          statusReason: 'no',
        }),
      );
      await assertFails(
        updateDoc(doc(platAdmin, 'partners/p-orgA'), {
          verificationStatus: 'REJECTED',
          statusReason: '     ',
        }),
      );

      // Platform admin can advance SUBMITTED -> UNDER_REVIEW -> VERIFIED
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'partners/p-orgA'), { verificationStatus: 'UNDER_REVIEW' }),
      );
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'partners/p-orgA'), {
          verificationStatus: 'VERIFIED',
          verificationExpiresAt: '2027-12-12T00:00:00Z',
        }),
      );

      // MET-03: Anonymised Stakeholder Interview Register is admin-only and rejects anonymisedConfirmed != true
      await assertFails(
        setDoc(doc(ordinary, 'stakeholderInterviews/int-unauth'), {
          referenceId: 'INT-DUTSE-001',
          stakeholderCategory: 'SME_CORPORATE',
          status: 'COMPLETED',
          anonymisedConfirmed: true,
        }),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-pii-risk'), {
          referenceId: 'INT-DUTSE-001',
          stakeholderCategory: 'SME_CORPORATE',
          status: 'COMPLETED',
          anonymisedConfirmed: false,
        }),
      );
      await assertSucceeds(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-ok-1'), {
          referenceId: 'INT-DUTSE-001',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: ['custody'],
          keyFindingsSummary: 'Anonymised SME hardware intake findings.',
          followUpActions: '',
          recordedByUid: 'plat-admin',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      // F-1: Extra unwhitelisted PII fields or whitespace referenceId on stakeholderInterviews fail
      await assertFails(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-extra-field'), {
          referenceId: 'INT-DUTSE-002',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: ['custody'],
          keyFindingsSummary: 'Anonymised SME hardware intake findings.',
          followUpActions: '',
          recordedByUid: 'plat-admin',
          intervieweeName: 'Should Be Rejected',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-ws-ref'), {
          referenceId: '   ',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: [],
          keyFindingsSummary: 'Anonymised summary text >= 10 chars.',
          followUpActions: '',
          recordedByUid: 'plat-admin',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-no-consent'), {
          referenceId: 'INT-NOCONSENT-1',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: false,
          anonymisedConfirmed: true,
          researchThemes: [],
          keyFindingsSummary: 'Anonymised summary text >= 10 chars.',
          followUpActions: '',
          recordedByUid: 'plat-admin',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      await assertFails(
        setDoc(doc(platAdmin, 'stakeholderInterviews/int-pii-handle'), {
          referenceId: 'INT-HANDLE-1',
          stakeholderCategory: 'SME_CORPORATE',
          organisationType: 'SME',
          interviewDate: '2026-12-12',
          status: 'COMPLETED',
          consentObtained: true,
          anonymisedConfirmed: true,
          researchThemes: [],
          keyFindingsSummary: 'Contact @abdul_dutse\n+2348031234567 for details.',
          followUpActions: '',
          recordedByUid: 'plat-admin',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );
      await assertFails(
        updateDoc(doc(platAdmin, 'stakeholderInterviews/int-ok-1'), {
          createdAt: '1999-01-01T00:00:00Z',
        }),
      );
      await assertFails(getDocs(collection(ordinary, 'stakeholderInterviews')));
      await assertSucceeds(getDocs(collection(platAdmin, 'stakeholderInterviews')));
    });
  });

  describe('N. Terms & Policy Acceptance Persistence & Immutability (LEG-03, B-1..B-3)', () => {
    it('binds mandatory serverTimestamp acceptance, prevents deleteField/bypass, and isolates policyAcceptances', async () => {
      const freshCtx = testEnv.authenticatedContext('fresh-signup-user');
      const fresh = freshCtx.firestore();
      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const suspended = testEnv.authenticatedContext('suspended-user').firestore();
      const unauth = testEnv.unauthenticatedContext().firestore();

      // B-1: Direct SDK user signup WITHOUT termsAcceptedAt/versions/policyAcceptances MUST FAIL
      const noAcceptCtx = testEnv.authenticatedContext('no-accept-user').firestore();
      await assertFails(
        setDoc(doc(noAcceptCtx, 'users/no-accept-user'), {
          uid: 'no-accept-user',
          displayName: 'Bypass User',
          email: 'bypass@test.local',
          countryCode: 'NG',
          locale: 'en-NG',
          platformRole: 'USER',
          status: 'ACTIVE',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );

      // Submit the same valid atomic registration to both versions.
      const regBatch = writeBatch(fresh);
      regBatch.set(doc(fresh, 'users/fresh-signup-user'), {
        uid: 'fresh-signup-user',
        displayName: 'Fresh User',
        email: 'fresh@test.local',
        countryCode: 'NG',
        locale: 'en-NG',
        platformRole: 'USER',
        status: 'ACTIVE',
        termsAcceptedVersion: '2026-12-12-draft-v1',
        privacyAcceptedVersion: '2026-12-12-draft-v1',
        termsAcceptedAt: serverTimestamp(),
        latestPolicyAcceptanceId: 'acc-reg-1',
        latestPolicyAcceptedAt: serverTimestamp(),
        createdAt: NOW,
        updatedAt: NOW,
      });
      regBatch.set(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-reg-1'), {
        uid: 'fresh-signup-user',
        termsVersion: '2026-12-12-draft-v1',
        privacyVersion: '2026-12-12-draft-v1',
        acceptedAt: serverTimestamp(),
        source: 'REGISTRATION',
      });
      regBatch.set(doc(fresh, 'auditLogs/audit-reg-1'), {
        actorUid: 'fresh-signup-user',
        organisationId: null,
        action: 'ACCOUNT_REGISTERED',
        targetCollection: 'users',
        targetId: 'fresh-signup-user',
        metadata: { termsAcceptedVersion: '2026-12-12-draft-v1' },
        createdAt: NOW,
      });
      await registrationOutcome(regBatch.commit());
      const freshUser = doc(fresh, 'users/fresh-signup-user');
      const originalProof = doc(freshUser, 'policyAcceptances', 'acc-reg-1');
      expect((await getDoc(freshUser)).exists()).toBe(!paused);
      expect((await getDoc(originalProof)).exists()).toBe(!paused);
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        expect((await getDoc(doc(db, 'auditLogs/audit-reg-1'))).exists()).toBe(!paused);
        if (paused) {
          // Seed an existing account only AFTER proving the rejected batch left no documents.
          const ref = doc(db, 'users/fresh-signup-user');
          const acceptedAt = Timestamp.fromMillis(Date.parse(NOW));
          const version = '2026-12-12-draft-v1';
          await setDoc(ref, {
            uid: 'fresh-signup-user', platformRole: 'USER', status: 'ACTIVE',
            termsAcceptedVersion: version, privacyAcceptedVersion: version, termsAcceptedAt: acceptedAt,
            latestPolicyAcceptedAt: acceptedAt, latestPolicyAcceptanceId: 'acc-reg-1',
          });
          await setDoc(doc(ref, 'policyAcceptances', 'acc-reg-1'), {
            uid: 'fresh-signup-user', termsVersion: version, privacyVersion: version,
            source: 'REGISTRATION', acceptedAt,
          });
        }
      });
      await assertSucceeds(updateDoc(freshUser, { displayName: 'Existing fixture' }));
      expect((await getDoc(originalProof)).exists()).toBe(true);

      // B-3: Deleting termsAcceptedAt via deleteField() or changing version without REACCEPTANCE batch fails
      await assertFails(
        updateDoc(doc(fresh, 'users/fresh-signup-user'), {
          termsAcceptedAt: deleteField(),
        }),
      );
      await assertFails(
        updateDoc(doc(fresh, 'users/fresh-signup-user'), {
          termsAcceptedVersion: '2027-fake-v2',
        }),
      );

      // The paused release also freezes reacceptance for existing accounts.
      const reacceptBatch = writeBatch(fresh);
      reacceptBatch.update(doc(fresh, 'users/fresh-signup-user'), {
        termsAcceptedVersion: '2027-01-01-v2',
        privacyAcceptedVersion: '2027-01-01-v2',
        latestPolicyAcceptanceId: 'acc-re-2',
        latestPolicyAcceptedAt: serverTimestamp(),
        updatedAt: NOW,
      });
      reacceptBatch.set(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-re-2'), {
        uid: 'fresh-signup-user',
        termsVersion: '2027-01-01-v2',
        privacyVersion: '2027-01-01-v2',
        acceptedAt: serverTimestamp(),
        source: 'REACCEPTANCE',
      });
      await registrationOutcome(reacceptBatch.commit());
      const proof2 = doc(freshUser, 'policyAcceptances', 'acc-re-2');
      expect((await getDoc(proof2)).exists()).toBe(!paused);
      expect((await getDoc(freshUser)).data()?.latestPolicyAcceptanceId).toBe(
        paused ? 'acc-reg-1' : 'acc-re-2',
      );
      if (paused) {
        // The later replay assertion must target a pre-existing second proof in both modes.
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          const ref = doc(ctx.firestore(), 'users/fresh-signup-user');
          const acceptedAt = Timestamp.fromMillis(Date.parse(NOW) + 1000);
          const version = '2027-01-01-v2';
          await setDoc(doc(ref, 'policyAcceptances', 'acc-re-2'), {
            uid: 'fresh-signup-user', termsVersion: version, privacyVersion: version,
            source: 'REACCEPTANCE', acceptedAt,
          });
          await updateDoc(ref, {
            termsAcceptedVersion: version, privacyAcceptedVersion: version,
            latestPolicyAcceptanceId: 'acc-re-2', latestPolicyAcceptedAt: acceptedAt,
          });
        });
        expect((await getDoc(proof2)).exists()).toBe(true);
      }

      // B-2: Profile-less Auth user and SUSPENDED user cannot write to policyAcceptances
      await assertFails(
        setDoc(doc(noAcceptCtx, 'users/no-accept-user/policyAcceptances/acc-orphan'), {
          uid: 'no-accept-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: serverTimestamp(),
          source: 'REGISTRATION',
        }),
      );
      await assertFails(
        setDoc(doc(suspended, 'users/suspended-user/policyAcceptances/acc-susp'), {
          uid: 'suspended-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: serverTimestamp(),
          source: 'REACCEPTANCE',
        }),
      );

      // Spoofed client timestamp on policyAcceptances or cross-UID acceptance fails
      await assertFails(
        setDoc(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-spoof'), {
          uid: 'fresh-signup-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: NOW,
          source: 'REACCEPTANCE',
        }),
      );
      await assertFails(
        setDoc(doc(ordinary, 'users/fresh-signup-user/policyAcceptances/acc-cross'), {
          uid: 'fresh-signup-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: serverTimestamp(),
          source: 'REACCEPTANCE',
        }),
      );
      await assertFails(
        setDoc(doc(unauth, 'users/fresh-signup-user/policyAcceptances/acc-unauth'), {
          uid: 'fresh-signup-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: serverTimestamp(),
          source: 'REGISTRATION',
        }),
      );

      // Policy acceptance records are strictly immutable (no update or delete)
      await assertFails(
        updateDoc(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-reg-1'), {
          termsVersion: 'tampered',
        }),
      );
      await assertFails(
        deleteDoc(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-reg-1')),
      );

      // Privileged platformRole assignment during signup is denied
      const escalated = testEnv.authenticatedContext('escalated-signup').firestore();
      await assertFails(
        setDoc(doc(escalated, 'users/escalated-signup'), {
          uid: 'escalated-signup',
          displayName: 'Escalated',
          email: 'esc@test.local',
          countryCode: 'NG',
          locale: 'en-NG',
          platformRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
          termsAcceptedVersion: '2026-12-12-draft-v1',
          privacyAcceptedVersion: '2026-12-12-draft-v1',
          termsAcceptedAt: serverTimestamp(),
          latestPolicyAcceptanceId: 'acc-esc',
          createdAt: NOW,
          updatedAt: NOW,
        }),
      );

      // ADV-1, ADV-2, ADV-3: Legacy backdating, REACCEPTANCE replay, timestamp mismatch,
      // and post-registration REGISTRATION doc spam fail under both policies.
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'users/legacy-no-terms'), {
          uid: 'legacy-no-terms',
          displayName: 'Legacy User',
          email: 'legacy@test.local',
          countryCode: 'NG',
          locale: 'en-NG',
          platformRole: 'USER',
          status: 'ACTIVE',
          createdAt: NOW,
          updatedAt: NOW,
        });
      });
      const legacyNoTerms = testEnv.authenticatedContext('legacy-no-terms').firestore();
      // ADV-1: Backdating termsAcceptedAt via self-update fails
      await assertFails(
        updateDoc(doc(legacyNoTerms, 'users/legacy-no-terms'), {
          displayName: 'Legacy Tamper',
          termsAcceptedAt: '1999-01-01T00:00:00Z',
        }),
      );
      // Legitimate legacy policy acceptance uses serverTimestamp() atomic REACCEPTANCE batch
      const legacyAcceptBatch = writeBatch(legacyNoTerms);
      legacyAcceptBatch.update(doc(legacyNoTerms, 'users/legacy-no-terms'), {
        termsAcceptedVersion: '2026-12-12-draft-v1',
        privacyAcceptedVersion: '2026-12-12-draft-v1',
        latestPolicyAcceptanceId: 'acc-leg-1',
        latestPolicyAcceptedAt: serverTimestamp(),
        updatedAt: NOW,
      });
      legacyAcceptBatch.set(doc(legacyNoTerms, 'users/legacy-no-terms/policyAcceptances/acc-leg-1'), {
        uid: 'legacy-no-terms',
        termsVersion: '2026-12-12-draft-v1',
        privacyVersion: '2026-12-12-draft-v1',
        acceptedAt: serverTimestamp(),
        source: 'REACCEPTANCE',
      });
      await registrationOutcome(legacyAcceptBatch.commit());
      expect((await getDoc(doc(legacyNoTerms, 'users/legacy-no-terms/policyAcceptances/acc-leg-1'))).exists()).toBe(!paused);

      // ADV-2: Replaying existing acceptance doc ('acc-re-2' or 'acc-leg-1') to get new serverTimestamp fails
      await assertFails(
        updateDoc(doc(fresh, 'users/fresh-signup-user'), {
          termsAcceptedVersion: '2027-01-01-v2',
          privacyAcceptedVersion: '2027-01-01-v2',
          latestPolicyAcceptanceId: 'acc-re-2',
          latestPolicyAcceptedAt: serverTimestamp(),
        }),
      );
      // Mismatched latestPolicyAcceptedAt (client ISO string instead of serverTimestamp) fails
      const mismatchTsBatch = writeBatch(fresh);
      mismatchTsBatch.update(doc(fresh, 'users/fresh-signup-user'), {
        termsAcceptedVersion: '2027-02-01-v3',
        privacyAcceptedVersion: '2027-02-01-v3',
        latestPolicyAcceptanceId: 'acc-mismatch-ts',
        latestPolicyAcceptedAt: NOW,
      });
      mismatchTsBatch.set(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-mismatch-ts'), {
        uid: 'fresh-signup-user',
        termsVersion: '2027-02-01-v3',
        privacyVersion: '2027-02-01-v3',
        acceptedAt: serverTimestamp(),
        source: 'REACCEPTANCE',
      });
      await assertFails(mismatchTsBatch.commit());

      // Mismatched versions between user doc and acceptance doc fails
      const mismatchVerBatch = writeBatch(fresh);
      mismatchVerBatch.update(doc(fresh, 'users/fresh-signup-user'), {
        termsAcceptedVersion: '2027-02-01-v3',
        privacyAcceptedVersion: '2027-02-01-v3',
        latestPolicyAcceptanceId: 'acc-mismatch-ver',
        latestPolicyAcceptedAt: serverTimestamp(),
      });
      mismatchVerBatch.set(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-mismatch-ver'), {
        uid: 'fresh-signup-user',
        termsVersion: '2027-02-01-v999',
        privacyVersion: '2027-02-01-v3',
        acceptedAt: serverTimestamp(),
        source: 'REACCEPTANCE',
      });
      await assertFails(mismatchVerBatch.commit());

      // ADV-3: Already-registered active user cannot append spurious REGISTRATION docs
      await assertFails(
        setDoc(doc(fresh, 'users/fresh-signup-user/policyAcceptances/acc-reg-spam'), {
          uid: 'fresh-signup-user',
          termsVersion: '2026-12-12-draft-v1',
          privacyVersion: '2026-12-12-draft-v1',
          acceptedAt: serverTimestamp(),
          source: 'REGISTRATION',
        }),
      );
    });
  });

  describe('O. Public Privacy Hardening & Backing Passport Existence (RT-PRIV-1)', () => {
    it('blocks uppercase/mixed-case URLs and decimal GPS coordinates via direct SDK while permitting legitimate measurements, and blocks stale/deleted/revoked/mismatched public projections', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'passports/pass-revoked'), {
          resourceId: 'res-a',
          ownerUid: 'orgA-admin',
          organisationId: 'org-a',
          passportNumber: 'REB-NG-2026-REVOKED',
          resourceTitle: 'Revoked Laptop',
          categoryId: 'computers-laptops',
          condition: 'MINOR_FAULT',
          currentStatus: 'REVOKED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          publicVisibility: 'PUBLIC',
          latestEventHash: 'h-rev',
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-REVOKED'), {
          passportId: 'pass-revoked',
          passportNumber: 'REB-NG-2026-REVOKED',
          resourceTitle: 'Revoked Laptop',
          categoryId: 'computers-laptops',
          condition: 'MINOR_FAULT',
          currentStatus: 'REVOKED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-REVOKED/events/ev-rev'), {
          eventType: 'REGISTERED',
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'h-rev',
          previousEventHash: 'GENESIS',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-ORPHAN'), {
          passportId: 'pass-nonexistent',
          passportNumber: 'REB-NG-2026-ORPHAN',
          resourceTitle: 'Stale Orphan Projection',
          categoryId: 'computers-laptops',
          condition: 'WORKING',
          currentStatus: 'REGISTERED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          createdAt: NOW,
          updatedAt: NOW,
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-MISMATCH'), {
          passportId: 'pass-a',
          passportNumber: 'REB-NG-2026-MISMATCH',
          resourceTitle: 'Mismatched Projection',
          categoryId: 'computers-laptops',
          condition: 'MINOR_FAULT',
          currentStatus: 'REGISTERED',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          createdAt: NOW,
          updatedAt: NOW,
        });
      });

      const anon = testEnv.unauthenticatedContext().firestore();
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();

      // 1. Existing valid PUBLIC backing passport and individual backed event remain readable; collection list closed in Stage D (AUD-3B11-6)
      await assertSucceeds(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001')));
      await assertSucceeds(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001/events/ev-1')));
      await assertFails(getDocs(collection(anon, 'publicPassports/REB-NG-2026-000001/events')));

      // Orphaned, hash-mismatched, and wrong-passport public event documents are DENIED on get even for active PUBLIC passport
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-000001/events/ev-orphan'), {
          eventType: 'REGISTERED',
          timestamp: NOW,
          location: 'Dutse, Jigawa, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'orphan-hash',
          previousEventHash: 'GENESIS',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'passports/pass-a/events/ev-tamper-hash'), {
          passportId: 'pass-a',
          eventType: 'ASSESSED',
          previousCustodianId: 'org-a',
          newCustodianId: 'org-a',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          timestamp: NOW,
          location: 'Dutse, NG',
          evidenceReference: 'ev',
          notes: 'n',
          verificationLevel: 'RECORDED',
          previousEventHash: 'hash1',
          eventHash: 'real-private-hash',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-000001/events/ev-tamper-hash'), {
          eventType: 'ASSESSED',
          timestamp: NOW,
          location: 'Dutse, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'forged-public-hash',
          previousEventHash: 'hash1',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'passports/pass-a/events/ev-wrong-pid'), {
          passportId: 'pass-other',
          eventType: 'ASSESSED',
          previousCustodianId: 'org-a',
          newCustodianId: 'org-a',
          actorUid: 'orgA-admin',
          organisationId: 'org-a',
          timestamp: NOW,
          location: 'Dutse, NG',
          evidenceReference: 'ev',
          notes: 'n',
          verificationLevel: 'RECORDED',
          previousEventHash: 'hash1',
          eventHash: 'wrong-pid-hash',
          schemaVersion: '1.0',
        });
        await setDoc(doc(db, 'publicPassports/REB-NG-2026-000001/events/ev-wrong-pid'), {
          eventType: 'ASSESSED',
          timestamp: NOW,
          location: 'Dutse, NG',
          verificationLevel: 'RECORDED',
          eventHash: 'wrong-pid-hash',
          previousEventHash: 'hash1',
          schemaVersion: '1.0',
        });
      });
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001/events/ev-orphan')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001/events/ev-tamper-hash')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001/events/ev-wrong-pid')));

      // 2. Non-existent public passport document cleanly evaluates resource == null (does not exist)
      const missingSnap = await assertSucceeds(getDoc(doc(anon, 'publicPassports/REB-NG-DOES-NOT-EXIST')));
      expect(missingSnap.exists()).toBe(false);

      // 3. Stale orphan, revoked, and mismatched projections + nested events are DENIED to public readers
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-ORPHAN')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-REVOKED')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-REVOKED/events/ev-rev')));
      await assertFails(getDocs(collection(anon, 'publicPassports/REB-NG-2026-REVOKED/events')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-MISMATCH')));

      // Deleting an active backing private passport immediately revokes public projection readability
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await deleteDoc(doc(ctx.firestore(), 'passports/pass-a'));
      });
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001')));
      await assertFails(getDoc(doc(anon, 'publicPassports/REB-NG-2026-000001/events/ev-1')));
      await assertFails(getDocs(collection(anon, 'publicPassports/REB-NG-2026-000001/events')));

      // Restore pass-a cleanly for URL/GPS write tests below
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'passports/pass-a'), {
          resourceId: 'res-a',
          ownerUid: 'orgA-admin',
          organisationId: 'org-a',
          passportNumber: 'REB-NG-2026-000001',
          resourceTitle: 'Org A Laptop',
          categoryId: 'computers-laptops',
          manufacturer: 'Dell',
          model: 'Latitude 5420',
          condition: 'MINOR_FAULT',
          currentStatus: 'REGISTERED',
          currentCustodianId: 'org-a',
          verificationLevel: 'RECORDED',
          finalOutcome: null,
          publicVisibility: 'PUBLIC',
          latestEventHash: 'hash1',
          createdAt: NOW,
          updatedAt: NOW,
        });
      });

      // 4. Case-insensitive/non-HTTP URLs, obfuscated protocols, dangerous URIs, and decimal GPS coordinates rejected directly at Firestore Rules (AUD-3B11-6)
      const piiPayloads = [
        { resourceTitle: 'Laptop HTTPS://EVIL.TEST/LEAK', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop Http://Evil.Ng', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop WWW.PHISH.NG', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop WwW.Mixed.ng/path', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop WWW . PHISH.NG', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop ftp://evil.test/leak', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop FTPS://FILES.NG/a', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop http : //obfuscated.ng', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop mailto:leak@evil.ng', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop tel:+2348031234567', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop javascript:alert(1)', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop data:text/html,leak', manufacturer: 'Dell' },
        { resourceTitle: 'Valid Laptop', manufacturer: 'HTTPS://BAD.NG' },
        { resourceTitle: 'Laptop +11.7562, -9.3389', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop -6.5244, 3.3792', manufacturer: 'Dell' },
        { resourceTitle: 'Laptop 11.7562;9.3389', manufacturer: 'Dell' },
      ];

      for (const bad of piiPayloads) {
        await assertFails(
          updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
            resourceTitle: bad.resourceTitle,
            manufacturer: bad.manufacturer,
            updatedAt: NOW,
          }),
        );
      }

      // 5. Ordinary hardware specs must be ALLOWED (no false positives from URL or decimal GPS patterns)
      await assertSucceeds(
        updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
          resourceTitle: 'Dell Latitude 15.6 inch 16GB RAM 2.40GHz',
          manufacturer: 'Dell',
          updatedAt: NOW,
        }),
      );
      await assertSucceeds(
        updateDoc(doc(orgA, 'publicPassports/REB-NG-2026-000001'), {
          resourceTitle: 'HP ProBook 450 G8 14.0-inch 16:9 2.3GHz',
          manufacturer: 'HP',
          updatedAt: NOW,
        }),
      );
    });
  });
});
