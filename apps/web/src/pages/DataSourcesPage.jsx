import { PERMISSIONS, SUPPORTED_DOCUMENT_EXTENSIONS } from '@dataleak/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Database,
  FileText,
  FolderGit2,
  GitBranch,
  History,
  Lock,
  Play,
  RefreshCw,
  Search,
  Trash2,
  Unplug,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  Input,
  Modal,
  PageHeader,
  Skeleton,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  useConnectGitHub,
  useDataSources,
  useDeleteDataSource,
  useDisconnectGitHub,
  useGitHubRepositories,
  useGitHubStatus,
  useSelectGitHubRepositories,
  useSourceScanHistory,
  useStartScan,
} from '../hooks/useSourcesAndScans.js';
import { uploadDocumentSource } from '../services/source.service.js';
import { cn } from '../utils/cn.js';

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DataSourcesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { activeOrganization, activeOrganizationId, can } = useAuth();
  const { pushToast } = useToast();

  const canReadSources = can(PERMISSIONS.SOURCES_READ);
  const canWriteSources = can(PERMISSIONS.SOURCES_WRITE);
  const canDeleteSources = can(PERMISSIONS.SOURCES_DELETE);
  const canStartScan = can(PERMISSIONS.SCANS_START);

  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [sourceToDelete, setSourceToDelete] = useState(null);
  const [repoPickerOpen, setRepoPickerOpen] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [selectedRepos, setSelectedRepos] = useState([]);
  const [disconnectConfirmOpen, setDisconnectConfirmOpen] = useState(false);
  const [historySource, setHistorySource] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (searchParams.get('github') === 'connected') {
      pushToast({
        variant: 'success',
        title: 'GitHub connected',
        description: 'OAuth token encrypted and stored. Select repositories to scan.',
      });
      const next = new URLSearchParams(searchParams);
      next.delete('github');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, pushToast]);

  const sourcesQuery = useDataSources(
    activeOrganizationId,
    { type: sourceFilter, search: searchQuery || undefined },
    canReadSources,
  );
  const githubStatusQuery = useGitHubStatus(activeOrganizationId, canReadSources);
  const githubReposQuery = useGitHubRepositories(
    activeOrganizationId,
    { search: repoSearch || undefined },
    repoPickerOpen && Boolean(githubStatusQuery.data?.connected),
  );
  const sourceHistoryQuery = useSourceScanHistory(
    activeOrganizationId,
    historySource?.id,
    Boolean(historySource),
  );

  const deleteMutation = useDeleteDataSource(activeOrganizationId);
  const startScanMutation = useStartScan(activeOrganizationId);
  const connectGitHubMutation = useConnectGitHub();
  const selectReposMutation = useSelectGitHubRepositories(activeOrganizationId);
  const disconnectGitHubMutation = useDisconnectGitHub(activeOrganizationId);

  const sources = sourcesQuery.data?.sources ?? [];
  const githubStatus = githubStatusQuery.data;
  const availableRepos = githubReposQuery.data?.repositories ?? [];
  const sourceScans = sourceHistoryQuery.data?.scans ?? [];

  const handleFileUpload = async (file) => {
    if (!file || !canWriteSources) return;
    setUploadError('');
    setUploadProgress(0);

    try {
      const result = await uploadDocumentSource({
        file,
        onProgress: (pct) => setUploadProgress(pct),
      });
      await queryClient.invalidateQueries({ queryKey: ['sources', activeOrganizationId] });
      pushToast({
        variant: 'success',
        title: 'Document uploaded',
        description: `${result.source.name} validated and queued for scanning.`,
      });
    } catch (err) {
      setUploadError(err.message ?? 'Document upload failed');
      pushToast({
        variant: 'error',
        title: 'Upload rejected',
        description: err.message,
      });
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConnectGitHub = async () => {
    try {
      const result = await connectGitHubMutation.mutateAsync('/sources');
      if (result?.authorizationUrl) {
        window.location.assign(result.authorizationUrl);
      }
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'GitHub OAuth unavailable',
        description: err.message,
      });
    }
  };

  const toggleRepoSelection = (repo) => {
    setSelectedRepos((prev) => {
      const exists = prev.some((item) => item.repoId === repo.repoId);
      if (exists) {
        return prev.filter((item) => item.repoId !== repo.repoId);
      }
      return [...prev, repo];
    });
  };

  const handleConfirmSelectRepos = async () => {
    if (selectedRepos.length === 0) return;
    try {
      const payload = selectedRepos.map((r) => ({
        repoId: r.repoId,
        owner: r.owner,
        repo: r.repo,
        fullName: r.fullName,
        defaultBranch: r.defaultBranch,
        private: Boolean(r.private),
        htmlUrl: r.htmlUrl ?? undefined,
      }));
      const result = await selectReposMutation.mutateAsync(payload);
      pushToast({
        variant: 'success',
        title: 'Repositories added',
        description: `Connected ${result.sources.length} GitHub repository source(s).`,
      });
      setSelectedRepos([]);
      setRepoPickerOpen(false);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Unable to attach repositories',
        description: err.message,
      });
    }
  };

  const handleConfirmDisconnectGitHub = async () => {
    try {
      const res = await disconnectGitHubMutation.mutateAsync();
      pushToast({
        variant: 'success',
        title: 'GitHub disconnected',
        description: `Encrypted credentials purged and ${res.disconnectedSourcesCount} repository source(s) disconnected.`,
      });
      setDisconnectConfirmOpen(false);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Disconnect failed',
        description: err.message,
      });
      setDisconnectConfirmOpen(false);
    }
  };

  const handleStartSingleScan = async (source) => {
    try {
      await startScanMutation.mutateAsync([source.id]);
      pushToast({
        variant: 'success',
        title: 'Scan queued',
        description: `Started scan job for ${source.name}.`,
      });
      navigate('/scans');
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Unable to start scan',
        description: err.message,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!sourceToDelete) return;
    try {
      await deleteMutation.mutateAsync(sourceToDelete.id);
      pushToast({
        variant: 'success',
        title: 'Source deleted',
        description: `${sourceToDelete.name} was removed from this workspace.`,
      });
      setSourceToDelete(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Deletion blocked',
        description: err.message,
      });
      setSourceToDelete(null);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Source Name',
      render: (row) => (
        <div>
          <p className="font-medium text-ink-primary">{row.name}</p>
          {row.type === 'GITHUB' && row.github ? (
            <p className="font-mono text-[11px] text-ink-muted">
              branch:{row.github.defaultBranch}
              {row.github.private ? ' · private' : ' · public'}
              {row.github.lastCommitSha ? ` · ${row.github.lastCommitSha.slice(0, 7)}` : ''}
            </p>
          ) : row.document?.sha256 ? (
            <p className="font-mono text-[11px] text-ink-muted">
              sha256:{row.document.sha256.slice(0, 14)}...
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Format',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge tone={row.type === 'GITHUB' ? 'accent' : 'info'}>
            {row.type === 'GITHUB'
              ? 'github'
              : row.document?.extension?.replace('.', '') || row.type}
          </Badge>
        </div>
      ),
    },
    {
      key: 'size',
      label: 'Size',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) =>
        row.type === 'DOCUMENT' ? formatBytes(row.document?.sizeBytes) : 'API Tree',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'lastScanned',
      label: 'Last Scanned',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => (row.lastScannedAt ? new Date(row.lastScannedAt).toLocaleString() : 'Never'),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Scan history for ${row.name}`}
            title="View scan history"
            onClick={() => setHistorySource(row)}
          >
            <History className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={
              !canStartScan ||
              row.status === 'SCANNING' ||
              row.status === 'DISCONNECTED' ||
              startScanMutation.isPending
            }
            title={
              row.status === 'DISCONNECTED'
                ? 'Reconnect repository before scanning'
                : canStartScan
                  ? 'Queue asynchronous scan'
                  : 'Requires ADMIN or ANALYST role'
            }
            onClick={() => handleStartSingleScan(row)}
          >
            <Play className="h-3 w-3" />
            Scan
          </Button>
          {canDeleteSources ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Delete ${row.name}`}
              onClick={() => setSourceToDelete(row)}
              className="text-ink-secondary hover:text-severity-critical"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Data Sources' },
        ]}
        title="Data Sources"
        description="Upload validated documents and manage authorized GitHub repositories for sensitive-data scanning."
        actions={
          <div className="flex items-center gap-2">
            {githubStatus?.connected ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={!canWriteSources}
                onClick={() => {
                  setSelectedRepos([]);
                  setRepoPickerOpen(true);
                }}
              >
                <FolderGit2 className="h-3.5 w-3.5" />
                Select Repositories
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={
                  !canWriteSources || !githubStatus?.configured || connectGitHubMutation.isPending
                }
                loading={connectGitHubMutation.isPending}
                title={
                  githubStatus?.configured
                    ? 'Authorize read access to GitHub repositories via OAuth'
                    : 'Configure GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the API server'
                }
                onClick={handleConnectGitHub}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Connect GitHub
              </Button>
            )}
            <Button
              size="sm"
              disabled={!canWriteSources || uploadProgress !== null}
              title={
                canWriteSources
                  ? 'Select a document to upload'
                  : 'Requires ADMIN or ANALYST permission'
              }
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Document
            </Button>
          </div>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_DOCUMENT_EXTENSIONS.join(',')}
        className="hidden"
        aria-label="Upload document file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileUpload(file);
        }}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-accent-primary" />
              <div>
                <CardTitle>Document Upload</CardTitle>
                <CardDescription>
                  Drag and drop or select PDF, DOCX, XLSX, CSV, TXT, or JSON (max 25 MB)
                </CardDescription>
              </div>
            </div>
            <Badge tone="low">Active</Badge>
          </CardHeader>
          <CardContent>
            {uploadError ? (
              <AlertBanner variant="error" title="Upload validation error" className="mb-3">
                {uploadError}
              </AlertBanner>
            ) : null}

            <div
              role="button"
              tabIndex={canWriteSources && uploadProgress === null ? 0 : -1}
              aria-disabled={!canWriteSources || uploadProgress !== null}
              aria-label="Upload a document: click to browse or drop a file"
              onClick={() => {
                if (canWriteSources && uploadProgress === null) fileInputRef.current?.click();
              }}
              onKeyDown={(e) => {
                if (
                  (e.key === 'Enter' || e.key === ' ') &&
                  canWriteSources &&
                  uploadProgress === null
                ) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (canWriteSources) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFileUpload(dropped);
              }}
              className={cn(
                'flex flex-col items-center justify-center rounded-md border-[1.5px] border-dashed px-4 py-10 text-center transition-[background-color,border-color] duration-150',
                isDragging
                  ? 'border-accent-primary bg-accent-primary/[0.08]'
                  : 'border-border-strong bg-canvas hover:border-ink-muted',
                canWriteSources && uploadProgress === null
                  ? 'cursor-pointer'
                  : 'cursor-not-allowed',
              )}
            >
              <span
                className={cn(
                  'mb-3 flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                  isDragging
                    ? 'bg-accent-primary text-accent-ink'
                    : 'border border-border-strong text-accent-primary',
                )}
              >
                <Upload className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
                {canWriteSources
                  ? 'Drop a document here, or click to browse'
                  : 'Upload requires ADMIN or ANALYST permissions'}
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                PDF · DOCX · XLSX · CSV · TXT · JSON
              </p>
              <p className="mt-2 max-w-sm text-[11px] text-ink-secondary">
                Magic-byte signature, MIME, path-traversal, and archive-bomb checks enforced
                server-side.
              </p>
              {uploadProgress !== null ? (
                <div className="mt-3 w-full max-w-xs">
                  <div className="mb-1 flex justify-between text-[11px] text-ink-secondary">
                    <span>Uploading...</span>
                    <span className="tabular-nums">{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-elevated">
                    <div
                      className="h-full bg-accent-primary transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-accent-secondary" />
              <div>
                <CardTitle>GitHub Repository Connector</CardTitle>
                <CardDescription>
                  Encrypted OAuth credentials &amp; least-privilege tree scanning
                </CardDescription>
              </div>
            </div>
            {githubStatusQuery.isLoading ? (
              <Badge tone="neutral">Checking</Badge>
            ) : githubStatus?.connected ? (
              <Badge tone="low">Connected</Badge>
            ) : githubStatus?.configured ? (
              <Badge tone="info">Ready</Badge>
            ) : (
              <Badge tone="medium">Not Configured</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {githubStatusQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ) : githubStatus?.connected ? (
              <>
                <div className="rounded-md border border-border-subtle bg-canvas/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-secondary">Authorized Account</span>
                    <span className="font-mono font-medium text-ink-primary">
                      @{githubStatus.connection?.githubLogin}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-ink-secondary">Connected Repositories</span>
                    <span className="tabular-nums text-ink-primary">
                      {githubStatus.connectedRepositoriesCount}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-ink-secondary">Webhook Signature Verification</span>
                    <span className="text-ink-primary">
                      {githubStatus.webhookConfigured ? 'SHA-256 Active' : 'Secret Not Set'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canWriteSources}
                    onClick={() => {
                      setSelectedRepos([]);
                      setRepoPickerOpen(true);
                    }}
                  >
                    <FolderGit2 className="h-3.5 w-3.5" />
                    Add Repositories
                  </Button>
                  {canDeleteSources ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-ink-secondary hover:text-severity-critical"
                      onClick={() => setDisconnectConfirmOpen(true)}
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      Disconnect
                    </Button>
                  ) : null}
                </div>
              </>
            ) : githubStatus?.configured ? (
              <>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  GitHub OAuth credentials are configured. Connect an authorized account to select
                  repositories and detect file-level and line-level secrets without executing code.
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={!canWriteSources || connectGitHubMutation.isPending}
                    loading={connectGitHubMutation.isPending}
                    onClick={handleConnectGitHub}
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Connect GitHub Account
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  GitHub OAuth is not configured on this server (<code>GITHUB_CLIENT_ID</code> and{' '}
                  <code>GITHUB_CLIENT_SECRET</code> are unset). Configure credentials in{' '}
                  <code>.env</code> to authorize and scan repositories.
                </p>
                <Link
                  to="/settings"
                  className="inline-block text-xs font-medium text-accent-primary hover:underline"
                >
                  View Configuration Instructions &rarr;
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'ALL', label: 'All Sources' },
            { id: 'DOCUMENT', label: 'Documents' },
            { id: 'GITHUB', label: 'Repositories' },
          ].map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={sourceFilter === tab.id ? 'secondary' : 'ghost'}
              onClick={() => setSourceFilter(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter sources..."
            aria-label="Filter data sources"
            className="h-8 w-56 pl-8 text-xs"
          />
        </div>
      </div>

      {sourcesQuery.isError ? (
        <AlertBanner variant="error" title="Failed to load data sources">
          {sourcesQuery.error.message}
        </AlertBanner>
      ) : (
        <DataTable
          columns={columns}
          rows={sources}
          getRowKey={(row) => row.id}
          loading={sourcesQuery.isLoading}
          emptyIcon={Database}
          emptyTitle="No data sources connected yet"
          emptyDescription="Upload a supported document or connect an authorized GitHub repository above to prepare it for asynchronous scanning."
        />
      )}

      {/* Repository Selection Modal */}
      <Modal
        open={repoPickerOpen}
        onClose={() => setRepoPickerOpen(false)}
        title="Select GitHub Repositories"
        description="Choose authorized repositories to register as scan targets. Repository code is read via GitHub REST API and never executed."
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setRepoPickerOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={selectedRepos.length === 0}
              loading={selectReposMutation.isPending}
              onClick={handleConfirmSelectRepos}
            >
              <Check className="h-3.5 w-3.5" />
              Add Selected ({selectedRepos.length})
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <Input
                type="search"
                value={repoSearch}
                onChange={(e) => setRepoSearch(e.target.value)}
                placeholder="Search authorized repositories..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void githubReposQuery.refetch()}
              disabled={githubReposQuery.isFetching}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', githubReposQuery.isFetching && 'animate-spin')}
              />
              Refresh
            </Button>
          </div>

          {githubReposQuery.isError ? (
            <AlertBanner variant="error" title="Unable to list repositories">
              {githubReposQuery.error.message}
            </AlertBanner>
          ) : githubReposQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : availableRepos.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-secondary">
              No authorized repositories matched your filter.
            </p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {availableRepos.map((repo) => {
                const checked = selectedRepos.some((item) => item.repoId === repo.repoId);
                return (
                  <label
                    key={repo.repoId}
                    className={cn(
                      'flex cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-xs transition-colors',
                      checked
                        ? 'border-accent-primary bg-accent-primary/10'
                        : 'border-border-subtle bg-canvas/50 hover:bg-elevated/40',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRepoSelection(repo)}
                        className="h-3.5 w-3.5 accent-accent-primary"
                      />
                      <div>
                        <p className="font-medium text-ink-primary">{repo.fullName}</p>
                        <p className="font-mono text-[11px] text-ink-muted">
                          branch: {repo.defaultBranch}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {repo.private ? (
                        <Badge tone="neutral">
                          <Lock className="mr-1 inline h-2.5 w-2.5" />
                          Private
                        </Badge>
                      ) : (
                        <Badge tone="info">Public</Badge>
                      )}
                      {repo.alreadyConnected ? <Badge tone="low">Connected</Badge> : null}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Source Scan History Modal */}
      <Modal
        open={Boolean(historySource)}
        onClose={() => setHistorySource(null)}
        title={`Scan History: ${historySource?.name ?? ''}`}
        description="Recent asynchronous scans executed against this data source."
        maxWidth="max-w-xl"
        footer={
          <Button size="sm" variant="ghost" onClick={() => setHistorySource(null)}>
            Close
          </Button>
        }
      >
        {sourceHistoryQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : sourceHistoryQuery.isError ? (
          <AlertBanner variant="error" title="Unable to load scan history">
            {sourceHistoryQuery.error.message}
          </AlertBanner>
        ) : sourceScans.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-secondary">
            No scans have been recorded for this source yet.
          </p>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {sourceScans.map((scan) => (
              <div
                key={scan.id}
                className="flex items-center justify-between rounded-md border border-border-subtle bg-canvas/50 px-3 py-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge value={scan.status} />
                    <span className="font-mono text-[11px] text-ink-muted">
                      {scan.id.slice(-8)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {new Date(scan.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-medium text-ink-primary">{scan.findingsCount} findings</p>
                  <p className="text-[11px] text-ink-muted">
                    {scan.durationMs ? `${scan.durationMs} ms` : `${scan.progress}%`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(sourceToDelete)}
        onClose={() => setSourceToDelete(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete data source"
        description={
          sourceToDelete
            ? `Delete "${sourceToDelete.name}" from this workspace? Existing audit records remain intact.`
            : ''
        }
        confirmLabel="Delete Source"
      />

      <ConfirmDialog
        open={disconnectConfirmOpen}
        onClose={() => setDisconnectConfirmOpen(false)}
        onConfirm={handleConfirmDisconnectGitHub}
        loading={disconnectGitHubMutation.isPending}
        title="Disconnect GitHub integration"
        description="Purge the encrypted GitHub OAuth credential and mark attached GitHub repositories as disconnected?"
        confirmLabel="Disconnect GitHub"
      />
    </div>
  );
}
