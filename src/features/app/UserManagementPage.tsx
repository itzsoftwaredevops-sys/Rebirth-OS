import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldError,
  FieldLabel,
  Input,
  LoadingState,
  Select,
} from '@/components/ui/primitives';
import { isOrgAdminRole, ORG_ASSIGNABLE_ROLES } from '@/domain/roles';
import { useAuth } from '@/features/auth/AuthContext';
import {
  inviteOrganisationMember,
  listOrganisationInvitations,
  listOrganisationMembers,
} from '@/services/organisationService';
import { inviteMemberSchema, type InviteMemberInput } from '@/validation/schemas';

export function UserManagementPage() {
  const { firebaseUser, activeMembership } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const orgId = activeMembership?.organisation.id ?? null;
  const canManage = isOrgAdminRole(activeMembership?.membership.role);

  const membersQuery = useQuery({
    queryKey: ['org-members', orgId],
    queryFn: () => listOrganisationMembers(orgId!),
    enabled: Boolean(orgId),
  });

  const invitationsQuery = useQuery({
    queryKey: ['org-invitations', orgId],
    queryFn: () => listOrganisationInvitations(orgId!),
    enabled: Boolean(orgId) && canManage,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { role: 'AUDITOR' },
  });

  const onInvite = async (data: InviteMemberInput) => {
    if (!activeMembership || !firebaseUser) return;
    setFeedback(null);
    try {
      await inviteOrganisationMember(
        { id: activeMembership.organisation.id, name: activeMembership.organisation.name },
        firebaseUser.uid,
        data,
      );
      reset();
      await queryClient.invalidateQueries({ queryKey: ['org-invitations', orgId] });
      setFeedback({ tone: 'success', text: `Invitation recorded for ${data.email}.` });
    } catch {
      setFeedback({ tone: 'error', text: 'Unable to send invitation. Verify admin permissions.' });
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">User & Membership Management</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage roles scoped strictly to the active organisation. Platform admin roles cannot be
            assigned here.
          </p>
        </div>

        {!activeMembership ? (
          <EmptyState
            title="No active organisation selected"
            description="Create or select an organisation workspace to manage team memberships and invitations."
          />
        ) : (
          <>
            {canManage && (
              <Card>
                <h2 className="text-base font-semibold text-slate-900">Invite Member</h2>
                <form onSubmit={handleSubmit(onInvite)} className="mt-4 grid gap-4 sm:grid-cols-3">
                  {feedback && (
                    <div className="sm:col-span-3">
                      <AlertBanner tone={feedback.tone} message={feedback.text} />
                    </div>
                  )}
                  <div className="sm:col-span-1">
                    <FieldLabel htmlFor="invite-email" required>Invitee Email</FieldLabel>
                    <Input id="invite-email" type="email" {...register('email')} />
                    <FieldError message={errors.email?.message} />
                  </div>
                  <div className="sm:col-span-1">
                    <FieldLabel htmlFor="invite-role" required>Organisation Role</FieldLabel>
                    <Select id="invite-role" {...register('role')}>
                      {ORG_ASSIGNABLE_ROLES.map((role) => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </Select>
                    <FieldError message={errors.role?.message} />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" loading={isSubmitting} className="w-full">
                      Send Invitation
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            <Card>
              <h2 className="text-base font-semibold text-slate-900">Active Members</h2>
              <div className="mt-4">
                {membersQuery.isLoading ? (
                  <LoadingState message="Loading members..." />
                ) : membersQuery.isError ? (
                  <AlertBanner tone="error" message="Failed to load organisation members." />
                ) : !membersQuery.data?.length ? (
                  <EmptyState title="No members found" description="Organisation members will appear here." />
                ) : (
                  <div className="divide-y divide-slate-200">
                    {membersQuery.data.map((m) => (
                      <div key={m.uid} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                        <div>
                          <p className="font-medium text-slate-900">{m.displayName || m.email}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="sky">{m.role}</Badge>
                          <Badge tone={m.membershipStatus === 'ACTIVE' ? 'emerald' : 'amber'}>
                            {m.membershipStatus}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            {canManage && invitationsQuery.data && invitationsQuery.data.length > 0 && (
              <Card>
                <h2 className="text-base font-semibold text-slate-900">Pending Invitations</h2>
                <div className="mt-3 divide-y divide-slate-200 text-sm">
                  {invitationsQuery.data.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between py-2.5">
                      <span>{inv.inviteeEmail}</span>
                      <div className="flex items-center gap-2">
                        <Badge tone="neutral">{inv.role}</Badge>
                        <Badge tone="amber">{inv.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShellLayout>
  );
}
