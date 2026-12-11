import type { MarketplaceTransactionStatus, ResourceLifecycleStatus } from './types';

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
