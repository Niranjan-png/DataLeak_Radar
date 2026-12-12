import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

function buildSession(role = 'ANALYST') {
  return {
    accessToken: 'jwt-access-token',
    expiresInSeconds: 900,
    activeOrganizationId: '507f1f77bcf86cd799439011',
    user: {
      id: '507f1f77bcf86cd799439010',
      email: 'analyst@acme.example',
      name: 'Alice Analyst',
      isEmailVerified: false,
      lastLoginAt: null,
      createdAt: '2026-12-12T10:00:00.000Z',
    },
    organizations: [
      {
        organizationId: '507f1f77bcf86cd799439011',
        organizationName: 'Acme Security',
        organizationSlug: 'acme-security',
        role,
        status: 'ACTIVE',
      },
    ],
  };
}

describe('Findings Explorer and Finding Detail UI', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders Findings Explorer list, navigates to detail view, and updates triage status', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/findings');

    const findingId = '507f1f77bcf86cd799439088';
    const findingSummary = {
      id: findingId,
      organizationId: '507f1f77bcf86cd799439011',
      sourceId: '507f1f77bcf86cd799439055',
      sourceName: 'prod-env.txt',
      ruleId: 'CRED-AWS-ACCESS-KEY',
      ruleName: 'AWS Access Key ID',
      category: 'CREDENTIALS',
      severity: 'CRITICAL',
      confidence: 95,
      riskScore: 89,
      exposureClassification: 'DETECTED',
      status: 'OPEN',
      filePath: 'prod-env.txt',
      lineNumber: 3,
      redactedEvidence: 'AWS_ACCESS_KEY_ID=AKIA****MPLE',
      occurrenceCount: 1,
      firstDetectedAt: '2026-12-12T10:00:00.000Z',
      lastDetectedAt: '2026-12-12T10:00:00.000Z',
    };

    let findingDetail = {
      ...findingSummary,
      fingerprint: 'a'.repeat(64),
      riskBreakdown: {
        severityScore: 40,
        exposureContextScore: 14,
        confidenceScore: 24,
        impactScore: 15,
        rationale: [
          'Severity CRITICAL contributes 40/40 points.',
          'Category CREDENTIALS potential impact contributes 15/15 points.',
        ],
      },
      detectionExplanation: 'Detected an AWS IAM Access Key ID pattern.',
      remediationSuggestion: 'Revoke and rotate the exposed AWS access key in IAM.',
      scanHistory: [{ id: '507f1f77bcf86cd799439099', status: 'COMPLETED' }],
      activityHistory: [
        {
          action: 'DETECTED',
          newValue: 'OPEN',
          note: 'Detected during scan',
          createdAt: '2026-12-12T10:00:00.000Z',
        },
      ],
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession('ANALYST') }),
        };
      }
      if (target.endsWith('/health')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              status: 'healthy',
              dependencies: { mongodb: { status: 'up' }, redis: { status: 'up' } },
            },
          }),
        };
      }
      if (target.endsWith('/findings/summary')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              summary: {
                total: 1,
                bySeverity: { CRITICAL: 1 },
                byCategory: { CREDENTIALS: 1 },
                byStatus: { OPEN: 1 },
              },
            },
          }),
        };
      }
      if (target.endsWith(`/findings/${findingId}/status`) && init.method === 'PATCH') {
        const body = JSON.parse(init.body);
        findingDetail = { ...findingDetail, ...body };
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { finding: findingDetail } }),
        };
      }
      if (target.endsWith(`/findings/${findingId}`)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { finding: findingDetail } }),
        };
      }
      if (target.includes('/findings')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { findings: [findingSummary] } }),
        };
      }
      if (target.includes('/members')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { members: [] } }),
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      };
    });

    render(<App />);

    expect(await screen.findByText('89 / 100')).toBeInTheDocument();
    expect(screen.getByText('prod-env.txt:3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /9088/i }));

    expect(await screen.findByText('AWS_ACCESS_KEY_ID=AKIA****MPLE')).toBeInTheDocument();
    expect(screen.getByText('Explainable Risk Assessment Breakdown')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^status$/i), { target: { value: 'IN_PROGRESS' } });
    fireEvent.click(screen.getByRole('button', { name: /save update/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/findings/${findingId}/status`,
        expect.objectContaining({ method: 'PATCH' }),
      );
    });
  });
});
