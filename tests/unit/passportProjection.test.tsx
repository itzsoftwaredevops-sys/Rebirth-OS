import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CustodyEvent, DigitalRebirthPassport } from '@/domain/types';
import { VerificationBadge } from '@/features/passports/PassportComponents';
import { sanitizePublicPassport } from '@/services/passportService';

describe('Public passport PII redaction & VerificationBadge', () => {
  it('strips ownerUid, actorUid, organisationId, and internal notes from public passport projection', () => {
    const passport: DigitalRebirthPassport = {
      id: 'p-1',
      resourceId: 'r-1',
      ownerUid: 'secret-owner-uid',
      organisationId: 'secret-org-id',
      passportNumber: 'REB-NG-2026-000104',
      resourceTitle: 'HP EliteBook 840',
      categoryId: 'computers-laptops',
      manufacturer: 'HP',
      model: 'EliteBook 840',
      condition: 'MINOR_FAULT',
      currentStatus: 'COLLECTED',
      currentCustodianId: 'secret-custodian-uid',
      recoveryPartnerId: 'partner-1',
      verificationLevel: 'ATTESTED',
      finalOutcome: null,
      publicVisibility: 'PUBLIC',
      latestEventHash: 'abc123',
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: '2026-12-11T01:00:00Z',
    };

    const events: CustodyEvent[] = [
      {
        id: 'e-1',
        passportId: 'p-1',
        eventType: 'COLLECTED',
        previousCustodianId: 'secret-owner-uid',
        newCustodianId: 'secret-custodian-uid',
        actorUid: 'secret-actor-uid',
        organisationId: 'secret-org-id',
        timestamp: '2026-12-11T01:00:00Z',
        location: 'Ikeja, Lagos, NG',
        evidenceReference: 'private-slip-123',
        notes: 'Private contact: 080-555-0199',
        verificationLevel: 'ATTESTED',
        previousEventHash: 'GENESIS',
        eventHash: 'abc123',
        schemaVersion: '1.0',
      },
    ];

    const publicView = sanitizePublicPassport(passport, events);
    const serialized = JSON.stringify(publicView);

    expect(serialized).toContain('REB-NG-2026-000104');
    expect(serialized).not.toContain('secret-owner-uid');
    expect(serialized).not.toContain('secret-actor-uid');
    expect(serialized).not.toContain('secret-org-id');
    expect(serialized).not.toContain('080-555-0199');
  });

  it('never displays RECORDED status as verified', () => {
    const { rerender } = render(<VerificationBadge level="RECORDED" />);
    expect(screen.getByText(/Self-Recorded \(Unverified\)/i)).toBeInTheDocument();

    rerender(<VerificationBadge level="ATTESTED" />);
    expect(screen.getByText(/Partner Attested/i)).toBeInTheDocument();

    rerender(<VerificationBadge level="INDEPENDENTLY_VERIFIED" />);
    expect(screen.getByText(/Independently Verified/i)).toBeInTheDocument();
  });
});
