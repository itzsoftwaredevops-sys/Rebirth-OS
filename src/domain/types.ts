import type { PlatformRole, UserRole } from './roles';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DELETION_REQUESTED';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export type PartnerVerificationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'EXPIRED';

export interface PartnerVerificationDecision {
  fromStatus: PartnerVerificationStatus;
  toStatus: PartnerVerificationStatus;
  actorUid: string;
  reason: string;
  decidedAt: string;
}

export type ImpactReviewStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUESTED';

export type ImpactReviewDecision = 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED';

export type FirestoreTimestampLike =
  | string
  | { toDate: () => Date }
  | { seconds: number; nanoseconds?: number };

export interface ImpactReviewEntry {
  reviewEventId?: string;
  decision: ImpactReviewDecision;
  reviewerUid: string;
  rationale: string;
  verifiedWeightGrams: number | null;
  reviewedAt?: FirestoreTimestampLike;
}

export type SupportTicketStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface SupportTicket {
  id: string;
  name: string;
  email: string;
  organisation: string | null;
  topic: string;
  message: string;
  userUid: string | null;
  status: SupportTicketStatus;
  assignedToUid?: string | null;
  internalNotes?: string | null;
  hasLegacyParentInternalNotes?: boolean;
  resolutionSummary?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export interface DisputeRecord {
  id: string;
  reporterUid: string;
  organisationId: string | null;
  transactionId: string;
  reason: string;
  status: DisputeStatus;
  assignedToUid?: string | null;
  resolutionReason?: string | null;
  resolvedByUid?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type VerificationLevel = 'RECORDED' | 'ATTESTED' | 'INDEPENDENTLY_VERIFIED';

export type MeasurementSystem = 'METRIC' | 'IMPERIAL';

export type ResourceCondition =
  | 'WORKING'
  | 'MINOR_FAULT'
  | 'MAJOR_FAULT'
  | 'NON_FUNCTIONAL'
  | 'PARTS_ONLY'
  | 'HAZARDOUS_DAMAGED';

export type RecoveryPreference =
  | 'REUSE'
  | 'REPAIR'
  | 'REFURBISH'
  | 'RECYCLE'
  | 'SELL'
  | 'DONATE'
  | 'ASSESS_FIRST';

export type ResourceLifecycleStatus =
  | 'REGISTERED'
  | 'ASSESSED'
  | 'LISTED'
  | 'MATCHED'
  | 'COLLECTED'
  | 'IN_PROCESSING'
  | 'RECOVERED'
  | 'SUSPENDED'
  | 'CANCELLED'
  | 'DISPUTED'
  | 'UNRECOVERABLE';

export type AssessmentRecommendation =
  | 'REUSE_CANDIDATE'
  | 'REPAIR_CANDIDATE'
  | 'REFURBISHMENT_CANDIDATE'
  | 'RECYCLING_CANDIDATE'
  | 'SPECIALIST_REVIEW_REQUIRED';

export type ListingType = 'PRODUCT' | 'RESOURCE' | 'RECOVERY_SERVICE';

export type MarketplaceTransactionStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'RESERVED'
  | 'IN_NEGOTIATION'
  | 'AGREED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'DISPUTED';

export type RecoveryOutcomeType = 'REUSED' | 'REPAIRED' | 'REFURBISHED' | 'RECYCLED';

export type OrganisationType =
  | 'SME'
  | 'CORPORATION'
  | 'UNIVERSITY'
  | 'GOVERNMENT'
  | 'NGO'
  | 'REPAIR_WORKSHOP'
  | 'REFURBISHER'
  | 'RECYCLER';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  countryCode: string;
  locale: string;
  platformRole: PlatformRole;
  status: AccountStatus;
  termsAcceptedVersion?: string;
  privacyAcceptedVersion?: string;
  termsAcceptedAt?: unknown;
  latestPolicyAcceptanceId?: string;
  latestPolicyAcceptedAt?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyAcceptanceRecord {
  id: string;
  uid: string;
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: unknown;
  source: 'REGISTRATION' | 'REACCEPTANCE';
}

export interface Organisation {
  id: string;
  name: string;
  legalName: string;
  organisationType: OrganisationType;
  countryCode: string;
  currencyCode: string;
  address: string;
  verificationStatus: VerificationStatus;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganisationMember {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  membershipStatus: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REMOVED';
  joinedAt: string;
  invitedBy: string;
}

export interface EvidenceReference {
  label: string;
  referenceType: 'PHOTO_METADATA' | 'DOCUMENT_REF' | 'EXTERNAL_LINK';
  uriOrRef: string;
  capturedAt: string;
}

export interface ResourceRecord {
  id: string;
  ownerUid: string;
  organisationId: string | null;
  categoryId: string;
  title: string;
  description: string;
  manufacturer: string | null;
  model: string | null;
  condition: ResourceCondition;
  approximateAgeYears: number | null;
  quantity: number;
  estimatedWeightGrams: number | null;
  measuredWeightGrams: number | null;
  countryCode: string;
  region: string;
  city: string;
  recoveryPreference: RecoveryPreference;
  ownershipDeclared: boolean;
  evidenceReferences: EvidenceReference[];
  contactPreferences: {
    allowInAppMessages: boolean;
    preferredWindow?: string;
  };
  consentAcceptedAt: string;
  lifecycleStatus: ResourceLifecycleStatus;
  visibility: 'PRIVATE_ORG' | 'PUBLIC_MARKETPLACE';
  createdAt: string;
  updatedAt: string;
}

export interface DigitalRebirthPassport {
  id: string;
  resourceId: string;
  ownerUid: string;
  organisationId: string | null;
  passportNumber: string;
  resourceTitle: string;
  categoryId: string;
  manufacturer: string | null;
  model: string | null;
  condition: ResourceCondition;
  currentStatus: ResourceLifecycleStatus;
  currentCustodianId: string;
  recoveryPartnerId: string | null;
  verificationLevel: VerificationLevel;
  finalOutcome: RecoveryOutcomeType | null;
  publicVisibility: 'PUBLIC' | 'PRIVATE';
  latestEventHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustodyEvent {
  id: string;
  passportId: string;
  eventType:
    | 'REGISTERED'
    | 'ASSESSED'
    | 'LISTED'
    | 'MATCHED'
    | 'COLLECTED'
    | 'IN_PROCESSING'
    | 'RECOVERED'
    | 'DISPUTED'
    | 'VERIFICATION_UPDATED'
    | 'CUSTODY_TRANSFERRED';
  previousCustodianId: string;
  newCustodianId: string;
  actorUid: string;
  organisationId: string | null;
  timestamp: string;
  location: string;
  evidenceReference: string | null;
  notes: string;
  verificationLevel: VerificationLevel;
  previousEventHash: string;
  eventHash: string;
  schemaVersion: string;
}

export interface ResourceAssessment {
  id: string;
  resourceId: string;
  organisationId: string | null;
  assessorUid: string;
  assessmentMethod: 'DETERMINISTIC_RULES';
  rulesVersion: string;
  recommendation: AssessmentRecommendation;
  confidenceScore: number;
  reasoning: string[];
  missingInformation: string[];
  safetyWarnings: string[];
  evidenceCompleteness: number;
  humanReviewRequired: boolean;
  createdAt: string;
}

export interface MarketplaceListing {
  id: string;
  resourceId: string | null;
  passportId: string | null;
  sellerUid: string;
  organisationId: string | null;
  listingType: ListingType;
  categoryId: string;
  title: string;
  description: string;
  condition: ResourceCondition;
  askingPriceMinor: number;
  currencyCode: string;
  countryCode: string;
  region: string;
  status: MarketplaceTransactionStatus;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceTransaction {
  id: string;
  listingId: string;
  resourceId: string | null;
  buyerUid: string;
  sellerUid: string;
  organisationId: string | null;
  transactionStatus: MarketplaceTransactionStatus;
  agreedAmountMinor: number;
  currencyCode: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface RecoveryPartnerProfile {
  id: string;
  organisationId: string;
  organisationName: string;
  partnerType: 'RECOVERY_PARTNER' | 'REPAIR_TECHNICIAN' | 'REFURBISHER';
  capabilities: string[];
  handlesHazardous: boolean;
  serviceRegions: string[];
  countryCode: string;
  verificationStatus: PartnerVerificationStatus | 'PENDING';
  verificationExpiresAt: string | null;
  permitReference: string | null;
  submittedByUid?: string | null;
  statusReason?: string | null;
  lastReviewedByUid?: string | null;
  lastReviewedAt?: string | null;
  verificationHistory?: PartnerVerificationDecision[];
  createdAt: string;
  updatedAt: string;
}

export interface ImpactRecord {
  id: string;
  resourceId: string;
  passportId: string;
  actorUid: string;
  organisationId: string | null;
  outcomeType: RecoveryOutcomeType;
  estimatedWeightGrams: number | null;
  measuredWeightGrams: number | null;
  verifiedWeightGrams: number | null;
  economicValueMinor: number;
  currencyCode: string;
  evidenceReference: string | null;
  methodologyVersion: string;
  verificationLevel: VerificationLevel;
  reviewStatus?: ImpactReviewStatus;
  latestReviewEventId?: string | null;
  reviewedByUid?: string | null;
  reviewedAt?: FirestoreTimestampLike | null;
  reviewRationale?: string | null;
  reviewHistory?: ImpactReviewEntry[];
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  organisationId: string | null;
  action: string;
  targetCollection: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CountryConfiguration {
  countryCode: string;
  name: string;
  currencyCode: string;
  locale: string;
  timeZone: string;
  measurementSystem: MeasurementSystem;
  regulatoryProfile: string;
}

export type StakeholderCategory =
  | 'INDIVIDUAL_HOUSEHOLD'
  | 'SME_CORPORATE'
  | 'UNIVERSITY_INSTITUTION'
  | 'REPAIR_TECHNICIAN'
  | 'REFURBISHER'
  | 'RECYCLER'
  | 'REGULATOR_NGO';

export type InterviewStatus = 'PLANNED' | 'COMPLETED' | 'CANCELLED';

export interface StakeholderInterview {
  id: string;
  referenceId: string;
  stakeholderCategory: StakeholderCategory;
  organisationType: OrganisationType | null;
  interviewDate: string;
  status: InterviewStatus;
  consentObtained: boolean;
  anonymisedConfirmed: boolean;
  researchThemes: string[];
  keyFindingsSummary: string;
  followUpActions: string;
  recordedByUid: string;
  createdAt: string;
  updatedAt: string;
}
