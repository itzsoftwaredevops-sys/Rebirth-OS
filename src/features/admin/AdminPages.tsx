import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminShellLayout } from '@/components/layout/AdminShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { formatMinorCurrency } from '@/domain/currency';
import {
  PARTNER_VERIFICATION_TRANSITIONS,
  normalizePartnerVerificationStatus,
} from '@/domain/lifecycle';
import type {
  DisputeRecord,
  DisputeStatus,
  ImpactRecord,
  ImpactReviewDecision,
  PartnerVerificationStatus,
  RecoveryPartnerProfile,
  SupportTicket,
  SupportTicketStatus,
} from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import { VerificationBadge } from '@/features/passports/PassportComponents';
import {
  adminAuditLegacySupportNotes,
  adminListDisputes,
  adminListImpactRecords,
  adminListListings,
  adminListOrganisations,
  adminListPartners,
  adminListPassports,
  adminListSupportTickets,
  adminListTransactions,
  adminListUsers,
  adminMigrateLegacySupportNotes,
  adminModerateListing,
  adminResolveDispute,
  adminReviewImpactRecord,
  adminSetOrganisationVerification,
  adminSetUserStatus,
  adminTransitionPartnerStatus,
  adminUpdateSupportTicket,
  adminVerifyPassportIndependently,
} from '@/services/adminService';
import { listAuditLogs } from '@/services/auditService';

export function AdminOverviewPage() {
  const usersQuery = useQuery({ queryKey: ['admin-users'], queryFn: () => adminListUsers(50) });
  const orgsQuery = useQuery({ queryKey: ['admin-orgs'], queryFn: () => adminListOrganisations(50) });
  const partnersQuery = useQuery({ queryKey: ['admin-partners'], queryFn: () => adminListPartners(50) });
  const passportsQuery = useQuery({ queryKey: ['admin-passports'], queryFn: () => adminListPassports(50) });

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Platform Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            All administrative reads and mutations are enforced in Cloud Firestore Security Rules.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium uppercase text-slate-500">Users</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{usersQuery.data?.length ?? 0}</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-slate-500">Organisations</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{orgsQuery.data?.length ?? 0}</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-slate-500">Recovery Partners</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{partnersQuery.data?.length ?? 0}</p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-slate-500">Digital Passports</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{passportsQuery.data?.length ?? 0}</p>
          </Card>
        </div>
      </div>
    </AdminShellLayout>
  );
}

