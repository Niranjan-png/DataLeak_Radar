import {
  EXPOSURE_CLASSIFICATIONS,
  FINDING_STATUSES,
  PERMISSIONS,
  markFalsePositiveSchema,
} from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileWarning,
  FlagOff,
  History,
  ShieldCheck,
} from 'lucide-react';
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
  FormField,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  useFindingDetail,
  useMarkFalsePositive,
  useUpdateFindingStatus,
} from '../hooks/useFindings.js';
import { useOrganizationMembers } from '../hooks/useOrganizations.js';

function ScoreBar({ label, value, max }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-ink-secondary">{label}</span>
        <span className="tabular-nums font-medium text-ink-primary">
          {value} / {max}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
        <div className="h-full bg-accent-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function FindingDetailPage() {
  const { id } = useParams();
  const { activeOrganization, activeOrganizationId, activeRole, can } = useAuth();
  const { pushToast } = useToast();

  const canTriage = can(PERMISSIONS.FINDINGS_TRIAGE);
  const canAssign = can(PERMISSIONS.FINDINGS_ASSIGN);
  const canRemediate = can(PERMISSIONS.FINDINGS_REMEDIATE);
  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);

  const detailQuery = useFindingDetail(activeOrganizationId, id);
  const membersQuery = useOrganizationMembers(activeOrganizationId, canReadMembers && canAssign);
  const updateMutation = useUpdateFindingStatus(activeOrganizationId, id);
  const fpMutation = useMarkFalsePositive(activeOrganizationId, id);

  const finding = detailQuery.data?.finding;
  const members = membersQuery.data?.members ?? [];

  const [statusValue, setStatusValue] = useState('OPEN');
  const [classificationValue, setClassificationValue] = useState('DETECTED');
  const [assigneeValue, setAssigneeValue] = useState('');
  const [noteValue, setNoteValue] = useState('');
  const [fpModalOpen, setFpModalOpen] = useState(false);

  useEffect(() => {
    if (finding) {
      setStatusValue(finding.status);
      setClassificationValue(finding.exposureClassification);
      setAssigneeValue(finding.assignedToUserId ?? '');
    }
  }, [finding]);

  const {
    register: registerFp,
    handleSubmit: handleFpSubmit,
    reset: resetFp,
    formState: { errors: fpErrors, isSubmitting: fpSubmitting },
  } = useForm({
    resolver: zodResolver(markFalsePositiveSchema),
    defaultValues: { reason: '' },
  });

  const handleSaveTriage = async (e) => {
    e.preventDefault();
    if (!finding) return;
    try {
      const payload = {
        status: statusValue,
        ...(canTriage ? { exposureClassification: classificationValue } : {}),
        ...(canAssign ? { assignedToUserId: assigneeValue || null } : {}),
        ...(noteValue.trim() ? { note: noteValue.trim() } : {}),
      };
      await updateMutation.mutateAsync(payload);
      setNoteValue('');
      pushToast({
        variant: 'success',
        title: 'Finding updated',
        description: 'Status and triage changes saved to audit history.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Update failed',
        description: err.message,
      });
    }
  };

  const onSubmitFalsePositive = async (values) => {
    try {
      await fpMutation.mutateAsync(values.reason);
      setFpModalOpen(false);
      resetFp();
      pushToast({
        variant: 'info',
        title: 'Marked as false positive',
        description: 'Finding status updated and justification recorded.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Action failed',
        description: err.message,
      });
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (detailQuery.isError || !finding) {
    return (
      <div className="space-y-4">
        <Link
          to="/findings"
          className="inline-flex items-center gap-1.5 text-xs text-accent-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Findings Explorer
        </Link>
        <AlertBanner variant="error" title="Unable to load finding details">
          {detailQuery.error?.message ?? 'Finding not found'}
        </AlertBanner>
      </div>
    );
  }

  const availableStatuses =
    activeRole === 'DEVELOPER' ? ['OPEN', 'IN_PROGRESS', 'RESOLVED'] : FINDING_STATUSES;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Findings', to: '/findings' },
          { label: finding.id.slice(-8) },
        ]}
        title={finding.ruleName}
        description={`Rule ${finding.ruleId} • First detected ${new Date(finding.firstDetectedAt).toLocaleString()}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/findings">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            </Link>
            {canTriage && finding.status !== 'FALSE_POSITIVE' ? (
              <Button variant="outline" size="sm" onClick={() => setFpModalOpen(true)}>
                <FlagOff className="h-3.5 w-3.5" />
                Mark False Positive
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Top Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge value={finding.severity} />
        <Badge value={finding.category} />
        <Badge value={finding.status} />
        <Badge value={finding.exposureClassification} />
        <Badge tone="neutral">Risk {finding.riskScore}/100</Badge>
        <Badge tone="neutral">Confidence {finding.confidence}%</Badge>
        <Badge tone="neutral">{finding.occurrenceCount} occurrence(s)</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Redacted Evidence</CardTitle>
                <CardDescription>
                  Raw credentials and sensitive values are masked prior to database persistence.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="overflow-x-auto rounded-md border border-border-subtle bg-canvas p-3.5 font-mono text-xs text-ink-primary">
                {finding.redactedEvidence}
              </pre>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-ink-secondary">Source: </span>
                  <span className="font-medium text-ink-primary">
                    {finding.sourceName ?? finding.sourceId}
                  </span>
                </div>
                <div>
                  <span className="text-ink-secondary">Location: </span>
                  <code className="font-mono text-ink-primary">
                    {finding.filePath}
                    {finding.lineNumber ? `:${finding.lineNumber}` : ''}
                  </code>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {finding.detectionExplanation}
              </p>
              <p className="font-mono text-[11px] text-ink-muted">
                HMAC Fingerprint: {finding.fingerprint}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-accent-primary" />
                <div>
                  <CardTitle>Explainable Risk Assessment Breakdown</CardTitle>
                  <CardDescription>
                    Weighted score across severity, exposure context, confidence, and impact
                  </CardDescription>
                </div>
              </div>
              <span className="text-lg font-semibold tabular-nums text-ink-primary">
                {finding.riskScore} / 100
              </span>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <ScoreBar
                  label="Severity Weight"
                  value={finding.riskBreakdown?.severityScore ?? 0}
                  max={40}
                />
                <ScoreBar
                  label="Exposure Context"
                  value={finding.riskBreakdown?.exposureContextScore ?? 0}
                  max={20}
                />
                <ScoreBar
                  label="Detection Confidence"
                  value={finding.riskBreakdown?.confidenceScore ?? 0}
                  max={25}
                />
                <ScoreBar
                  label="Category Potential Impact"
                  value={finding.riskBreakdown?.impactScore ?? 0}
                  max={15}
                />
              </div>

              <div className="border-t border-border-subtle pt-3">
                <p className="mb-1.5 text-xs font-medium text-ink-primary">Scoring Rationale</p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                  {(finding.riskBreakdown?.rationale ?? []).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-severity-low" />
                <CardTitle>Remediation Guidance</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs leading-relaxed text-ink-primary">
                {finding.remediationSuggestion}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Triage, Related Incidents, Scan & Activity History */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Triage &amp; Remediation</CardTitle>
                <CardDescription>Active role: {activeRole}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {!canRemediate && !canTriage ? (
                <p className="text-xs text-ink-secondary">
                  Read-only access. Updating findings requires DEVELOPER (assigned), ANALYST, or
                  ADMIN permissions.
                </p>
              ) : (
                <form onSubmit={handleSaveTriage} className="space-y-3.5">
                  <FormField label="Status" htmlFor="finding-status">
                    <Select
                      id="finding-status"
                      value={statusValue}
                      onChange={(e) => setStatusValue(e.target.value)}
                    >
                      {availableStatuses.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  {canTriage ? (
                    <FormField label="Exposure Classification" htmlFor="finding-classification">
                      <Select
                        id="finding-classification"
                        value={classificationValue}
                        onChange={(e) => setClassificationValue(e.target.value)}
                      >
                        {EXPOSURE_CLASSIFICATIONS.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  ) : null}

                  {canAssign ? (
                    <FormField label="Assign Member" htmlFor="finding-assignee">
                      <Select
                        id="finding-assignee"
                        value={assigneeValue}
                        onChange={(e) => setAssigneeValue(e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.name} ({m.role})
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  ) : null}

                  <FormField label="Update Note (Optional)" htmlFor="finding-note">
                    <Textarea
                      id="finding-note"
                      rows={2}
                      value={noteValue}
                      onChange={(e) => setNoteValue(e.target.value)}
                      placeholder="Remediation steps or verification context..."
                    />
                  </FormField>

                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    loading={updateMutation.isPending}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Save Update
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-ink-secondary" />
                <CardTitle>Related Incidents</CardTitle>
              </div>
              <Badge tone="neutral">{finding.relatedIncidents?.length ?? 0}</Badge>
            </CardHeader>
            <CardContent>
              {finding.relatedIncidents?.length ? (
                <ul className="space-y-2 text-xs">
                  {finding.relatedIncidents.map((inc) => (
                    <li
                      key={inc.id}
                      className="flex items-center justify-between rounded border border-border-subtle bg-canvas px-2.5 py-2"
                    >
                      <Link
                        to={`/incidents/${inc.id}`}
                        className="truncate font-medium text-accent-primary hover:underline"
                      >
                        {inc.title}
                      </Link>
                      <Badge value={inc.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-secondary">
                  No incidents currently linked to this finding. Escalate via Incident Center when
                  confirmed.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-accent-secondary" />
                <CardTitle>Activity &amp; Scan History</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <p className="mb-1.5 font-medium text-ink-primary">
                  Scan Appearances ({finding.scanHistory?.length ?? 0})
                </p>
                <ul className="space-y-1 font-mono text-[11px] text-ink-secondary">
                  {(finding.scanHistory ?? []).slice(0, 5).map((s) => (
                    <li key={s.id}>
                      Scan {s.id.slice(-8)} {s.status ? `(${s.status})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-border-subtle pt-2.5">
                <p className="mb-1.5 font-medium text-ink-primary">Activity Timeline</p>
                <ul className="space-y-2">
                  {(finding.activityHistory ?? [])
                    .slice()
                    .reverse()
                    .slice(0, 8)
                    .map((entry, index) => (
                      <li
                        key={`${entry.action}-${index}`}
                        className="rounded border border-border-subtle bg-canvas px-2.5 py-1.5"
                      >
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium text-ink-primary">{entry.action}</span>
                          <span className="text-ink-muted">
                            {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : ''}
                          </span>
                        </div>
                        {entry.newValue ? (
                          <p className="text-[11px] text-ink-secondary">
                            {entry.previousValue ? `${entry.previousValue} → ` : ''}
                            {entry.newValue}
                          </p>
                        ) : null}
                        {entry.note ? (
                          <p className="mt-0.5 text-[11px] text-ink-muted">{entry.note}</p>
                        ) : null}
                      </li>
                    ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={fpModalOpen}
        onClose={() => setFpModalOpen(false)}
        title="Mark finding as false positive"
        description="Provide a clear verification justification for audit traceability."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setFpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="fp-form" size="sm" loading={fpSubmitting}>
              Confirm False Positive
            </Button>
          </>
        }
      >
        <form id="fp-form" onSubmit={handleFpSubmit(onSubmitFalsePositive)} className="space-y-3">
          <FormField
            label="Justification"
            htmlFor="fp-reason"
            error={fpErrors.reason?.message}
            required
          >
            <Textarea
              id="fp-reason"
              placeholder="Explain why this match is benign or non-sensitive..."
              hasError={Boolean(fpErrors.reason)}
              {...registerFp('reason')}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
