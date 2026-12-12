import {
  INCIDENT_STATUSES,
  PERMISSIONS,
  SEVERITY_LEVELS,
  createIncidentSchema,
} from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { ExternalLink, FileWarning, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  AlertBanner,
  Badge,
  Button,
  DataTable,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFindings } from '../hooks/useFindings.js';
import { useCreateIncident, useIncidents } from '../hooks/useIncidents.js';
import { useOrganizationMembers } from '../hooks/useOrganizations.js';

export function IncidentCenterPage() {
  const { activeOrganization, activeOrganizationId, can } = useAuth();
  const { pushToast } = useToast();

  const canReadIncidents = can(PERMISSIONS.INCIDENTS_READ);
  const canCreateIncident = can(PERMISSIONS.INCIDENTS_CREATE);
  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);
  const canReadFindings = can(PERMISSIONS.FINDINGS_READ);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedFindingIds, setSelectedFindingIds] = useState([]);
  const [createError, setCreateError] = useState('');

  const incidentsQuery = useIncidents(
    activeOrganizationId,
    { status: statusFilter, search: search.trim() || undefined },
    canReadIncidents,
  );
  const membersQuery = useOrganizationMembers(
    activeOrganizationId,
    canCreateIncident && canReadMembers,
  );
  const findingsQuery = useFindings(
    activeOrganizationId,
    { limit: 50 },
    canCreateIncident && canReadFindings,
  );
  const createMutation = useCreateIncident(activeOrganizationId);

  const incidents = incidentsQuery.data?.incidents ?? [];
  const analystMembers = (membersQuery.data?.members ?? []).filter(
    (m) => m.role === 'ADMIN' || m.role === 'ANALYST',
  );
  const availableFindings = findingsQuery.data?.findings ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createIncidentSchema),
    defaultValues: {
      title: '',
      description: '',
      severity: 'HIGH',
      assignedToUserId: '',
    },
  });

  const toggleFinding = (findingId) => {
    setSelectedFindingIds((prev) =>
      prev.includes(findingId) ? prev.filter((id) => id !== findingId) : [...prev, findingId],
    );
  };

  const onSubmitCreate = async (values) => {
    setCreateError('');
    try {
      await createMutation.mutateAsync({
        title: values.title,
        description: values.description,
        severity: values.severity,
        assignedToUserId: values.assignedToUserId || null,
        ...(selectedFindingIds.length > 0 ? { findingIds: selectedFindingIds } : {}),
      });
      pushToast({
        variant: 'success',
        title: 'Incident created',
        description: 'Investigation workflow initialized and recorded in audit logs.',
      });
      reset();
      setSelectedFindingIds([]);
      setCreateOpen(false);
    } catch (err) {
      setCreateError(err.message ?? 'Unable to create incident');
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Incident ID',
      render: (row) => (
        <Link
          to={`/incidents/${row.id}`}
          className="inline-flex items-center gap-1 font-mono text-xs font-medium text-accent-primary hover:underline"
        >
          {row.id.slice(-8)}
          <ExternalLink className="h-3 w-3" />
        </Link>
      ),
    },
    {
      key: 'title',
      label: 'Title',
      render: (row) => (
        <Link to={`/incidents/${row.id}`} className="font-medium text-ink-primary hover:underline">
          {row.title}
        </Link>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <Badge value={row.severity} />,
    },
    {
      key: 'findingsCount',
      label: 'Linked Findings',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
    },
    {
      key: 'assignedTo',
      label: 'Assigned Analyst',
      cellClassName: 'text-xs text-ink-secondary',
      render: (row) => row.assignedTo?.name ?? 'Unassigned',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'updatedAt',
      label: 'Last Updated',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => new Date(row.updatedAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Incident Center' },
        ]}
        title="Incident Center"
        description="Coordinate exposure investigations, link validated findings, assign analysts, and track remediation."
        actions={
          <Button
            size="sm"
            disabled={!canCreateIncident}
            title={
              canCreateIncident
                ? 'Create a new security incident'
                : 'Requires ADMIN or ANALYST role'
            }
            onClick={() => {
              setCreateError('');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Create Incident
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={statusFilter === 'ALL' ? 'secondary' : 'ghost'}
            onClick={() => setStatusFilter('ALL')}
          >
            All
          </Button>
          {INCIDENT_STATUSES.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'secondary' : 'ghost'}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </Button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incidents..."
            aria-label="Search incidents"
            className="h-8 w-52 pl-8 text-xs"
          />
        </div>
      </div>

      {incidentsQuery.isError ? (
        <AlertBanner variant="error" title="Failed to load incidents">
          {incidentsQuery.error.message}
        </AlertBanner>
      ) : (
        <DataTable
          columns={columns}
          rows={incidents}
          getRowKey={(row) => row.id}
          loading={incidentsQuery.isLoading}
          emptyIcon={FileWarning}
          emptyTitle="No security incidents logged"
          emptyDescription="Create an incident to investigate verified exposures, assign analysts, and record remediation notes."
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create security incident"
        description="Escalate verified exposures and coordinate analyst investigation."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-incident-form" size="sm" loading={isSubmitting}>
              <Plus className="h-3.5 w-3.5" />
              Create Incident
            </Button>
          </>
        }
      >
        {createError ? (
          <AlertBanner variant="error" title="Creation failed" className="mb-4">
            {createError}
          </AlertBanner>
        ) : null}

        <form
          id="create-incident-form"
          onSubmit={handleSubmit(onSubmitCreate)}
          className="space-y-4"
          noValidate
        >
          <FormField
            label="Incident Title"
            htmlFor="inc-title"
            error={errors.title?.message}
            required
          >
            <Input
              id="inc-title"
              placeholder="Exposed AWS IAM key in production configuration"
              hasError={Boolean(errors.title)}
              {...register('title')}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Severity"
              htmlFor="inc-severity"
              error={errors.severity?.message}
              required
            >
              <Select id="inc-severity" {...register('severity')}>
                {SEVERITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Assign Analyst (Optional)" htmlFor="inc-assignee">
              <Select id="inc-assignee" {...register('assignedToUserId')}>
                <option value="">Unassigned</option>
                {analystMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField
            label="Investigation Summary / Scope"
            htmlFor="inc-desc"
            error={errors.description?.message}
            required
          >
            <Textarea
              id="inc-desc"
              rows={3}
              placeholder="Describe scope, affected assets, and initial verification context..."
              hasError={Boolean(errors.description)}
              {...register('description')}
            />
          </FormField>

          {availableFindings.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-ink-secondary">
                Link Findings ({selectedFindingIds.length} selected)
              </p>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-border-subtle bg-canvas p-2">
                {availableFindings.map((f) => (
                  <li key={f.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-elevated">
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedFindingIds.includes(f.id)}
                          onChange={() => toggleFinding(f.id)}
                        />
                        <span className="truncate text-ink-primary">
                          {f.ruleName} ({f.filePath})
                        </span>
                      </span>
                      <Badge value={f.severity} />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
