import {
  EXPOSURE_CLASSIFICATIONS,
  FINDING_CATEGORIES,
  FINDING_STATUSES,
  SEVERITY_LEVELS,
} from '@dataleak/shared';
import { Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import {
  AlertBanner,
  Badge,
  DataTable,
  Input,
  PageHeader,
  Select,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

export function FindingsPage() {
  const { activeOrganization } = useAuth();
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  const columns = [
    { key: 'findingId', label: 'Finding ID' },
    { key: 'category', label: 'Category' },
    { key: 'severity', label: 'Severity' },
    { key: 'riskScore', label: 'Risk Score' },
    { key: 'confidence', label: 'Confidence' },
    { key: 'source', label: 'Source' },
    { key: 'filePath', label: 'File Path' },
    { key: 'status', label: 'Status' },
    { key: 'firstDetected', label: 'First Detected' },
    { key: 'lastDetected', label: 'Last Detected' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Findings' },
        ]}
        title="Findings Explorer"
        description="Redacted sensitive-data detections, explainable risk intelligence, and triage workflows."
      />

      <AlertBanner variant="info" title="Redacted Evidence & HMAC Correlation Guarantee">
        Raw secrets are never exposed in Findings Explorer or persisted in ordinary records.
        Correlation uses server-side keyed HMAC fingerprints, and classifications strictly
        distinguish{' '}
        <span className="font-mono text-[11px] text-ink-primary">
          {EXPOSURE_CLASSIFICATIONS.join(' / ')}
        </span>
        .
      </AlertBanner>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rule ID, file path, or source..."
            aria-label="Search findings"
            className="h-8 w-64 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="h-8 w-36 text-xs"
          >
            <option value="ALL">All Severities</option>
            {SEVERITY_LEVELS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 w-40 text-xs"
          >
            <option value="ALL">All Categories</option>
            {FINDING_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-8 w-40 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {FINDING_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <span>Supported severity tiers:</span>
        {SEVERITY_LEVELS.map((lvl) => (
          <Badge key={lvl} value={lvl} />
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={[]}
        emptyIcon={ShieldAlert}
        emptyTitle="No findings detected yet"
        emptyDescription="The modular detection engine (regex, entropy, checksum, contextual validation, and risk scoring) populates redacted findings in Phase 4."
      />
    </div>
  );
}
