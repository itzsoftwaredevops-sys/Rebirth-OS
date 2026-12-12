import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminShellLayout } from '@/components/layout/AdminShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
} from '@/components/ui/primitives';
import { formatMinorCurrency } from '@/domain/currency';
import { useAuth } from '@/features/auth/AuthContext';
import { VerificationBadge } from '@/features/passports/PassportComponents';
import {
  adminListListings,
  adminListOrganisations,
  adminListPartners,
  adminListPassports,
  adminListTransactions,
  adminListUsers,
  adminModerateListing,
  adminSetOrganisationVerification,
  adminSetPartnerVerification,
  adminSetUserStatus,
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

export function AdminPartnersPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-partners'], queryFn: () => adminListPartners(50) });

  const handleVerify = async (
    id: string,
    orgId: string,
    status: 'VERIFIED' | 'REJECTED' | 'SUSPENDED',
  ) => {
    if (!firebaseUser) return;
    await adminSetPartnerVerification(id, orgId, status, firebaseUser.uid);
    await queryClient.invalidateQueries({ queryKey: ['admin-partners'] });
    setFeedback(`Partner ${id} marked ${status}.`);
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Recovery Partner Verification</h1>
        {feedback && <AlertBanner tone="success" message={feedback} />}
        {query.isLoading ? (
          <LoadingState message="Loading partner applications..." />
        ) : query.isError ? (
          <AlertBanner
            tone="error"
            message="Failed to load partner records. Verify Firestore permissions and connection."
          />
        ) : !query.data?.length ? (
          <EmptyState title="No partner applications" description="Partner permit verification requests appear here." />
        ) : (
          <Card className="divide-y divide-slate-200 p-0">
            {query.data.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{p.organisationName}</p>
                  <p className="text-xs text-slate-500">
                    {p.partnerType} · Hazardous: {p.handlesHazardous ? 'Yes' : 'No'} · Permit:{' '}
                    {p.permitReference ?? 'None'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      p.verificationStatus === 'VERIFIED'
                        ? 'emerald'
                        : p.verificationStatus === 'REJECTED' || p.verificationStatus === 'SUSPENDED'
                          ? 'rose'
                          : 'amber'
                    }
                  >
                    {p.verificationStatus}
                  </Badge>
                  <Button size="sm" onClick={() => void handleVerify(p.id, p.organisationId, 'VERIFIED')}>
                    Verify (1 yr)
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleVerify(p.id, p.organisationId, 'REJECTED')}>
                    Reject
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void handleVerify(p.id, p.organisationId, 'SUSPENDED')}>
                    Suspend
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

export function AdminPassportsPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-passports'], queryFn: () => adminListPassports(50) });

  const handleIndependentVerify = async (passportId: string, orgId: string | null) => {
    if (!firebaseUser) return;
    await adminVerifyPassportIndependently(passportId, orgId, firebaseUser.uid);
    await queryClient.invalidateQueries({ queryKey: ['admin-passports'] });
    setFeedback(`Passport ${passportId} upgraded to INDEPENDENTLY_VERIFIED.`);
  };

  return (
    <AdminShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Passport Independent Verification</h1>
        {feedback && <AlertBanner tone="success" message={feedback} />}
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
