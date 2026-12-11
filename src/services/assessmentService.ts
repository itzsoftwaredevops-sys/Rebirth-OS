import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  evaluateResourceAssessment,
  type AssessmentInput,
} from '@/domain/assessment';
import { canTransitionLifecycleStatus } from '@/domain/lifecycle';
import type { ResourceAssessment, ResourceRecord } from '@/domain/types';
import { getFirebaseServices } from '@/infrastructure/firebase/client';
import { recordAuditLog } from './auditService';
import { transitionResourceStatus } from './resourceService';

export async function runAndSaveAssessment(options: {
  resource: ResourceRecord;
  assessorUid: string;
  input: AssessmentInput;
}): Promise<ResourceAssessment> {
  const { db } = getFirebaseServices();
  const result = evaluateResourceAssessment(options.input);
  const now = new Date().toISOString();

  const payload: Omit<ResourceAssessment, 'id'> = {
    resourceId: options.resource.id,
    organisationId: options.resource.organisationId,
    assessorUid: options.assessorUid,
    assessmentMethod: 'DETERMINISTIC_RULES',
    rulesVersion: result.rulesVersion,
    recommendation: result.recommendation,
    confidenceScore: result.confidenceScore,
    reasoning: result.reasoning,
    missingInformation: result.missingInformation,
    safetyWarnings: result.safetyWarnings,
    evidenceCompleteness: result.evidenceCompleteness,
    humanReviewRequired: result.humanReviewRequired,
    createdAt: now,
  };

  const ref = await addDoc(collection(db, 'assessments'), payload);

  if (canTransitionLifecycleStatus(options.resource.lifecycleStatus, 'ASSESSED')) {
    await transitionResourceStatus(options.resource, 'ASSESSED', options.assessorUid);
  }

  await recordAuditLog({
    actorUid: options.assessorUid,
    organisationId: options.resource.organisationId,
    action: 'RESOURCE_ASSESSED',
    targetCollection: 'assessments',
    targetId: ref.id,
    metadata: {
      resourceId: options.resource.id,
      recommendation: result.recommendation,
      humanReviewRequired: result.humanReviewRequired,
    },
  });

  return { id: ref.id, ...payload };
}

export async function listAssessments(options: {
  assessorUid: string;
  organisationId: string | null;
}): Promise<ResourceAssessment[]> {
  const { db } = getFirebaseServices();
  const q = options.organisationId
    ? query(
        collection(db, 'assessments'),
        where('organisationId', '==', options.organisationId),
        orderBy('createdAt', 'desc'),
        limit(30),
      )
    : query(
        collection(db, 'assessments'),
        where('assessorUid', '==', options.assessorUid),
        orderBy('createdAt', 'desc'),
        limit(30),
      );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ResourceAssessment, 'id'>) }));
}
