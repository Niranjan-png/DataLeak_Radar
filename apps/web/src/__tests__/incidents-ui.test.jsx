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

describe('Incident Center and Incident Detail UI', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('lists incidents, opens detail view, and adds an investigation note', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/incidents');

    const incidentId = '507f1f77bcf86cd799439077';
    const summaryRecord = {
      id: incidentId,
      organizationId: '507f1f77bcf86cd799439011',
      title: 'Exposed Production Stripe Key',
      description: 'Detected live Stripe key inside payment config.',
      severity: 'CRITICAL',
      status: 'OPEN',
      findingsCount: 1,
      assignedTo: { id: '507f1f77bcf86cd799439010', name: 'Alice Analyst' },
      notesCount: 0,
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z',
    };

    let detailRecord = {
      ...summaryRecord,
      assignedToUserId: '507f1f77bcf86cd799439010',
      remediationSummary: null,
      findings: [],
      notes: [],
      timeline: [
        {
          action: 'INCIDENT_CREATED',
          summary: 'Incident created (CRITICAL).',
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
      if (target.endsWith(`/incidents/${incidentId}/notes`) && init.method === 'POST') {
        const body = JSON.parse(init.body);
        detailRecord = {
          ...detailRecord,
          notes: [
            {
              id: 'note-1',
              noteType: body.noteType,
              content: body.content,
              author: { id: '507f1f77bcf86cd799439010', name: 'Alice Analyst' },
              createdAt: '2026-12-12T10:05:00.000Z',
            },
          ],
        };
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: { incident: detailRecord } }),
        };
      }
      if (target.endsWith(`/incidents/${incidentId}`)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { incident: detailRecord } }),
        };
      }
      if (target.includes('/incidents')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { incidents: [summaryRecord] } }),
        };
      }
      if (target.includes('/findings')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { findings: [] } }),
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

    expect(await screen.findByText('Exposed Production Stripe Key')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Exposed Production Stripe Key' }));

    expect(await screen.findByText('Incident Scope & Description')).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText(/note content/i), {
      target: { value: 'Rotated Stripe secret key and purged old config artifact.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/incidents/${incidentId}/notes`,
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
