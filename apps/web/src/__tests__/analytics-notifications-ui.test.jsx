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

function buildSession(role = 'ADMIN') {
  return {
    accessToken: 'jwt-access-token',
    expiresInSeconds: 900,
    activeOrganizationId: '507f1f77bcf86cd799439011',
    user: {
      id: '507f1f77bcf86cd799439010',
      email: 'admin@acme.example',
      name: 'Alice Admin',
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

describe('Phase 7 UI: Analytics, Real-Time Notification Center & Audit Logs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders live Analytics metrics, charts, Top Exposed Sources, and Notification Center interactions', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/analytics');

    let unreadState = false;

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession() }),
        };
      }
      if (target.endsWith('/analytics/overview')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              overview: {
                scans: { total: 12, completed: 10, failed: 1 },
                findings: { total: 24, resolved: 6, critical: 3, high: 5, remediationRatePct: 25 },
                incidents: { total: 4, open: 2, resolved: 2 },
                averageRemediationHours: 4.5,
                topSources: [
                  {
                    sourceId: 'src-1',
                    sourceName: 'acme/billing-repo',
                    sourceType: 'GITHUB',
                    findingsCount: 14,
                    criticalCount: 2,
                    avgRiskScore: 84,
                  },
                ],
                recentEvents: [],
              },
            },
          }),
        };
      }
      if (target.includes('/analytics/trends')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              days: 14,
              series: [
                {
                  date: '2026-12-12',
                  label: 'Dec 12',
                  findingsDetected: 6,
                  findingsResolved: 2,
                  avgRiskScore: 76,
                },
              ],
            },
          }),
        };
      }
      if (target.endsWith('/analytics/categories')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              categories: [
                { category: 'CREDENTIALS', count: 14, openCount: 10, avgRiskScore: 85 },
                { category: 'PII', count: 6, openCount: 4, avgRiskScore: 60 },
              ],
            },
          }),
        };
      }
      if (target.endsWith('/analytics/severity')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              severities: [
                { severity: 'CRITICAL', count: 3, openCount: 2 },
                { severity: 'HIGH', count: 5, openCount: 4 },
              ],
            },
          }),
        };
      }
      if (target.endsWith('/notifications/n-1/read') && init.method === 'PATCH') {
        unreadState = true;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              notification: { id: 'n-1', isRead: true },
              unreadCount: 0,
            },
          }),
        };
      }
      if (target.includes('/notifications')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              unreadCount: unreadState ? 0 : 1,
              notifications: [
                {
                  id: 'n-1',
                  type: 'CRITICAL_FINDINGS_DETECTED',
                  severity: 'CRITICAL',
                  title: 'Critical sensitive-data findings detected',
                  message: 'Scan flagged 2 critical keys.',
                  entityType: 'ScanJob',
                  entityId: 'scan-1',
                  isRead: unreadState,
                  createdAt: '2026-12-12T10:30:00.000Z',
                },
              ],
            },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
    });

    render(<App />);

    expect(await screen.findByText('acme/billing-repo')).toBeInTheDocument();
    expect(screen.getByText('4.5 hrs')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/analytics time window/i), { target: { value: '30' } });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/v1/analytics/trends?days=30', expect.anything());
    });

    // Open Notification Center and mark notification read
    expect(screen.getByLabelText('1 unread notifications')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /notification center/i }));
    expect(
      await screen.findByText('Critical sensitive-data findings detected'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^mark read$/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/notifications/n-1/read',
        expect.objectContaining({ method: 'PATCH' }),
      );
    });
  });

  it('loads and filters organization audit logs on /audit-logs', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/audit-logs');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession() }),
        };
      }
      if (target.includes('/audit-logs')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              auditLogs: [
                {
                  id: 'log-1',
                  actor: { name: 'Alice Admin', email: 'admin@acme.example' },
                  actorRole: 'ADMIN',
                  action: 'INCIDENT_CREATED',
                  targetType: 'Incident',
                  targetId: 'inc12345678',
                  outcome: 'SUCCESS',
                  requestId: 'req-abc-123',
                  createdAt: '2026-12-12T10:35:00.000Z',
                },
              ],
            },
            meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
    });

    render(<App />);

    expect(await screen.findByText('INCIDENT_CREATED')).toBeInTheDocument();
    expect(screen.getByText('Alice Admin')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/filter by outcome/i), {
      target: { value: 'DENIED' },
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/audit-logs?page=1&limit=20&outcome=DENIED'),
        expect.anything(),
      );
    });
  });
});
