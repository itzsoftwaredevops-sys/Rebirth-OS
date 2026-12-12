import fs from 'node:fs';
import path from 'node:path';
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
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const PROJECT_ID = 'rebirth-os-rules-test';
const RULES_PATH = path.resolve(process.cwd(), 'firebase/firestore.rules');
const NOW = '2026-12-12T00:00:00.000Z';

let testEnv: RulesTestEnvironment;

async function seedSecurityFixtures() {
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

describe('REBIRTH OS Firestore Security Rules (Emulator Suite)', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: fs.readFileSync(RULES_PATH, 'utf8'),
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedSecurityFixtures();
  });

  afterAll(async () => {
    await testEnv.cleanup();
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
        }),
      );
      await assertSucceeds(
        setDoc(doc(newUser, 'users/new-user'), {
          uid: 'new-user',
          platformRole: 'USER',
          status: 'ACTIVE',
        }),
      );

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
    });

    it('executes real runTransaction custody attestation, visibility toggle republish, and atomic admin verification', async () => {
      const partner = testEnv.authenticatedContext('partner-user').firestore();
      const orgA = testEnv.authenticatedContext('orgA-admin').firestore();
      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();

      // 1. Partner atomically appends an ATTESTED custody event via runTransaction
      await assertSucceeds(
        runTransaction(partner, async (tx) => {
          const pSnap = await tx.get(doc(partner, 'passports/pass-a'));
          expect(pSnap.exists()).toBe(true);
          tx.set(doc(partner, 'passports/pass-a/events/ev-attested'), {
            passportId: 'pass-a',
            eventType: 'COLLECTED',
            previousCustodianId: 'org-a',
            newCustodianId: 'partner-org',
            actorUid: 'partner-user',
            organisationId: 'org-a',
            timestamp: NOW,
            location: 'Dutse, Jigawa, NG',
            evidenceReference: 'hs-1',
            notes: 'Collected for repair.',
            verificationLevel: 'ATTESTED',
            previousEventHash: 'hash1',
            eventHash: 'hash-att-2',
            schemaVersion: '1.0',
          });
          tx.update(doc(partner, 'passports/pass-a'), {
            currentStatus: 'COLLECTED',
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
            currentStatus: 'COLLECTED',
            verificationLevel: 'ATTESTED',
            finalOutcome: null,
            createdAt: NOW,
            updatedAt: NOW,
          });
          tx.set(doc(partner, 'publicPassports/REB-NG-2026-000001/events/ev-attested'), {
            eventType: 'COLLECTED',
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
            currentStatus: 'COLLECTED',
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
              eventType: 'COLLECTED',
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
      });

      const ordinary = testEnv.authenticatedContext('ordinary-user').firestore();
      const platAdmin = testEnv.authenticatedContext('plat-admin').firestore();

      // Ordinary user cannot approve their own impact record or set verifiedWeightGrams on create
      await assertFails(
        updateDoc(doc(ordinary, 'impactRecords/imp-user-sub'), {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          verifiedWeightGrams: 1180,
        }),
      );

      // Platform admin cannot self-approve their own impact record
      await assertFails(
        updateDoc(doc(platAdmin, 'impactRecords/imp-admin-own'), {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          reviewedByUid: 'plat-admin',
          verifiedWeightGrams: 950,
        }),
      );

      // Independent platform admin can approve and set verifiedWeightGrams on another user's record
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'impactRecords/imp-user-sub'), {
          reviewStatus: 'APPROVED',
          verificationLevel: 'INDEPENDENTLY_VERIFIED',
          reviewedByUid: 'plat-admin',
          verifiedWeightGrams: 1180,
        }),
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
      await assertSucceeds(
        updateDoc(doc(platAdmin, 'disputes/dsp-1'), {
          status: 'RESOLVED',
          resolutionReason: 'Rescheduled pickup completed.',
        }),
      );

      // Partner 7-state rules: orgA admin can create DRAFT and transition DRAFT -> SUBMITTED, not VERIFIED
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
      await assertSucceeds(
        updateDoc(doc(orgA, 'partners/p-orgA'), { verificationStatus: 'SUBMITTED' }),
      );
      await assertFails(
        updateDoc(doc(orgA, 'partners/p-orgA'), { verificationStatus: 'VERIFIED' }),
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
    });
  });
});
