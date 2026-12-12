import { Database, FileText, GitBranch, Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  PageHeader,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

const SUPPORTED_FORMATS = ['PDF', 'DOCX', 'XLSX', 'CSV', 'TXT', 'JSON'];

export function DataSourcesPage() {
  const { activeOrganization } = useAuth();
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const columns = [
    { key: 'name', label: 'Source Name' },
    { key: 'type', label: 'Type' },
    { key: 'format', label: 'Format / Origin' },
    { key: 'status', label: 'Status' },
    { key: 'lastScanned', label: 'Last Scanned' },
    { key: 'actions', label: 'Actions' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Data Sources' },
        ]}
        title="Data Sources"
        description="Manage uploaded documents and authorized GitHub repositories for sensitive-data analysis."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled
              title="GitHub App / OAuth integration activates in Phase 6"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Connect GitHub (Phase 6)
            </Button>
            <Button
              size="sm"
              disabled
              title="Document ingestion pipeline activates in Phase 3"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Document (Phase 3)
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-accent-primary" />
              <div>
                <CardTitle>Document Ingestion Pipeline</CardTitle>
                <CardDescription>Validated uploads &amp; sandboxed worker parsing</CardDescription>
              </div>
            </div>
            <Badge tone="neutral">Phase 3</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs leading-relaxed text-ink-secondary">
              Supports MIME + magic-byte signature validation, path-traversal defense, archive-bomb
              limits, and isolated temporary storage with automatic cleanup.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUPPORTED_FORMATS.map((fmt) => (
                <Badge key={fmt} tone="info">
                  {fmt}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-accent-secondary" />
              <div>
                <CardTitle>GitHub Repository Connector</CardTitle>
                <CardDescription>Least-privilege OAuth / GitHub App access</CardDescription>
              </div>
            </div>
            <Badge tone="medium">Not Configured</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs leading-relaxed text-ink-secondary">
              GitHub OAuth connection, repository selection, file/line attribution, encrypted token
              storage, and webhook signature verification activate in Phase 6.
            </p>
            <Link to="/settings" className="inline-block text-xs font-medium text-accent-primary hover:underline">
              Review Integration Configuration &rarr;
            </Link>
          </CardContent>
        </Card>
      </div>

      <AlertBanner variant="info" title="Security Ingestion Boundary">
        Uploaded files and repository snapshots are never executed. Parsers run in an isolated
        worker environment with strict file size and resource boundaries.
      </AlertBanner>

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

      <DataTable
        columns={columns}
        rows={[]}
        emptyIcon={Database}
        emptyTitle="No data sources registered"
        emptyDescription="Document upload (/api/v1/sources/upload) and GitHub integration (/api/v1/sources/github/connect) become active in Phases 3 and 6."
      />
    </div>
  );
}