export function AdminUsersPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-users'], queryFn: () => adminListUsers(50) });

  const handleToggleSuspend = async (uid: string, currentStatus: string) => {
    if (!firebaseUser) return;
    const next = currentStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    await adminSetUserStatus(uid, next, firebaseUser.uid);
    await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    setFeedback(`User ${uid} updated to ${next}.`);
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">User Administration</h1>
        {feedback && <AlertBanner tone="success" message={feedback} />}
        {query.isLoading ? (
          <LoadingState message="Loading users..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load users. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No users found" description="Registered users will appear here." />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((u) => (
              <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{u.displayName} ({u.email})</p>
                  <p className="text-xs text-slate-500">Role: {u.platformRole} · Country: {u.countryCode}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={u.status === 'ACTIVE' ? 'emerald' : 'rose'}>{u.status}</Badge>
                  <Button
                    variant={u.status === 'SUSPENDED' ? 'outline' : 'danger'}
                    size="sm"
                    onClick={() => void handleToggleSuspend(u.uid, u.status)}
                  >
                    {u.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminOrganisationsPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-orgs'], queryFn: () => adminListOrganisations(50) });

  const handleVerify = async (orgId: string, status: 'VERIFIED' | 'REJECTED') => {
    if (!firebaseUser) return;
    await adminSetOrganisationVerification(orgId, status, firebaseUser.uid);
    await queryClient.invalidateQueries({ queryKey: ['admin-orgs'] });
    setFeedback(`Organisation ${orgId} marked ${status}.`);
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Organisation Verification</h1>
        {feedback && <AlertBanner tone="success" message={feedback} />}
        {query.isLoading ? (
          <LoadingState message="Loading organisations..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load organisations. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No organisations registered" description="Organisations awaiting verification appear here." />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((org) => (
              <div key={org.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{org.name} ({org.legalName})</p>
                  <p className="text-xs text-slate-500">
                    {org.organisationType} · {org.countryCode} · {org.currencyCode}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={org.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}>
                    {org.verificationStatus}
                  </Badge>
                  <Button size="sm" onClick={() => void handleVerify(org.id, 'VERIFIED')}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => void handleVerify(org.id, 'REJECTED')}>Reject</Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

function getPartnerBadgeTone(status: PartnerVerificationStatus): 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral' {
  if (status === 'VERIFIED') return 'emerald';
  if (status === 'REJECTED' || status === 'SUSPENDED' || status === 'EXPIRED') return 'rose';
  if (status === 'UNDER_REVIEW' || status === 'SUBMITTED') return 'sky';
  return 'neutral';
}

export function AdminPartnersPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [reasonsById, setReasonsById] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey: ['admin-partners'], queryFn: () => adminListPartners(50) });

  const handleTransition = async (
    partner: RecoveryPartnerProfile,
    nextStatus: PartnerVerificationStatus,
  ) => {
    if (!firebaseUser) return;
    setFeedback(null);
    try {
      await adminTransitionPartnerStatus({
        partner,
        nextStatus,
        actorUid: firebaseUser.uid,
        reason: reasonsById[partner.id] ?? '',
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-partners'] });
      setFeedback({
        tone: 'success',
        message: `Partner ${partner.organisationName} transitioned to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Partner verification update failed.',
      });
    }
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Recovery Partner Verification</h1>
          <p className="mt-1 text-sm text-slate-600">
            Seven-state lifecycle (DRAFT → SUBMITTED → UNDER_REVIEW → VERIFIED / REJECTED /
            SUSPENDED / EXPIRED). Rejections and suspensions require an audit rationale.
          </p>
        </div>
        {feedback && <AlertBanner tone={feedback.tone} message={feedback.message} />}
        {query.isLoading ? (
          <LoadingState message="Loading partner applications..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load partner records. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState
            title="No partner applications"
            description="Partner permit verification requests appear here."
          />
        ) : (
          <div className="space-y-4">
            {query.data.map((p) => {
              const current = normalizePartnerVerificationStatus(p.verificationStatus);
              const allowedNext = PARTNER_VERIFICATION_TRANSITIONS[current];
              const isSelfSubmitted = p.submittedByUid === firebaseUser?.uid;

              return (
                <Card key={p.id} className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{p.organisationName}</p>
                      <p className="text-xs text-slate-500">
                        {p.partnerType} · Regions: {p.serviceRegions.join(', ')} · Hazardous:{' '}
                        {p.handlesHazardous ? 'Yes' : 'No'} · Permit: {p.permitReference ?? 'None'}
                      </p>
                      {p.verificationExpiresAt && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Expires: {p.verificationExpiresAt}
                        </p>
                      )}
                      {p.statusReason && (
                        <p className="mt-1 text-xs text-slate-700">
                          Latest Rationale: {p.statusReason}
                        </p>
                      )}
                    </div>
                    <Badge tone={getPartnerBadgeTone(current)}>{current}</Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor={`partner-reason-${p.id}`}>
                        Review Rationale / Suspension Note
                      </FieldLabel>
                      <Input
                        id={`partner-reason-${p.id}`}
                        placeholder="Required for REJECTED / SUSPENDED (min 5 chars)"
                        value={reasonsById[p.id] ?? ''}
                        onChange={(e) =>
                          setReasonsById((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                      {allowedNext.map((next) => {
                        const blockedSelfApprove = next === 'VERIFIED' && isSelfSubmitted;
                        return (
                          <Button
                            key={next}
                            size="sm"
                            disabled={blockedSelfApprove}
                            variant={
                              next === 'SUSPENDED'
                                ? 'danger'
                                : next === 'VERIFIED'
                                  ? 'primary'
                                  : 'outline'
                            }
                            onClick={() => void handleTransition(p, next)}
                          >
                            {next === 'VERIFIED' ? 'Verify (1 yr)' : `Mark ${next}`}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {p.verificationHistory && p.verificationHistory.length > 0 && (
                    <div className="border-t border-slate-100 pt-2">
                      <p className="text-xs font-medium text-slate-500">Decision History</p>
                      <ul className="mt-1 space-y-1 text-xs text-slate-600">
                        {p.verificationHistory.map((h, idx) => (
                          <li key={`${h.decidedAt}-${idx}`}>
                            <span className="font-mono">{h.decidedAt}</span> · {h.fromStatus} →{' '}
                            <strong>{h.toStatus}</strong> · {h.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminPassportsPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const query = useQuery({ queryKey: ['admin-passports'], queryFn: () => adminListPassports(50) });

  const handleIndependentVerify = async (passportId: string, orgId: string | null) => {
    if (!firebaseUser) return;
    setFeedback(null);
    try {
      await adminVerifyPassportIndependently(passportId, orgId, firebaseUser.uid);
      await queryClient.invalidateQueries({ queryKey: ['admin-passports'] });
      setFeedback({
        tone: 'success',
        message: `Passport ${passportId} upgraded to INDEPENDENTLY_VERIFIED.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Independent passport verification failed. Changes were rolled back.',
      });
    }
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Passport Independent Verification</h1>
        {feedback && <AlertBanner tone={feedback.tone} message={feedback.message} />}
        {query.isLoading ? (
          <LoadingState message="Loading passports..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load passports. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No passports issued" description="Digital Rebirth Passports appear here for evidence review." />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-mono text-xs font-semibold text-emerald-800">{p.passportNumber}</p>
                  <p className="font-medium text-slate-900">{p.resourceTitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  <VerificationBadge level={p.verificationLevel} />
                  {p.verificationLevel !== 'INDEPENDENTLY_VERIFIED' && (
                    <Button size="sm" onClick={() => void handleIndependentVerify(p.id, p.organisationId)}>
                      Mark Independently Verified
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminMarketplaceModerationPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-listings'], queryFn: () => adminListListings(50) });

  const handleModerate = async (id: string, orgId: string | null, status: 'PUBLISHED' | 'CANCELLED') => {
    if (!firebaseUser) return;
    await adminModerateListing(id, orgId, status, firebaseUser.uid);
    await queryClient.invalidateQueries({ queryKey: ['admin-listings'] });
    setFeedback(`Listing ${id} set to ${status}.`);
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Marketplace Moderation</h1>
        {feedback && <AlertBanner tone="success" message={feedback} />}
        {query.isLoading ? (
          <LoadingState message="Loading listings..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load marketplace listings. Check deployed Firestore Security Rules permissions."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No marketplace listings" description="Listings appear here for moderation." />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{l.title}</p>
                  <p className="text-xs text-slate-500">{l.listingType} · {l.region}, {l.countryCode}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={l.status === 'PUBLISHED' ? 'emerald' : 'neutral'}>{l.status}</Badge>
                  <Button size="sm" variant="danger" onClick={() => void handleModerate(l.id, l.organisationId, 'CANCELLED')}>
                    Suspend Listing
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminAuditPage() {
  const query = useQuery({ queryKey: ['admin-audit'], queryFn: () => listAuditLogs({ pageSize: 50 }) });

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Global Audit History</h1>
        {query.isLoading ? (
          <LoadingState message="Loading global audit logs..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load global audit logs. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No audit logs recorded" description="System-wide append-only audit records appear here." />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp (UTC)</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {query.data.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{a.createdAt}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{a.action}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{a.actorUid}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{a.targetCollection}/{a.targetId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminTransactionsPage() {
  const query = useQuery({
    queryKey: ['admin-transactions'],
    queryFn: () => adminListTransactions(50),
  });

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Transaction Oversight</h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect marketplace enquiries, negotiations, agreed values, and disputed transactions.
          </p>
        </div>
        {query.isLoading ? (
          <LoadingState message="Loading marketplace transactions..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load marketplace transactions. Check deployed Firestore Security Rules permissions."
          />
        ) : !query.data?.length ? (
          <EmptyState
            title="No marketplace transactions"
            description="Buyer enquiries and recovery transactions appear here for oversight."
          />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      Listing: {tx.listingId}
                    </span>
                    <Badge
                      tone={
                        tx.transactionStatus === 'COMPLETED'
                          ? 'emerald'
                          : tx.transactionStatus === 'DISPUTED'
                            ? 'rose'
                            : 'amber'
                      }
                    >
                      {tx.transactionStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Offer: {formatMinorCurrency(tx.agreedAmountMinor, tx.currencyCode)} · Buyer:{' '}
                    <span className="font-mono">{tx.buyerUid}</span> · Seller:{' '}
                    <span className="font-mono">{tx.sellerUid}</span>
                  </p>
                  {tx.notes && <p className="text-xs text-slate-600">{tx.notes}</p>}
                  {tx.transactionStatus === 'DISPUTED' && (
                    <Link
                      to="/admin/support"
                      className="inline-block text-xs font-medium text-emerald-800 hover:underline"
                    >
                      Open Dispute Resolution Queue →
                    </Link>
                  )}
                </div>
                <div className="text-right font-mono text-xs text-slate-500">{tx.createdAt}</div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminImpactReviewPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [verifiedWeights, setVerifiedWeights] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ['admin-impact-records'],
    queryFn: () => adminListImpactRecords(50),
  });

  const handleDecision = async (record: ImpactRecord, decision: ImpactReviewDecision) => {
    if (!firebaseUser) return;
    setFeedback(null);
    const rawWeight = verifiedWeights[record.id]?.trim();
    const parsedWeight = rawWeight ? Number(rawWeight) : null;
    try {
      await adminReviewImpactRecord({
        record,
        decision,
        reviewerUid: firebaseUser.uid,
        rationale: rationales[record.id] ?? '',
        verifiedWeightGrams: parsedWeight,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-impact-records'] });
      setFeedback({
        tone: 'success',
        message: `Impact record ${record.id} marked ${decision}.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Impact record review failed.',
      });
    }
  };

  const items = (query.data ?? []).filter((r) => {
    const status = r.reviewStatus ?? 'PENDING_REVIEW';
    return statusFilter === 'ALL' || status === statusFilter;
  });

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Impact Record Verification</h1>
            <p className="mt-1 text-sm text-slate-600">
              Review evidence-backed recovery outcomes. Distinguishes estimated, measured, and
              independently verified weights; self-approval is prohibited.
            </p>
          </div>
          <div className="w-52">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All review states</option>
              <option value="PENDING_REVIEW">Pending Review</option>
              <option value="CORRECTION_REQUESTED">Correction Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </Select>
          </div>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.message} />}

        {query.isLoading ? (
          <LoadingState message="Loading impact records..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load impact records. Check deployed Firestore Security Rules permissions."
          />
        ) : !items.length ? (
          <EmptyState
            title="No matching impact records"
            description="Submitted recovery outcome records appear here for verification review."
          />
        ) : (
          <div className="space-y-4">
            {items.map((r) => {
              const reviewStatus = r.reviewStatus ?? 'PENDING_REVIEW';
              const isOwnSubmission = r.actorUid === firebaseUser?.uid;
              return (
                <Card key={r.id} className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{r.outcomeType}</span>
                        <VerificationBadge level={r.verificationLevel} />
                        <Badge
                          tone={
                            reviewStatus === 'APPROVED'
                              ? 'emerald'
                              : reviewStatus === 'REJECTED'
                                ? 'rose'
                                : 'amber'
                          }
                        >
                          {reviewStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Resource: <span className="font-mono">{r.resourceId}</span> · Passport:{' '}
                        <span className="font-mono">{r.passportId}</span> · Actor:{' '}
                        <span className="font-mono">{r.actorUid}</span>
                      </p>
                      <p className="text-xs text-slate-600">
                        Estimated: {r.estimatedWeightGrams ?? 'N/A'} g · Measured:{' '}
                        {r.measuredWeightGrams ?? 'N/A'} g · Verified:{' '}
                        {r.verifiedWeightGrams ?? 'N/A'} g · Value:{' '}
                        {formatMinorCurrency(r.economicValueMinor, r.currencyCode)}
                      </p>
                      <p className="text-xs text-slate-600">
                        Evidence Reference: {r.evidenceReference ?? 'None supplied'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500">{r.createdAt}</span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <FieldLabel htmlFor={`imp-vwt-${r.id}`}>Verified Weight (g)</FieldLabel>
                      <Input
                        id={`imp-vwt-${r.id}`}
                        type="number"
                        min="1"
                        placeholder={String(r.measuredWeightGrams ?? '')}
                        value={verifiedWeights[r.id] ?? ''}
                        onChange={(e) =>
                          setVerifiedWeights((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <FieldLabel htmlFor={`imp-rat-${r.id}`}>
                        Decision Rationale (Mandatory)
                      </FieldLabel>
                      <Input
                        id={`imp-rat-${r.id}`}
                        placeholder="Cite weighbridge slip, receipt, or discrepancy details..."
                        value={rationales[r.id] ?? ''}
                        onChange={(e) =>
                          setRationales((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      disabled={isOwnSubmission}
                      onClick={() => void handleDecision(r, 'APPROVED')}
                    >
                      Approve & Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDecision(r, 'CORRECTION_REQUESTED')}
                    >
                      Request Correction
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void handleDecision(r, 'REJECTED')}
                    >
                      Reject
                    </Button>
                    {isOwnSubmission && (
                      <span className="text-xs text-amber-800">
                        Self-approval disabled (another admin must approve).
                      </span>
                    )}
                  </div>

                  {r.reviewHistory && r.reviewHistory.length > 0 && (
                    <div className="border-t border-slate-100 pt-2">
                      <p className="text-xs font-medium text-slate-500">Audit Decision History</p>
                      <ul className="mt-1 space-y-1 text-xs text-slate-600">
                        {r.reviewHistory.map((h, idx) => (
                          <li key={`${h.reviewedAt}-${idx}`}>
                            <span className="font-mono">{h.reviewedAt}</span> ·{' '}
                            <strong>{h.decision}</strong> by{' '}
                            <span className="font-mono">{h.reviewerUid}</span> · {h.rationale}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminShellLayout>
  );
}

export function AdminSupportDisputesPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [ticketFilter, setTicketFilter] = useState('ALL');
  const [disputeFilter, setDisputeFilter] = useState('ALL');
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const [ticketEdits, setTicketEdits] = useState<
    Record<string, { status: SupportTicketStatus; assignedToUid: string; internalNotes: string; resolutionSummary: string }>
  >({});
  const [disputeEdits, setDisputeEdits] = useState<
    Record<string, { assignedToUid: string; resolutionReason: string }>
  >({});

  const legacyAuditQuery = useQuery({
    queryKey: ['admin-legacy-support-audit'],
    queryFn: () => adminAuditLegacySupportNotes(250),
  });
  const ticketsQuery = useQuery({
    queryKey: ['admin-support-tickets'],
    queryFn: () => adminListSupportTickets(50),
  });
  const disputesQuery = useQuery({
    queryKey: ['admin-disputes'],
    queryFn: () => adminListDisputes(50),
  });

  const handleMigrateLegacyNotes = async () => {
    if (!firebaseUser) return;
    setMigratingLegacy(true);
    setFeedback(null);
    try {
      const res = await adminMigrateLegacySupportNotes(firebaseUser.uid);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-legacy-support-audit'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] }),
      ]);
      setFeedback({
        tone: 'success',
        message:
          res.migratedCount === 0
            ? 'No legacy parent internalNotes fields found.'
            : `Atomically migrated ${res.migratedCount} legacy ticket(s) into admin-only privateNotes.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Legacy support notes migration failed.',
      });
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleSaveTicket = async (t: SupportTicket) => {
    if (!firebaseUser) return;
    setFeedback(null);
    const edit = ticketEdits[t.id] ?? {
      status: t.status,
      assignedToUid: t.assignedToUid ?? firebaseUser.uid,
      internalNotes: t.internalNotes ?? '',
      resolutionSummary: t.resolutionSummary ?? '',
    };
    try {
      await adminUpdateSupportTicket({
        ticket: t,
        status: edit.status,
        assignedToUid: edit.assignedToUid,
        internalNotes: edit.internalNotes,
        resolutionSummary: edit.resolutionSummary,
        actorUid: firebaseUser.uid,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-legacy-support-audit'] }),
      ]);
      setFeedback({ tone: 'success', message: `Support ticket ${t.id} updated.` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update support ticket.',
      });
    }
  };

  const handleDisputeDecision = async (d: DisputeRecord, nextStatus: DisputeStatus) => {
    if (!firebaseUser) return;
    setFeedback(null);
    const edit = disputeEdits[d.id] ?? {
      assignedToUid: d.assignedToUid ?? firebaseUser.uid,
      resolutionReason: d.resolutionReason ?? '',
    };
    try {
      await adminResolveDispute({
        dispute: d,
        nextStatus,
        assignedToUid: edit.assignedToUid,
        resolutionReason: edit.resolutionReason,
        actorUid: firebaseUser.uid,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-disputes'] });
      setFeedback({ tone: 'success', message: `Dispute ${d.id} updated to ${nextStatus}.` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Could not update dispute.',
      });
    }
  };

  const filteredTickets = (ticketsQuery.data ?? []).filter(
    (t) => ticketFilter === 'ALL' || t.status === ticketFilter,
  );
  const filteredDisputes = (disputesQuery.data ?? []).filter(
    (d) => disputeFilter === 'ALL' || d.status === disputeFilter,
  );

  return (
    <AdminShellLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Support Tickets & Disputes</h1>
          <p className="mt-1 text-sm text-slate-600">
            Internal admin review notes stay private from public and user views; resolution summaries
            and statuses are audited.
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.message} />}

        <Card className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                F-01 Legacy Support Notes Security Audit
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Verifies whether any support ticket parent document still contains a legacy
                top-level internalNotes field readable by ticket submitters.
              </p>
            </div>
            {legacyAuditQuery.data && (
              <Badge tone={legacyAuditQuery.data.legacyTicketIds.length === 0 ? 'emerald' : 'rose'}>
                {legacyAuditQuery.data.legacyTicketIds.length === 0
                  ? `0 Legacy Parent Fields (${legacyAuditQuery.data.scannedCount} scanned)`
                  : `${legacyAuditQuery.data.legacyTicketIds.length} Legacy Ticket(s) Exposed`}
              </Badge>
            )}
          </div>
          {legacyAuditQuery.isLoading ? (
            <LoadingState message="Scanning supportTickets for legacy parent internalNotes..." />
          ) : legacyAuditQuery.isError ? (
            <AlertBanner
              tone="error"
              message="Could not scan supportTickets for legacy internalNotes. Check Firestore permissions."
            />
          ) : legacyAuditQuery.data ? (
            <div className="space-y-2 text-xs text-slate-600">
              <p>
                Last checked (UTC): <span className="font-mono">{legacyAuditQuery.data.checkedAt}</span>
                {legacyAuditQuery.data.truncated ? ' · Scan limit reached (250).' : ''}
              </p>
              {legacyAuditQuery.data.legacyTicketIds.length > 0 && (
                <p className="text-rose-700">
                  Affected Ticket IDs:{' '}
                  <span className="font-mono">{legacyAuditQuery.data.legacyTicketIds.join(', ')}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void legacyAuditQuery.refetch()}
                >
                  Re-run Read-Only Audit
                </Button>
                {legacyAuditQuery.data.legacyTicketIds.length > 0 && (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={migratingLegacy}
                    onClick={() => void handleMigrateLegacyNotes()}
                  >
                    Migrate Legacy Notes Atomically
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </Card>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Support Tickets</h2>
            <div className="w-48">
              <Select value={ticketFilter} onChange={(e) => setTicketFilter(e.target.value)}>
                <option value="ALL">All ticket statuses</option>
                <option value="OPEN">OPEN</option>
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </Select>
            </div>
          </div>

          {ticketsQuery.isLoading ? (
            <LoadingState message="Loading support tickets..." />
          ) : ticketsQuery.isError ? (
            <AlertBanner
              tone="error"
              message="Failed to load support tickets. Verify Firestore permissions."
            />
          ) : !filteredTickets.length ? (
            <EmptyState
              title="No matching support tickets"
              description="User support submissions from /contact appear here."
            />
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((t) => {
                const edit = ticketEdits[t.id] ?? {
                  status: t.status,
                  assignedToUid: t.assignedToUid ?? '',
                  internalNotes: t.internalNotes ?? '',
                  resolutionSummary: t.resolutionSummary ?? '',
                };
                return (
                  <Card key={t.id} className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {t.topic} · {t.name} ({t.email})
                        </p>
                        <p className="text-xs text-slate-500">
                          Organisation: {t.organisation ?? 'Individual'} · {t.createdAt}
                        </p>
                        <p className="mt-2 text-xs text-slate-700">{t.message}</p>
                      </div>
                      <Badge
                        tone={
                          t.status === 'RESOLVED' || t.status === 'CLOSED'
                            ? 'emerald'
                            : t.status === 'IN_REVIEW'
                              ? 'sky'
                              : 'amber'
                        }
                      >
                        {t.status}
                      </Badge>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor={`tkt-st-${t.id}`}>Status</FieldLabel>
                        <Select
                          id={`tkt-st-${t.id}`}
                          value={edit.status}
                          onChange={(e) =>
                            setTicketEdits((prev) => ({
                              ...prev,
                              [t.id]: { ...edit, status: e.target.value as SupportTicketStatus },
                            }))
                          }
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="IN_REVIEW">IN_REVIEW</option>
                          <option value="RESOLVED">RESOLVED</option>
                          <option value="CLOSED">CLOSED</option>
                        </Select>
                      </div>
                      <div>
                        <FieldLabel htmlFor={`tkt-as-${t.id}`}>Assigned Reviewer UID</FieldLabel>
                        <Input
                          id={`tkt-as-${t.id}`}
                          placeholder={firebaseUser?.uid ?? 'Admin UID'}
                          value={edit.assignedToUid}
                          onChange={(e) =>
                            setTicketEdits((prev) => ({
                              ...prev,
                              [t.id]: { ...edit, assignedToUid: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`tkt-int-${t.id}`}>Internal Notes (Admin Only)</FieldLabel>
                        <Textarea
                          id={`tkt-int-${t.id}`}
                          rows={2}
                          value={edit.internalNotes}
                          onChange={(e) =>
                            setTicketEdits((prev) => ({
                              ...prev,
                              [t.id]: { ...edit, internalNotes: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`tkt-res-${t.id}`}>
                          User-Facing Resolution Summary
                        </FieldLabel>
                        <Textarea
                          id={`tkt-res-${t.id}`}
                          rows={2}
                          value={edit.resolutionSummary}
                          onChange={(e) =>
                            setTicketEdits((prev) => ({
                              ...prev,
                              [t.id]: { ...edit, resolutionSummary: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <Button size="sm" onClick={() => void handleSaveTicket(t)}>
                      Save Ticket Update
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Transaction & Custody Disputes</h2>
            <div className="w-48">
              <Select value={disputeFilter} onChange={(e) => setDisputeFilter(e.target.value)}>
                <option value="ALL">All dispute states</option>
                <option value="OPEN">OPEN</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="DISMISSED">DISMISSED</option>
              </Select>
            </div>
          </div>

          {disputesQuery.isLoading ? (
            <LoadingState message="Loading disputes..." />
          ) : disputesQuery.isError ? (
            <AlertBanner
              tone="error"
              message="Failed to load disputes. Verify Firestore permissions."
            />
          ) : !filteredDisputes.length ? (
            <EmptyState
              title="No matching disputes"
              description="Disputed marketplace transactions appear here for coordinator review."
            />
          ) : (
            <div className="space-y-3">
              {filteredDisputes.map((d) => {
                const edit = disputeEdits[d.id] ?? {
                  assignedToUid: d.assignedToUid ?? '',
                  resolutionReason: d.resolutionReason ?? '',
                };
                return (
                  <Card key={d.id} className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Transaction #{d.transactionId}
                        </p>
                        <p className="text-xs text-slate-500">
                          Reporter: <span className="font-mono">{d.reporterUid}</span> · {d.createdAt}
                        </p>
                        <p className="mt-1 text-xs text-slate-700">{d.reason}</p>
                      </div>
                      <Badge
                        tone={
                          d.status === 'RESOLVED'
                            ? 'emerald'
                            : d.status === 'DISMISSED'
                              ? 'neutral'
                              : d.status === 'UNDER_REVIEW'
                                ? 'sky'
                                : 'rose'
                        }
                      >
                        {d.status}
                      </Badge>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor={`dsp-as-${d.id}`}>Assigned Reviewer UID</FieldLabel>
                        <Input
                          id={`dsp-as-${d.id}`}
                          placeholder={firebaseUser?.uid ?? 'Admin UID'}
                          value={edit.assignedToUid}
                          onChange={(e) =>
                            setDisputeEdits((prev) => ({
                              ...prev,
                              [d.id]: { ...edit, assignedToUid: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`dsp-rs-${d.id}`}>
                          Resolution Rationale (Mandatory to Resolve/Dismiss)
                        </FieldLabel>
                        <Input
                          id={`dsp-rs-${d.id}`}
                          value={edit.resolutionReason}
                          onChange={(e) =>
                            setDisputeEdits((prev) => ({
                              ...prev,
                              [d.id]: { ...edit, resolutionReason: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleDisputeDecision(d, 'UNDER_REVIEW')}
                      >
                        Mark Under Review
                      </Button>
                      <Button size="sm" onClick={() => void handleDisputeDecision(d, 'RESOLVED')}>
                        Resolve Dispute
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDisputeDecision(d, 'DISMISSED')}
                      >
                        Dismiss Dispute
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShellLayout>
  );
}

export function AdminModulePage({ title, description }: { title: string; description: string }) {
  return (
    <AdminShellLayout>
      <Card>
        <Badge tone="amber">Database-Enforced Admin Access</Badge>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{description}</p>
      </Card>
    </AdminShellLayout>
  );
}
