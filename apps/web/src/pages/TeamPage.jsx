import { ORG_ROLES, PERMISSIONS, createInvitationSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  MailPlus,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useOutletContext } from 'react-router-dom';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  useCreateInvitation,
  useOrganizationInvitations,
  useOrganizationMembers,
  useRemoveMember,
  useRevokeInvitation,
  useUpdateMemberRole,
} from '../hooks/useOrganizations.js';

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function TeamPage() {
  const { activeOrganization, activeOrganizationId, activeRole, user, can } = useAuth();
  const { pushToast } = useToast();
  const outletContext = useOutletContext();

  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);
  const canManageMembers = can(PERMISSIONS.ORG_MEMBERS_MANAGE);
  const canReadInvitations = can(PERMISSIONS.ORG_INVITATIONS_READ);
  const canManageInvitations = can(PERMISSIONS.ORG_INVITATIONS_MANAGE);

  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [issuedTokenInfo, setIssuedTokenInfo] = useState(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [invitationToRevoke, setInvitationToRevoke] = useState(null);
  const [inviteError, setInviteError] = useState('');

  const membersQuery = useOrganizationMembers(activeOrganizationId, canReadMembers);
  const invitationsQuery = useOrganizationInvitations(activeOrganizationId, canReadInvitations);

  const createInviteMutation = useCreateInvitation(activeOrganizationId);
  const revokeInviteMutation = useRevokeInvitation(activeOrganizationId);
  const updateRoleMutation = useUpdateMemberRole(activeOrganizationId);
  const removeMemberMutation = useRemoveMember(activeOrganizationId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createInvitationSchema),
    defaultValues: { email: '', role: 'ANALYST' },
  });

  const members = useMemo(() => membersQuery.data?.members ?? [], [membersQuery.data]);
  const invitations = useMemo(
    () => invitationsQuery.data?.invitations ?? [],
    [invitationsQuery.data],
  );

  const filteredMembers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();
    return members.filter((member) => {
      const matchesRole = roleFilter === 'ALL' || member.role === roleFilter;
      const matchesQuery =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);
      return matchesRole && matchesQuery;
    });
  }, [members, memberSearch, roleFilter]);

  const handleRoleChange = async (member, nextRole) => {
    if (member.role === nextRole) return;
    try {
      await updateRoleMutation.mutateAsync({ memberId: member.id, role: nextRole });
      pushToast({
        variant: 'success',
        title: 'Member role updated',
        description: `${member.name} is now assigned ${nextRole}.`,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Role update blocked',
        description: err.message,
      });
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!memberToRemove) return;
    try {
      await removeMemberMutation.mutateAsync(memberToRemove.id);
      pushToast({
        variant: 'success',
        title: 'Member removed',
        description: `${memberToRemove.email} was removed from ${activeOrganization.organizationName}.`,
      });
      setMemberToRemove(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Cannot remove member',
        description: err.message,
      });
      setMemberToRemove(null);
    }
  };

  const handleConfirmRevokeInvite = async () => {
    if (!invitationToRevoke) return;
    try {
      await revokeInviteMutation.mutateAsync(invitationToRevoke.id);
      pushToast({
        variant: 'success',
        title: 'Invitation revoked',
        description: `Revoked pending invitation for ${invitationToRevoke.email}.`,
      });
      setInvitationToRevoke(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Revocation failed',
        description: err.message,
      });
      setInvitationToRevoke(null);
    }
  };

  const onSubmitInvite = async (values) => {
    setInviteError('');
    try {
      const result = await createInviteMutation.mutateAsync(values);
      setIssuedTokenInfo({
        email: result.invitation.email,
        role: result.invitation.role,
        token: result.invitationToken,
      });
      setCopiedToken(false);
      setInviteModalOpen(false);
      reset();
      pushToast({
        variant: 'success',
        title: 'Invitation issued',
        description: `Created ${result.invitation.role} invitation for ${result.invitation.email}.`,
      });
    } catch (err) {
      setInviteError(err.message ?? 'Unable to create invitation');
    }
  };

  const handleCopyToken = async () => {
    if (!issuedTokenInfo?.token) return;
    try {
      await navigator.clipboard.writeText(issuedTokenInfo.token);
      setCopiedToken(true);
      pushToast({ variant: 'info', title: 'Invitation token copied to clipboard' });
    } catch {
      pushToast({
        variant: 'error',
        title: 'Clipboard unavailable',
        description: 'Copy the token manually from the banner.',
      });
    }
  };

  const memberColumns = [
    {
      key: 'name',
      label: 'Member',
      render: (row) => (
        <div>
          <p className="font-medium text-ink-primary">
            {row.name}
            {row.userId === user?.id ? (
              <span className="ml-2 text-[11px] font-normal text-ink-muted">(You)</span>
            ) : null}
          </p>
          <p className="text-xs text-ink-secondary">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (row) =>
        canManageMembers ? (
          <Select
            aria-label={`Role for ${row.email}`}
            value={row.role}
            disabled={updateRoleMutation.isPending}
            onChange={(e) => handleRoleChange(row, e.target.value)}
            className="h-8 w-36 text-xs"
          >
            {ORG_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </Select>
        ) : (
          <Badge value={row.role} />
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'joinedAt',
      label: 'Joined',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => formatDate(row.joinedAt),
    },
    ...(canManageMembers
      ? [
          {
            key: 'actions',
            label: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (row) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMemberToRemove(row)}
                aria-label={`Remove ${row.email}`}
                className="text-ink-secondary hover:text-severity-critical"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            ),
          },
        ]
      : []),
  ];

  const invitationColumns = [
    {
      key: 'email',
      label: 'Invited Email',
      cellClassName: 'font-medium text-ink-primary',
    },
    {
      key: 'role',
      label: 'Assigned Role',
      render: (row) => <Badge value={row.role} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'expiresAt',
      label: 'Expires',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => formatDate(row.expiresAt),
    },
    ...(canManageInvitations
      ? [
          {
            key: 'actions',
            label: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (row) =>
              row.status === 'PENDING' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setInvitationToRevoke(row)}
                  className="text-ink-secondary hover:text-severity-critical"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Revoke
                </Button>
              ) : (
                <span className="text-xs text-ink-muted">—</span>
              ),
          },
        ]
      : []),
  ];

  if (!activeOrganization) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{ label: 'Governance' }, { label: 'Team Management' }]}
          title="Team Management"
          description="Manage organization members, RBAC role assignments, and pending invitations."
        />
        <EmptyState
          icon={Users}
          title="Select or create an organization first"
          description="Team rosters and role-based access control are scoped per organization tenant."
          action={
            <div className="flex gap-2">
              <Button size="sm" onClick={() => outletContext?.openCreateOrganization?.()}>
                Create Organization
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => outletContext?.openAcceptInvitation?.()}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Accept Invitation
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization.organizationName, to: '/overview' },
          { label: 'Team Management' },
        ]}
        title="Team Management"
        description="Manage member access, enforce least-privilege RBAC roles, and issue organization invitations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => outletContext?.openAcceptInvitation?.()}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Accept Invite Token
            </Button>
            <Button
              size="sm"
              disabled={!canManageInvitations}
              title={
                canManageInvitations
                  ? 'Invite a new member to this organization'
                  : 'Requires ADMIN role'
              }
              onClick={() => {
                setInviteError('');
                setInviteModalOpen(true);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite Member
            </Button>
          </div>
        }
      />

      {issuedTokenInfo ? (
        <AlertBanner
          variant="success"
          title={`One-time invitation token generated for ${issuedTokenInfo.email} (${issuedTokenInfo.role})`}
          action={
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={handleCopyToken}>
                {copiedToken ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedToken ? 'Copied' : 'Copy Token'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIssuedTokenInfo(null)}
              >
                Dismiss
              </Button>
            </div>
          }
        >
          <p>
            Share this token securely with the recipient. Only its HMAC hash is persisted in MongoDB,
            so it cannot be retrieved again after dismissal:
          </p>
          <code className="mt-1.5 block break-all rounded border border-border-subtle bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ink-primary">
            {issuedTokenInfo.token}
          </code>
        </AlertBanner>
      ) : null}

      {!canReadMembers ? (
        <AlertBanner
          variant="info"
          title={`Restricted roster view (Active role: ${activeRole})`}
        >
          Viewing the full organization member directory and issuing invitations requires{' '}
          <code>ANALYST</code> or <code>ADMIN</code> permissions enforced by the backend RBAC layer.
        </AlertBanner>
      ) : null}

      {/* Members Directory */}
      {canReadMembers ? (
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">
                Organization Members ({members.length})
              </h2>
              <p className="text-xs text-ink-secondary">
                Active tenant memberships for {activeOrganization.organizationName}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <Input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search members..."
                  aria-label="Search members"
                  className="h-8 w-52 pl-8 text-xs"
                />
              </div>
              <Select
                aria-label="Filter members by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="h-8 w-36 text-xs"
              >
                <option value="ALL">All Roles</option>
                {ORG_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {membersQuery.isError ? (
            <AlertBanner variant="error" title="Failed to load organization members">
              {membersQuery.error.message}
            </AlertBanner>
          ) : (
            <DataTable
              columns={memberColumns}
              rows={filteredMembers}
              getRowKey={(row) => row.id}
              loading={membersQuery.isLoading}
              emptyIcon={Users}
              emptyTitle="No matching members"
              emptyDescription="Try clearing your search or role filter."
            />
          )}
        </section>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Your Membership</CardTitle>
              <CardDescription>Current tenant membership details</CardDescription>
            </div>
            <Badge value={activeRole} />
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs">
            <div>
              <p className="font-medium text-ink-primary">{user?.name}</p>
              <p className="text-ink-secondary">{user?.email}</p>
            </div>
            <Badge value="ACTIVE" />
          </CardContent>
        </Card>
      )}

      {/* Invitations */}
      {canReadInvitations ? (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Invitations ({invitations.length})
            </h2>
            <p className="text-xs text-ink-secondary">
              Pending and historical email-bound invitation tokens (stored as HMAC-SHA256 hashes).
            </p>
          </div>

          {invitationsQuery.isError ? (
            <AlertBanner variant="error" title="Failed to load invitations">
              {invitationsQuery.error.message}
            </AlertBanner>
          ) : (
            <DataTable
              columns={invitationColumns}
              rows={invitations}
              getRowKey={(row) => row.id}
              loading={invitationsQuery.isLoading}
              emptyIcon={MailPlus}
              emptyTitle="No invitations issued yet"
              emptyDescription="Invite analysts, developers, or viewers to collaborate within this organization."
              emptyAction={
                canManageInvitations ? (
                  <Button size="sm" onClick={() => setInviteModalOpen(true)}>
                    <UserPlus className="h-3.5 w-3.5" />
                    Send First Invitation
                  </Button>
                ) : null
              }
            />
          )}
        </section>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-ink-secondary" />
              <CardTitle>Invitation Management</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-ink-secondary">
              Only organization administrators (<code>ADMIN</code>) can issue, view, or revoke
              invitation tokens.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Invite Member Modal */}
      <Modal
        open={inviteModalOpen}
        onClose={() => {
          setInviteModalOpen(false);
          setInviteError('');
          reset();
        }}
        title="Invite organization member"
        description={`Issue a role-scoped invitation token for ${activeOrganization.organizationName}.`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setInviteModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="invite-member-form" size="sm" loading={isSubmitting}>
              <MailPlus className="h-3.5 w-3.5" />
              Issue Invitation
            </Button>
          </>
        }
      >
        {inviteError ? (
          <AlertBanner variant="error" title="Invitation error" className="mb-4">
            {inviteError}
          </AlertBanner>
        ) : null}

        <form
          id="invite-member-form"
          onSubmit={handleSubmit(onSubmitInvite)}
          className="space-y-4"
          noValidate
        >
          <FormField
            label="Recipient Email"
            htmlFor="invite-email"
            error={errors.email?.message}
            hint="The invited user must sign in with this exact email address to accept."
            required
          >
            <Input
              id="invite-email"
              type="email"
              placeholder="analyst@company.com"
              hasError={Boolean(errors.email)}
              {...register('email')}
            />
          </FormField>

          <FormField
            label="Assigned RBAC Role"
            htmlFor="invite-role"
            error={errors.role?.message}
            required
          >
            <Select id="invite-role" hasError={Boolean(errors.role)} {...register('role')}>
              {ORG_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </Select>
          </FormField>
        </form>
      </Modal>

      {/* Confirm Remove Member */}
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleConfirmRemoveMember}
        loading={removeMemberMutation.isPending}
        title="Remove organization member"
        description={
          memberToRemove
            ? `Remove ${memberToRemove.email} (${memberToRemove.role}) from ${activeOrganization.organizationName}?`
            : ''
        }
        confirmLabel="Remove Member"
      />

      {/* Confirm Revoke Invitation */}
      <ConfirmDialog
        open={Boolean(invitationToRevoke)}
        onClose={() => setInvitationToRevoke(null)}
        onConfirm={handleConfirmRevokeInvite}
        loading={revokeInviteMutation.isPending}
        title="Revoke pending invitation"
        description={
          invitationToRevoke
            ? `Revoke the pending ${invitationToRevoke.role} invitation for ${invitationToRevoke.email}?`
            : ''
        }
        confirmLabel="Revoke Invitation"
      />
    </div>
  );
}
