import type {
  MarketplaceTransactionStatus,
  PartnerVerificationStatus,
  ResourceLifecycleStatus,
} from './types';

export const RESOURCE_LIFECYCLE_TRANSITIONS: Record<
  ResourceLifecycleStatus,
  readonly ResourceLifecycleStatus[]
> = {
  REGISTERED: ['ASSESSED', 'CANCELLED', 'SUSPENDED'],
  ASSESSED: ['LISTED', 'MATCHED', 'UNRECOVERABLE', 'CANCELLED', 'SUSPENDED'],
  LISTED: ['MATCHED', 'CANCELLED', 'SUSPENDED'],
  MATCHED: ['COLLECTED', 'LISTED', 'DISPUTED', 'CANCELLED', 'SUSPENDED'],
  COLLECTED: ['IN_PROCESSING', 'DISPUTED', 'SUSPENDED'],
  IN_PROCESSING: ['RECOVERED', 'UNRECOVERABLE', 'DISPUTED', 'SUSPENDED'],
  DISPUTED: [
    'MATCHED',
    'COLLECTED',
    'IN_PROCESSING',
    'RECOVERED',
    'UNRECOVERABLE',
    'CANCELLED',
    'SUSPENDED',
  ],
  SUSPENDED: [
    'REGISTERED',
    'ASSESSED',
    'LISTED',
    'MATCHED',
    'COLLECTED',
    'IN_PROCESSING',
    'CANCELLED',
  ],
  RECOVERED: [],
  UNRECOVERABLE: [],
  CANCELLED: [],
};

export function canTransitionLifecycleStatus(
  from: ResourceLifecycleStatus,
  to: ResourceLifecycleStatus,
): boolean {
  return RESOURCE_LIFECYCLE_TRANSITIONS[from].includes(to);
}

export function isTerminalLifecycleStatus(status: ResourceLifecycleStatus): boolean {
  return status === 'RECOVERED' || status === 'UNRECOVERABLE' || status === 'CANCELLED';
}

export const TRANSACTION_STATUS_TRANSITIONS: Record<
  MarketplaceTransactionStatus,
  readonly MarketplaceTransactionStatus[]
> = {
  DRAFT: ['PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['RESERVED', 'IN_NEGOTIATION', 'EXPIRED', 'CANCELLED'],
  RESERVED: ['IN_NEGOTIATION', 'AGREED', 'CANCELLED', 'EXPIRED', 'DISPUTED'],
  IN_NEGOTIATION: ['AGREED', 'CANCELLED', 'EXPIRED', 'DISPUTED'],
  AGREED: ['COMPLETED', 'DISPUTED', 'CANCELLED'],
  DISPUTED: ['IN_NEGOTIATION', 'AGREED', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export function canTransitionTransactionStatus(
  from: MarketplaceTransactionStatus,
  to: MarketplaceTransactionStatus,
): boolean {
  return TRANSACTION_STATUS_TRANSITIONS[from].includes(to);
}

export const PARTNER_VERIFICATION_TRANSITIONS: Record<
  PartnerVerificationStatus,
  readonly PartnerVerificationStatus[]
> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['VERIFIED', 'REJECTED'],
  VERIFIED: ['SUSPENDED', 'EXPIRED', 'UNDER_REVIEW'],
  REJECTED: ['SUBMITTED', 'UNDER_REVIEW'],
  SUSPENDED: ['UNDER_REVIEW', 'REJECTED'],
  EXPIRED: ['SUBMITTED', 'UNDER_REVIEW'],
};

export function normalizePartnerVerificationStatus(
  status: PartnerVerificationStatus | 'PENDING',
): PartnerVerificationStatus {
  return status === 'PENDING' ? 'SUBMITTED' : status;
}

export function canTransitionPartnerStatus(
  from: PartnerVerificationStatus | 'PENDING',
  to: PartnerVerificationStatus,
): boolean {
  const normalized = normalizePartnerVerificationStatus(from);
  return PARTNER_VERIFICATION_TRANSITIONS[normalized].includes(to);
}
