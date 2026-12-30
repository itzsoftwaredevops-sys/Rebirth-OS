/**
 * Accessible human-readable display labels for stored platform enum values.
 * Never mutate stored Firestore values, filter options, or raw CSV export fields
 * with these labels — use strictly for rendered UI copy and accessible badges.
 */
const ENUM_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  // Verification & partner lifecycle
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  EXPIRED: 'Expired',

  // Account & membership status
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  INVITED: 'Invited',
  REMOVED: 'Removed',
  DELETION_REQUESTED: 'Deletion requested',

  // Partner types
  REPAIR_TECHNICIAN: 'Repair technician',
  REFURBISHER: 'Refurbisher',
  RECOVERY_PARTNER: 'Recovery partner',

  // Resource condition
  WORKING: 'Working',
  MINOR_FAULT: 'Minor fault',
  MAJOR_FAULT: 'Major fault',
  NON_FUNCTIONAL: 'Non-functional',
  PARTS_ONLY: 'Parts only',
  HAZARDOUS_DAMAGED: 'Hazardous / damaged',
  UNKNOWN: 'Unknown',

  // Resource & passport lifecycle
  REGISTERED: 'Registered',
  ASSESSED: 'Assessed',
  LISTED: 'Listed',
  MATCHED: 'Matched',
  COLLECTED: 'Collected',
  IN_PROCESSING: 'In processing',
  IN_RECOVERY: 'In recovery',
  RECOVERED: 'Recovered',
  DISPUTED: 'Disputed',
  UNRECOVERABLE: 'Unrecoverable',
  CANCELLED: 'Cancelled',
  REVOKED: 'Revoked',

  // Assessment recommendations & preferences
  REUSE: 'Reuse',
  REPAIR: 'Repair',
  REFURBISH: 'Refurbish',
  RECYCLE: 'Recycle',
  SPECIALIST_REVIEW_REQUIRED: 'Specialist review required',
  RESALE: 'Resale',
  DONATION: 'Donation',

  // Verification tiers & visibility
  RECORDED: 'Recorded',
  ATTESTED: 'Attested',
  INDEPENDENTLY_VERIFIED: 'Independently verified',
  PUBLIC: 'Public',
  PRIVATE: 'Private',

  // Impact & review status
  PENDING_REVIEW: 'Pending review',
  APPROVED: 'Approved',
  CORRECTION_REQUESTED: 'Correction requested',
  REUSED: 'Reused',
  REPAIRED: 'Repaired',
  REFURBISHED: 'Refurbished',
  RECYCLED: 'Recycled',

  // Marketplace & transactions
  RESOURCE: 'Resource',
  PRODUCT: 'Refurbished product',
  RECOVERY_SERVICE: 'Recovery service',
  PUBLISHED: 'Published',
  OPEN: 'Open',
  IN_REVIEW: 'In review',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  DISMISSED: 'Dismissed',
  COMPLETED: 'Completed',
  ENQUIRY: 'Enquiry',
  NEGOTIATION: 'Negotiation',
  AGREED: 'Agreed',

  // Custody events
  VERIFICATION_UPDATED: 'Verification updated',
  CUSTODY_TRANSFERRED: 'Custody transferred',

  // Organisation types & interviews
  INDIVIDUAL: 'Individual',
  HOUSEHOLD: 'Household',
  SME: 'SME',
  CORPORATION: 'Corporation',
  UNIVERSITY: 'University',
  GOVERNMENT: 'Government',
  NGO: 'NGO',
  SCHEDULED: 'Scheduled',
};

const UPPER_SNAKE_PATTERN = /^[A-Z0-9]+(?:_[A-Z0-9]+)*$/;

export function formatEnumLabel(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const trimmed = value.trim();
  if (!trimmed) return 'Unknown';

  const mapped = ENUM_DISPLAY_LABELS[trimmed];
  if (mapped) return mapped;

  if (UPPER_SNAKE_PATTERN.test(trimmed)) {
    const words = trimmed.toLowerCase().split('_');
    return words
      .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
      .join(' ');
  }

  return trimmed;
}
