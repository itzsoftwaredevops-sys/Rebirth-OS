import { describe, expect, it } from 'vitest';
import {
  canTransitionLifecycleStatus,
  canTransitionPartnerStatus,
  canTransitionTransactionStatus,
  isTerminalLifecycleStatus,
  normalizePartnerVerificationStatus,
} from '@/domain/lifecycle';

describe('Resource lifecycle state machine', () => {
  it('allows the standard progression REGISTERED -> ASSESSED -> LISTED -> MATCHED -> COLLECTED -> IN_PROCESSING -> RECOVERED', () => {
    expect(canTransitionLifecycleStatus('REGISTERED', 'ASSESSED')).toBe(true);
    expect(canTransitionLifecycleStatus('ASSESSED', 'LISTED')).toBe(true);
    expect(canTransitionLifecycleStatus('LISTED', 'MATCHED')).toBe(true);
    expect(canTransitionLifecycleStatus('MATCHED', 'COLLECTED')).toBe(true);
    expect(canTransitionLifecycleStatus('COLLECTED', 'IN_PROCESSING')).toBe(true);
    expect(canTransitionLifecycleStatus('IN_PROCESSING', 'RECOVERED')).toBe(true);
  });

  it('rejects skipping required stages or transitioning out of terminal states', () => {
    expect(canTransitionLifecycleStatus('REGISTERED', 'RECOVERED')).toBe(false);
    expect(canTransitionLifecycleStatus('ASSESSED', 'COLLECTED')).toBe(false);
    expect(canTransitionLifecycleStatus('RECOVERED', 'LISTED')).toBe(false);
    expect(canTransitionLifecycleStatus('UNRECOVERABLE', 'RECOVERED')).toBe(false);
    expect(canTransitionLifecycleStatus('CANCELLED', 'REGISTERED')).toBe(false);
  });

  it('correctly identifies terminal lifecycle states', () => {
    expect(isTerminalLifecycleStatus('RECOVERED')).toBe(true);
    expect(isTerminalLifecycleStatus('UNRECOVERABLE')).toBe(true);
    expect(isTerminalLifecycleStatus('CANCELLED')).toBe(true);
    expect(isTerminalLifecycleStatus('DISPUTED')).toBe(false);
    expect(isTerminalLifecycleStatus('IN_PROCESSING')).toBe(false);
  });
});

describe('Marketplace transaction state machine', () => {
  it('allows valid transaction lifecycle transitions', () => {
    expect(canTransitionTransactionStatus('DRAFT', 'PUBLISHED')).toBe(true);
    expect(canTransitionTransactionStatus('PUBLISHED', 'RESERVED')).toBe(true);
    expect(canTransitionTransactionStatus('RESERVED', 'IN_NEGOTIATION')).toBe(true);
    expect(canTransitionTransactionStatus('IN_NEGOTIATION', 'AGREED')).toBe(true);
    expect(canTransitionTransactionStatus('AGREED', 'COMPLETED')).toBe(true);
  });

  it('prevents completing a transaction directly from DRAFT or PUBLISHED', () => {
    expect(canTransitionTransactionStatus('DRAFT', 'COMPLETED')).toBe(false);
    expect(canTransitionTransactionStatus('PUBLISHED', 'COMPLETED')).toBe(false);
    expect(canTransitionTransactionStatus('COMPLETED', 'DISPUTED')).toBe(false);
  });
});

describe('Seven-state recovery partner verification lifecycle', () => {
  it('supports DRAFT -> SUBMITTED -> UNDER_REVIEW -> VERIFIED / REJECTED -> SUSPENDED / EXPIRED', () => {
    expect(canTransitionPartnerStatus('DRAFT', 'SUBMITTED')).toBe(true);
    expect(canTransitionPartnerStatus('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionPartnerStatus('UNDER_REVIEW', 'VERIFIED')).toBe(true);
    expect(canTransitionPartnerStatus('VERIFIED', 'SUSPENDED')).toBe(true);
    expect(canTransitionPartnerStatus('VERIFIED', 'EXPIRED')).toBe(true);
    expect(canTransitionPartnerStatus('SUSPENDED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionPartnerStatus('EXPIRED', 'SUBMITTED')).toBe(true);
  });

  it('prevents skipping review stages or direct DRAFT -> VERIFIED self-promotion', () => {
    expect(canTransitionPartnerStatus('DRAFT', 'VERIFIED')).toBe(false);
    expect(canTransitionPartnerStatus('SUBMITTED', 'VERIFIED')).toBe(false);
    expect(canTransitionPartnerStatus('REJECTED', 'VERIFIED')).toBe(false);
    expect(normalizePartnerVerificationStatus('PENDING')).toBe('SUBMITTED');
  });
});
