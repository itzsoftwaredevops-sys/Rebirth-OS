import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
} from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthContext';
import { listAuditLogs } from '@/services/auditService';
import {
  listUserNotifications,
  markNotificationRead,
} from '@/services/notificationService';

export function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', firebaseUser?.uid],
    queryFn: () => listUserNotifications(firebaseUser!.uid),
    enabled: Boolean(firebaseUser?.uid),
  });

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    await queryClient.invalidateQueries({ queryKey: ['notifications', firebaseUser?.uid] });
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
        {query.isLoading ? (
          <LoadingState message="Loading notifications..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Could not load notifications." />
        ) : !query.data?.length ? (
          <EmptyState
            title="No notifications yet"
            description="Organisation invitations, custody updates, and verification alerts will appear here."
          />
        ) : (
          <div className="space-y-3">
            {query.data.map((n) => (
              <Card key={n.id} className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={n.read ? 'neutral' : 'emerald'}>{n.category}</Badge>
                    <span className="text-xs text-slate-500">{n.createdAt}</span>
                  </div>
                  <h2 className="mt-2 text-sm font-semibold text-slate-900">{n.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                </div>
                {!n.read && (
                  <Button variant="outline" size="sm" onClick={() => void handleMarkRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShellLayout>
  );
}

export function AuditHistoryPage() {
  const { firebaseUser, activeOrgId } = useAuth();

  const query = useQuery({
    queryKey: ['audit-logs', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listAuditLogs(
        activeOrgId
          ? { organisationId: activeOrgId }
          : { actorUid: firebaseUser!.uid },
      ),
    enabled: Boolean(firebaseUser?.uid),
  });

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Audit History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Append-only audit trail scoped to your active workspace. Records cannot be modified or
            deleted.
          </p>
        </div>

        {query.isLoading ? (
          <LoadingState message="Loading audit history..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Could not load audit records." />
        ) : !query.data?.length ? (
          <EmptyState
            title="No audit events recorded"
            description="Account, organisation, resource, passport, and custody actions are logged automatically."
          />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp (UTC)</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {query.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {entry.createdAt}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{entry.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.targetCollection}/{entry.targetId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </AppShellLayout>
  );
}
