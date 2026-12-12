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

describe('Phase 6 UI: GitHub Integration & Repository Selection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('honestly displays unconfigured state on Data Sources when GitHub OAuth env vars are unset', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/sources');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession() }),
        };
      }
      if (target.endsWith('/sources/github/status')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              configured: false,
              webhookConfigured: false,
              callbackUrl: 'http://localhost:4000/api/v1/sources/github/callback',
              requiredScopes: ['read:user', 'repo'],
              connected: false,
              connection: null,
              connectedRepositoriesCount: 0,
            },
          }),
        };
      }
      if (target.includes('/sources')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { sources: [] } }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
    });

    render(<App />);

    expect(await screen.findByText('Not Configured')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /connect github/i })).toBeDisabled();
  });

  it('lists authorized GitHub repositories in modal, attaches selected repo, and opens repository scan history', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/sources');

    let attachedSources = [];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession() }),
        };
      }
      if (target.endsWith('/sources/github/status')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              configured: true,
              webhookConfigured: true,
              callbackUrl: 'http://localhost:4000/api/v1/sources/github/callback',
              requiredScopes: ['read:user', 'repo'],
              connected: true,
              connection: { githubLogin: 'acme-secops', scopes: ['read:user', 'repo'] },
              connectedRepositoriesCount: attachedSources.length,
            },
          }),
        };
      }
      if (target.includes('/sources/github/repositories') && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              repositories: [
                {
                  repoId: 88001,
                  owner: 'acme',
                  repo: 'checkout-api',
                  fullName: 'acme/checkout-api',
                  defaultBranch: 'main',
                  private: true,
                  alreadyConnected: false,
                },
              ],
            },
          }),
        };
      }
      if (target.endsWith('/sources/github/repositories') && init.method === 'POST') {
        const added = {
          id: '507f1f77bcf86cd799439088',
          organizationId: '507f1f77bcf86cd799439011',
          name: 'acme/checkout-api',
          type: 'GITHUB',
          status: 'READY',
          github: {
            repoId: 88001,
            owner: 'acme',
            repo: 'checkout-api',
            fullName: 'acme/checkout-api',
            defaultBranch: 'main',
            private: true,
          },
          lastScannedAt: null,
          createdAt: '2026-12-12T10:10:00.000Z',
        };
        attachedSources = [added];
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: { sources: [added] } }),
        };
      }
      if (target.endsWith('/sources/507f1f77bcf86cd799439088/scans')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              scans: [
                {
                  id: '507f1f77bcf86cd799439091',
                  status: 'COMPLETED',
                  progress: 100,
                  findingsCount: 2,
                  durationMs: 420,
                  createdAt: '2026-12-12T10:15:00.000Z',
                },
              ],
            },
          }),
        };
      }
      if (target.includes('/sources') && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { sources: attachedSources } }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
    });

    render(<App />);

    expect(await screen.findByText('@acme-secops')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /select repositories/i }));

    expect(await screen.findByText('acme/checkout-api')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /add selected \(1\)/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/sources/github/repositories',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    expect(await screen.findByText(/branch:main/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /scan history for acme\/checkout-api/i }));
    expect(await screen.findByText('2 findings')).toBeInTheDocument();
  });
});
