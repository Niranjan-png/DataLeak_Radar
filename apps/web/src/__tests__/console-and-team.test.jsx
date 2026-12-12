import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

function buildSessionResponse(role = 'ADMIN') {
  return {
    accessToken: 'jwt-access-token',
    expiresInSeconds: 900,
    activeOrganizationId: '507f1f77bcf86cd799439011',
    user: {
      id: '507f1f77bcf86cd799439010',
      email: 'member@acme.example',
      name: 'Org Member',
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

describe('Authenticated console shell, Team Management, Settings & RBAC', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('restores session via CSRF cookie, displays all 9 navigation routes, and issues an invitation as ADMIN', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/team');

    const members = [
      {
        id: '507f1f77bcf86cd799439020',
        organizationId: '507f1f77bcf86cd799439011',
        userId: '507f1f77bcf86cd799439010',
        name: 'Org Member',
        email: 'member@acme.example',
        role: 'ADMIN',
        status: 'ACTIVE',
        joinedAt: '2026-12-12T10:00:00.000Z',
      },
    ];
    const invitations = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSessionResponse('ADMIN') }),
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
              service: 'dataleak-radar-api',
              dependencies: {
                mongodb: { status: 'up', latencyMs: 2 },
                redis: { status: 'up', latencyMs: 1 },
              },
            },
          }),
        };
      }
      if (target.endsWith('/members') && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { members } }),
        };
      }
      if (target.endsWith('/invitations') && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { invitations } }),
        };
      }
      if (target.endsWith('/invitations') && init.method === 'POST') {
        const body = JSON.parse(init.body);
        const created = {
          id: '507f1f77bcf86cd799439030',
          organizationId: '507f1f77bcf86cd799439011',
          email: body.email,
          role: body.role,
          status: 'PENDING',
          invitedByUserId: '507f1f77bcf86cd799439010',
          expiresAt: '2026-12-15T10:00:00.000Z',
          createdAt: '2026-12-12T10:00:00.000Z',
        };
        invitations.push(created);
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: {
              invitation: created,
              invitationToken: 'issued_demo_invite_token_abcdef1234567890',
            },
          }),
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      };
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Team Management' })).toBeInTheDocument();

    // All 9 core console routes are rendered in the sidebar
    for (const label of [
      'Overview',
      'Data Sources',
      'Scan Center',
      'Findings',
      'Incident Center',
      'Analytics',
      'Audit Logs',
      'Team Management',
      'Settings',
    ]) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }

    expect(await screen.findByText('member@acme.example')).toBeInTheDocument();

    // Open Invite Member modal and issue an ANALYST invitation
    fireEvent.click(screen.getByRole('button', { name: /invite member/i }));
    fireEvent.input(screen.getByLabelText(/recipient email/i), {
      target: { value: 'new-analyst@acme.example' },
    });
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));

    expect(
      await screen.findByText('issued_demo_invite_token_abcdef1234567890'),
    ).toBeInTheDocument();
  });

  it('enforces VIEWER RBAC boundaries on Team Management without requesting admin roster APIs', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/team');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSessionResponse('VIEWER') }),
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
              service: 'dataleak-radar-api',
              dependencies: { mongodb: { status: 'up' }, redis: { status: 'up' } },
            },
          }),
        };
      }
      return {
        ok: false,
        status: 403,
        json: async () => ({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }),
      };
    });

    render(<App />);

    expect(await screen.findByText(/restricted roster view/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /invite member/i })).toBeDisabled();

    const calledUrls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.endsWith('/members'))).toBe(false);
    expect(calledUrls.some((u) => u.endsWith('/invitations'))).toBe(false);
  });

  it('loads and updates organization settings as ADMIN on /settings', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/settings');

    let orgRecord = {
      id: '507f1f77bcf86cd799439011',
      name: 'Acme Security',
      slug: 'acme-security',
      description: 'Initial workspace',
      role: 'ADMIN',
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSessionResponse('ADMIN') }),
        };
      }
      if (target.endsWith('/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSessionResponse('ADMIN') }),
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
              service: 'dataleak-radar-api',
              dependencies: { mongodb: { status: 'up' }, redis: { status: 'up' } },
            },
          }),
        };
      }
      if (target.endsWith(`/organizations/${orgRecord.id}`) && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { organization: orgRecord } }),
        };
      }
      if (target.endsWith(`/organizations/${orgRecord.id}`) && init.method === 'PATCH') {
        const body = JSON.parse(init.body);
        orgRecord = { ...orgRecord, ...body };
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { organization: orgRecord } }),
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      };
    });

    render(<App />);

    const nameInput = await screen.findByLabelText(/organization name/i);
    await waitFor(() => expect(nameInput).toHaveValue('Acme Security'));

    fireEvent.input(nameInput, { target: { value: 'Acme Security Ops' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/organizations/${orgRecord.id}`,
        expect.objectContaining({ method: 'PATCH' }),
      );
    });
  });
});
