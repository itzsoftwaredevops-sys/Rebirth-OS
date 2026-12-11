import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { OrgAssignableRole } from '@/domain/roles';
import type { Organisation, OrganisationMember } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import type { CreateOrganisationInput, InviteMemberInput } from '@/validation/schemas';
import { recordAuditLog } from './auditService';

export interface UserOrganisationMembership {
  organisation: Organisation;
  membership: OrganisationMember;
}

export interface OrganisationInvitation {
  id: string;
  organisationId: string;
  organisationName: string;
  inviteeEmail: string;
  role: OrgAssignableRole;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  invitedByUid: string;
  createdAt: string;
}

export async function createOrganisation(
  actor: { uid: string; email: string; displayName: string },
  input: CreateOrganisationInput,
): Promise<Organisation> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();

  const orgRef = await addDoc(collection(db, 'organisations'), {
    name: input.name,
    legalName: input.legalName,
    organisationType: input.organisationType,
    countryCode: input.countryCode.toUpperCase(),
    currencyCode: input.currencyCode.toUpperCase(),
    address: input.address,
    verificationStatus: 'PENDING',
    createdByUid: actor.uid,
    createdAt: now,
    updatedAt: now,
  });

  const membership: OrganisationMember = {
    uid: actor.uid,
    email: actor.email,
    displayName: actor.displayName,
    role: 'ORGANIZATION_ADMIN',
    membershipStatus: 'ACTIVE',
    joinedAt: now,
    invitedBy: actor.uid,
  };

  await setDoc(doc(db, 'organisations', orgRef.id, 'members', actor.uid), membership);

  await recordAuditLog({
    actorUid: actor.uid,
    organisationId: orgRef.id,
    action: 'ORGANISATION_CREATED',
    targetCollection: 'organisations',
    targetId: orgRef.id,
    metadata: { name: input.name, countryCode: input.countryCode },
  });

  return {
    id: orgRef.id,
    name: input.name,
    legalName: input.legalName,
    organisationType: input.organisationType,
    countryCode: input.countryCode.toUpperCase(),
    currencyCode: input.currencyCode.toUpperCase(),
    address: input.address,
    verificationStatus: 'PENDING',
    createdByUid: actor.uid,
    createdAt: now,
    updatedAt: now,
  };
}

export async function listUserOrganisations(uid: string): Promise<UserOrganisationMembership[]> {
  const { db } = getFirebaseServices();
  const membershipQuery = query(
    collectionGroup(db, 'members'),
    where('uid', '==', uid),
    where('membershipStatus', '==', 'ACTIVE'),
    limit(20),
  );

  const snapshot = await getDocs(membershipQuery);
  const results: UserOrganisationMembership[] = [];

  for (const memberDoc of snapshot.docs) {
    const orgRef = memberDoc.ref.parent.parent;
    if (!orgRef) continue;
    const orgSnap = await getDoc(orgRef);
    if (!orgSnap.exists()) continue;
    results.push({
      organisation: { id: orgSnap.id, ...(orgSnap.data() as Omit<Organisation, 'id'>) },
      membership: memberDoc.data() as OrganisationMember,
    });
  }

  return results;
}

export async function listOrganisationMembers(orgId: string): Promise<OrganisationMember[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(query(collection(db, 'organisations', orgId, 'members'), limit(50)));
  return snap.docs.map((d) => d.data() as OrganisationMember);
}

export async function updateMemberRole(
  orgId: string,
  targetUid: string,
  role: OrgAssignableRole,
  actorUid: string,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'organisations', orgId, 'members', targetUid), { role });
  await recordAuditLog({
    actorUid,
    organisationId: orgId,
    action: 'MEMBER_ROLE_UPDATED',
    targetCollection: `organisations/${orgId}/members`,
    targetId: targetUid,
    metadata: { role },
  });
}

export async function inviteOrganisationMember(
  org: { id: string; name: string },
  actorUid: string,
  input: InviteMemberInput,
): Promise<OrganisationInvitation> {
  const { db } = getFirebaseServices();
  const now = new Date().toISOString();
  const payload = {
    organisationId: org.id,
    organisationName: org.name,
    inviteeEmail: input.email.toLowerCase(),
    role: input.role,
    status: 'PENDING' as const,
    invitedByUid: actorUid,
    createdAt: now,
  };

  const ref = await addDoc(collection(db, 'invitations'), payload);

  await recordAuditLog({
    actorUid,
    organisationId: org.id,
    action: 'MEMBER_INVITED',
    targetCollection: 'invitations',
    targetId: ref.id,
    metadata: { inviteeEmail: payload.inviteeEmail, role: input.role },
  });

  return { id: ref.id, ...payload };
}

export async function listOrganisationInvitations(orgId: string): Promise<OrganisationInvitation[]> {
  const { db } = getFirebaseServices();
  const snap = await getDocs(
    query(collection(db, 'invitations'), where('organisationId', '==', orgId), limit(30)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrganisationInvitation, 'id'>) }));
}

export async function updateOrganisationProfile(
  orgId: string,
  actorUid: string,
  updates: Pick<Organisation, 'name' | 'legalName' | 'address' | 'countryCode' | 'currencyCode'>,
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'organisations', orgId), {
    ...updates,
    countryCode: updates.countryCode.toUpperCase(),
    currencyCode: updates.currencyCode.toUpperCase(),
    updatedAt: new Date().toISOString(),
  });

  await recordAuditLog({
    actorUid,
    organisationId: orgId,
    action: 'ORGANISATION_UPDATED',
    targetCollection: 'organisations',
    targetId: orgId,
    metadata: { name: updates.name },
  });
}
