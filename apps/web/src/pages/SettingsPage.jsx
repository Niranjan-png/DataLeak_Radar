import {
  ORG_ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  updateOrganizationSchema,
} from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { GitBranch, KeyRound, Save, ShieldCheck, Unplug, User } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useOrganizationDetails, useUpdateOrganization } from '../hooks/useOrganizations.js';
import { useDisconnectGitHub, useGitHubStatus } from '../hooks/useSourcesAndScans.js';

export function SettingsPage() {
  const { user, activeOrganization, activeOrganizationId, activeRole, can, reloadProfile } =
    useAuth();
  const { pushToast } = useToast();
  const outletContext = useOutletContext();
  const [saveError, setSaveError] = useState('');

  const canUpdateOrg = can(PERMISSIONS.ORG_UPDATE);
  const canReadSources = can(PERMISSIONS.SOURCES_READ);
  const canDeleteSources = can(PERMISSIONS.SOURCES_DELETE);
  const orgQuery = useOrganizationDetails(activeOrganizationId, Boolean(activeOrganizationId));
  const updateOrgMutation = useUpdateOrganization(activeOrganizationId);
  const githubStatusQuery = useGitHubStatus(activeOrganizationId, canReadSources);
  const disconnectGitHubMutation = useDisconnectGitHub(activeOrganizationId);
  const githubStatus = githubStatusQuery.data;

  const orgData = orgQuery.data?.organization;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(updateOrganizationSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  useEffect(() => {
    if (orgData) {
      reset({
        name: orgData.name ?? '',
        description: orgData.description ?? '',
      });
    }
  }, [orgData, reset]);

  const onSubmitOrg = async (values) => {
    setSaveError('');
    try {
      const payload = {
        name: values.name,
        description: values.description?.trim() ? values.description.trim() : null,
      };
      await updateOrgMutation.mutateAsync(payload);
      await reloadProfile();
      pushToast({
        variant: 'success',
        title: 'Organization updated',
        description: 'Workspace profile changes saved to MongoDB.',
      });
    } catch (err) {
      setSaveError(err.message ?? 'Unable to update organization');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Account', to: '/overview' },
          { label: 'Settings' },
        ]}
        title="Settings"
        description="Organization configuration, authenticated user profile, security controls, and integration readiness."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Organization Settings */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Organization Profile</CardTitle>
              <CardDescription>Tenant metadata and governance identity</CardDescription>
            </div>
            {activeRole ? <Badge value={activeRole} /> : null}
          </CardHeader>
          <CardContent>
            {!activeOrganizationId ? (
              <EmptyState
                title="No active organization"
                description="Create an organization or accept an invitation to configure tenant settings."
                action={
                  <Button size="sm" onClick={() => outletContext?.openCreateOrganization?.()}>
                    Create Organization
                  </Button>
                }
              />
            ) : orgQuery.isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : orgQuery.isError ? (
              <AlertBanner variant="error" title="Unable to load organization settings">
                {orgQuery.error.message}
              </AlertBanner>
            ) : (
              <form onSubmit={handleSubmit(onSubmitOrg)} className="space-y-4" noValidate>
                {saveError ? (
                  <AlertBanner variant="error" title="Save failed">
                    {saveError}
                  </AlertBanner>
                ) : null}

                {!canUpdateOrg ? (
                  <AlertBanner variant="info" title="Read-only configuration">
                    Updating organization metadata requires <code>ADMIN</code> permissions.
                  </AlertBanner>
                ) : null}

                <FormField label="Organization Slug" htmlFor="org-slug-readonly">
                  <Input
                    id="org-slug-readonly"
                    value={orgData?.slug ?? ''}
                    disabled
                    className="font-mono text-xs"
                  />
                </FormField>

                <FormField
                  label="Organization Name"
                  htmlFor="settings-org-name"
                  error={errors.name?.message}
                  required
                >
                  <Input
                    id="settings-org-name"
                    disabled={!canUpdateOrg}
                    hasError={Boolean(errors.name)}
                    {...register('name')}
                  />
                </FormField>

                <FormField
                  label="Description"
                  htmlFor="settings-org-desc"
                  error={errors.description?.message}
                >
                  <Textarea
                    id="settings-org-desc"
                    disabled={!canUpdateOrg}
                    placeholder="Scope, environment, or compliance boundary notes..."
                    hasError={Boolean(errors.description)}
                    {...register('description')}
                  />
                </FormField>

                {canUpdateOrg ? (
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!isDirty}
                      loading={isSubmitting || updateOrgMutation.isPending}
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Changes
                    </Button>
                  </div>
                ) : null}
              </form>
            )}
          </CardContent>
        </Card>

        {/* User & Session Security */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-accent-secondary" />
                <div>
                  <CardTitle>Authenticated Profile</CardTitle>
                  <CardDescription>Active user account &amp; session security</CardDescription>
                </div>
              </div>
              <Badge value="ACTIVE" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                <span className="text-ink-secondary">Name</span>
                <span className="font-medium text-ink-primary">{user?.name}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                <span className="text-ink-secondary">Email</span>
                <span className="font-medium text-ink-primary">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                <span className="text-ink-secondary">User ID</span>
                <code className="font-mono text-[11px] text-ink-secondary">{user?.id}</code>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Session Model</span>
                <span className="text-ink-primary">
                  In-memory JWT + HttpOnly rotating refresh cookie + CSRF
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-accent-secondary" />
                <div>
                  <CardTitle>GitHub Integration</CardTitle>
                  <CardDescription>Repository ingestion &amp; webhook verification</CardDescription>
                </div>
              </div>
              {githubStatusQuery.isLoading ? (
                <Badge tone="neutral">Checking</Badge>
              ) : githubStatus?.connected ? (
                <Badge tone="low">Connected</Badge>
              ) : githubStatus?.configured ? (
                <Badge tone="info">Configured</Badge>
              ) : (
                <Badge tone="medium">Not Configured</Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <span className="text-ink-secondary">OAuth App Credentials</span>
                <span className="text-ink-primary">
                  {githubStatus?.configured ? 'Configured' : 'Missing GITHUB_CLIENT_ID/SECRET'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <span className="text-ink-secondary">Webhook HMAC Verification</span>
                <span className="text-ink-primary">
                  {githubStatus?.webhookConfigured
                    ? 'Active (X-Hub-Signature-256)'
                    : 'Not Configured'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <span className="text-ink-secondary">OAuth Callback URL</span>
                <code className="font-mono text-[11px] text-ink-secondary">
                  {githubStatus?.callbackUrl ??
                    'http://localhost:4000/api/v1/sources/github/callback'}
                </code>
              </div>
              {githubStatus?.connected ? (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-ink-secondary">
                    Connected as{' '}
                    <code className="font-mono text-ink-primary">
                      @{githubStatus.connection?.githubLogin}
                    </code>{' '}
                    ({githubStatus.connectedRepositoriesCount} repos)
                  </span>
                  {canDeleteSources ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={disconnectGitHubMutation.isPending}
                      className="text-ink-secondary hover:text-severity-critical"
                      onClick={async () => {
                        try {
                          await disconnectGitHubMutation.mutateAsync();
                          pushToast({
                            variant: 'success',
                            title: 'GitHub disconnected',
                            description: 'Encrypted GitHub credential purged from workspace.',
                          });
                        } catch (err) {
                          pushToast({
                            variant: 'error',
                            title: 'Disconnect failed',
                            description: err.message,
                          });
                        }
                      }}
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      Disconnect
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-1 text-[11px] text-ink-muted">
                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Configure <code>GITHUB_CLIENT_ID</code>, <code>GITHUB_CLIENT_SECRET</code>, and{' '}
                    <code>GITHUB_WEBHOOK_SECRET</code> in <code>.env</code>, then connect from Data
                    Sources.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* RBAC Matrix Reference */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent-primary" />
            <div>
              <CardTitle>Role-Based Access Control Matrix</CardTitle>
              <CardDescription>
                Enforced on every backend API endpoint via <code>@dataleak/shared</code>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ORG_ROLES.map((role) => (
            <div key={role} className="rounded-md border border-border-subtle bg-canvas/50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <Badge value={role} />
                <span className="text-[11px] tabular-nums text-ink-muted">
                  {ROLE_PERMISSIONS[role].length} perms
                </span>
              </div>
              <ul className="space-y-1 text-[11px] text-ink-secondary">
                {ROLE_PERMISSIONS[role].slice(0, 6).map((perm) => (
                  <li key={perm} className="truncate font-mono">
                    {perm}
                  </li>
                ))}
                {ROLE_PERMISSIONS[role].length > 6 ? (
                  <li className="text-ink-muted">
                    +{ROLE_PERMISSIONS[role].length - 6} more capabilities
                  </li>
                ) : null}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
