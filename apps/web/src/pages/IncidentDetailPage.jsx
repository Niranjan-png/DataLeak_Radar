import {
  INCIDENT_NOTE_TYPES,
  INCIDENT_STATUSES,
  PERMISSIONS,
  addIncidentNoteSchema,
} from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, History, Link2, MessageSquarePlus, Unlink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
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
  FormField,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFindings } from '../hooks/useFindings.js';
import { useAddIncidentNote, useIncidentDetail, useUpdateIncident } from '../hooks/useIncidents.js';
import { useOrganizationMembers } from '../hooks/useOrganizations.js';

export function IncidentDetailPage() {
  const { id } = useParams();
  const { activeOrganization, activeOrganizationId, activeRole, can } = useAuth();
  const { pushToast } = useToast();

  const canManage = can(PERMISSIONS.INCIDENTS_MANAGE);
  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);
  const canReadFindings = can(PERMISSIONS.FINDINGS_READ);

  const detailQuery = useIncidentDetail(activeOrganizationId, id);
  const membersQuery = useOrganizationMembers(activeOrganizationId, canManage && canReadMembers);
  const findingsQuery = useFindings(
    activeOrganizationId,
    { limit: 50 },
    canManage && canReadFindings,
  );
  const updateMutation = useUpdateIncident(activeOrganizationId, id);
  const noteMutation = useAddIncidentNote(activeOrganizationId, id);

  const incident = detailQuery.data?.incident;
  const analysts = (membersQuery.data?.members ?? []).filter(
    (m) => m.role === 'ADMIN' || m.role === 'ANALYST',
  );

  const [statusValue, setStatusValue] = useState('OPEN');
  const [assigneeValue, setAssigneeValue] = useState('');
  const [remediationSummary, setRemediationSummary] = useState('');
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [findingIdsToAdd, setFindingIdsToAdd] = useState([]);

  useEffect(() => {
    if (incident) {
      setStatusValue(incident.status);
      setAssigneeValue(incident.assignedToUserId ?? '');
      setRemediationSummary(incident.remediationSummary ?? '');
    }
  }, [incident]);

  const {
    register: registerNote,
    handleSubmit: handleNoteSubmit,
    reset: resetNote,
    formState: { errors: noteErrors, isSubmitting: noteSubmitting },
  } = useForm({
    resolver: zodResolver(addIncidentNoteSchema),
    defaultValues: { noteType: 'INVESTIGATION', content: '' },
  });

  const handleSaveIncident = async (e) => {
    e.preventDefault();
    try {
      await updateMutation.mutateAsync({
        status: statusValue,
        assignedToUserId: assigneeValue || null,
        remediationSummary: remediationSummary.trim() || null,
      });
      pushToast({
        variant: 'success',
        title: 'Incident updated',
        description: 'Status, assignment, and remediation summary saved.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Update rejected',
        description: err.message,
      });
    }
  };

  const onSubmitNote = async (values) => {
    try {
      await noteMutation.mutateAsync(values);
      resetNote({ noteType: values.noteType, content: '' });
      pushToast({
        variant: 'success',
        title: `${values.noteType === 'REMEDIATION' ? 'Remediation' : 'Investigation'} note added`,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Unable to add note',
        description: err.message,
      });
    }
  };

  const handleLinkFindings = async () => {
    if (findingIdsToAdd.length === 0) return;
    try {
      await updateMutation.mutateAsync({ addFindingIds: findingIdsToAdd });
      setFindingIdsToAdd([]);
      setLinkModalOpen(false);
      pushToast({ variant: 'success', title: 'Findings linked to incident' });
    } catch (err) {
      pushToast({ variant: 'error', title: 'Link failed', description: err.message });
    }
  };

  const handleUnlinkFinding = async (findingId) => {
    try {
      await updateMutation.mutateAsync({ removeFindingIds: [findingId] });
      pushToast({ variant: 'info', title: 'Finding unlinked from incident' });
    } catch (err) {
      pushToast({ variant: 'error', title: 'Unlink failed', description: err.message });
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (detailQuery.isError || !incident) {
    return (
      <div className="space-y-4">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-xs text-accent-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Incident Center
        </Link>
        <AlertBanner variant="error" title="Unable to load incident">
          {detailQuery.error?.message ?? 'Incident not found'}
        </AlertBanner>
      </div>
    );
  }

  const linkedIdsSet = new Set((incident.findings ?? []).map((f) => f.id));
  const linkableFindings = (findingsQuery.data?.findings ?? []).filter(
    (f) => !linkedIdsSet.has(f.id),
  );

  const linkedFindingsColumns = [
    {
      key: 'id',
      label: 'Finding',
      render: (row) => (
        <Link
          to={`/findings/${row.id}`}
          className="font-mono text-xs text-accent-primary hover:underline"
        >
          {row.ruleName}
        </Link>
      ),
    },
    { key: 'severity', label: 'Severity', render: (row) => <Badge value={row.severity} /> },
    { key: 'status', label: 'Status', render: (row) => <Badge value={row.status} /> },
    {
      key: 'filePath',
      label: 'Location',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {row.filePath}
          {row.lineNumber ? `:${row.lineNumber}` : ''}
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (row) => (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleUnlinkFinding(row.id)}
                className="text-ink-secondary hover:text-severity-critical"
              >
                <Unlink className="h-3.5 w-3.5" />
                Unlink
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Incident Center', to: '/incidents' },
          { label: incident.id.slice(-8) },
        ]}
        title={incident.title}
        description={`Created ${new Date(incident.createdAt).toLocaleString()} • Assigned: ${incident.assignedTo?.name ?? 'Unassigned'}`}
        actions={
          <Link to="/incidents">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge value={incident.severity} />
        <Badge value={incident.status} />
        <Badge tone="neutral">{incident.findingsCount} Linked Finding(s)</Badge>
        <Badge tone="neutral">{incident.notesCount} Note(s)</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Incident Scope &amp; Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="leading-relaxed text-ink-primary">{incident.description}</p>
              {incident.remediationSummary ? (
                <div className="rounded-md border border-border-subtle bg-canvas p-3">
                  <p className="mb-1 font-semibold text-ink-primary">Remediation Summary</p>
                  <p className="text-ink-secondary">{incident.remediationSummary}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink-primary">Linked Findings</h2>
                <p className="text-xs text-ink-secondary">
                  Redacted exposures escalated into this incident
                </p>
              </div>
              {canManage ? (
                <Button size="sm" variant="secondary" onClick={() => setLinkModalOpen(true)}>
                  <Link2 className="h-3.5 w-3.5" />
                  Link Findings
                </Button>
              ) : null}
            </div>
            <DataTable
              columns={linkedFindingsColumns}
              rows={incident.findings ?? []}
              getRowKey={(row) => row.id}
              emptyTitle="No linked findings"
              emptyDescription="Associate redacted findings to coordinate remediation within this incident."
            />
          </section>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-accent-primary" />
                <div>
                  <CardTitle>Investigation &amp; Remediation Notes</CardTitle>
                  <CardDescription>Timestamped analyst log</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {canManage ? (
                <form
                  onSubmit={handleNoteSubmit(onSubmitNote)}
                  className="space-y-3 border-b border-border-subtle pb-4"
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField label="Note Type" htmlFor="note-type">
                      <Select id="note-type" {...registerNote('noteType')}>
                        {INCIDENT_NOTE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </div>
                  <FormField
                    label="Note Content"
                    htmlFor="note-content"
                    error={noteErrors.content?.message}
                    required
                  >
                    <Textarea
                      id="note-content"
                      rows={2}
                      placeholder="Record triage verification, credential rotation confirmation, or containment progress..."
                      hasError={Boolean(noteErrors.content)}
                      {...registerNote('content')}
                    />
                  </FormField>
                  <Button type="submit" size="sm" loading={noteSubmitting}>
                    Add Note
                  </Button>
                </form>
              ) : null}

              {(incident.notes ?? []).length === 0 ? (
                <p className="text-xs text-ink-secondary">
                  No investigation or remediation notes yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {incident.notes
                    .slice()
                    .reverse()
                    .map((n) => (
                      <li
                        key={n.id}
                        className="rounded-md border border-border-subtle bg-canvas p-3 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge value={n.noteType} />
                            <span className="font-medium text-ink-primary">
                              {n.author?.name ?? 'Analyst'}
                            </span>
                          </div>
                          <span className="text-[11px] text-ink-muted">
                            {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                          </span>
                        </div>
                        <p className="leading-relaxed text-ink-secondary">{n.content}</p>
                      </li>
                    ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Management & Timeline */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Incident Controls</CardTitle>
                <CardDescription>Active role: {activeRole}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {!canManage ? (
                <p className="text-xs text-ink-secondary">
                  Updating incident status, analyst assignment, and remediation requires ANALYST or
                  ADMIN permissions.
                </p>
              ) : (
                <form onSubmit={handleSaveIncident} className="space-y-3.5">
                  <FormField
                    label="Status"
                    htmlFor="inc-detail-status"
                    hint={
                      incident.status === 'CLOSED' && activeRole !== 'ADMIN'
                        ? 'Reopening a CLOSED incident requires ADMIN permission.'
                        : undefined
                    }
                  >
                    <Select
                      id="inc-detail-status"
                      value={statusValue}
                      onChange={(e) => setStatusValue(e.target.value)}
                    >
                      {INCIDENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField label="Assigned Analyst" htmlFor="inc-detail-assignee">
                    <Select
                      id="inc-detail-assignee"
                      value={assigneeValue}
                      onChange={(e) => setAssigneeValue(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {analysts.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.name} ({m.role})
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField label="Remediation Summary" htmlFor="inc-detail-remediation">
                    <Textarea
                      id="inc-detail-remediation"
                      rows={3}
                      value={remediationSummary}
                      onChange={(e) => setRemediationSummary(e.target.value)}
                      placeholder="Summarize remediation actions taken..."
                    />
                  </FormField>

                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    loading={updateMutation.isPending}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Update Incident
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-accent-secondary" />
                <CardTitle>Incident Timeline</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs">
                {(incident.timeline ?? [])
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <li
                      key={`${entry.action}-${idx}`}
                      className="rounded border border-border-subtle bg-canvas px-2.5 py-2"
                    >
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium text-ink-primary">{entry.action}</span>
                        <span className="text-ink-muted">
                          {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">{entry.summary}</p>
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Link findings to incident"
        description="Select additional findings from this organization."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setLinkModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={findingIdsToAdd.length === 0}
              loading={updateMutation.isPending}
              onClick={handleLinkFindings}
            >
              Link Selected ({findingIdsToAdd.length})
            </Button>
          </>
        }
      >
        {linkableFindings.length === 0 ? (
          <p className="text-xs text-ink-secondary">No additional unlinked findings available.</p>
        ) : (
          <ul className="max-h-60 space-y-1.5 overflow-y-auto">
            {linkableFindings.map((f) => (
              <li key={f.id}>
                <label className="flex cursor-pointer items-center justify-between rounded border border-border-subtle bg-canvas px-3 py-2 text-xs hover:bg-elevated">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={findingIdsToAdd.includes(f.id)}
                      onChange={() =>
                        setFindingIdsToAdd((prev) =>
                          prev.includes(f.id) ? prev.filter((x) => x !== f.id) : [...prev, f.id],
                        )
                      }
                    />
                    <span className="text-ink-primary">
                      {f.ruleName} ({f.filePath})
                    </span>
                  </span>
                  <Badge value={f.severity} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
