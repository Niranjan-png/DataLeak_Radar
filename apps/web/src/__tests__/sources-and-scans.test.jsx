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

describe('Data Sources and Scan Center live UI integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('lists uploaded sources and starts a scan from Data Sources', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/sources');

    const sources = [
      {
        id: '507f1f77bcf86cd799439055',
        organizationId: '507f1f77bcf86cd799439011',
        name: 'prod-env.txt',
        type: 'DOCUMENT',
        status: 'READY',
        document: {
          originalName: 'prod-env.txt',
          sanitizedName: 'prod-env.txt',
          extension: '.txt',
          mimeType: 'text/plain',
          sizeBytes: 2048,
          sha256: 'abcdef1234567890abcdef1234567890',
        },
        lastScannedAt: null,
        createdAt: '2026-12-12T10:00:00.000Z',
      },
    ];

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
      if (target.includes('/sources') && (init.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { sources } }),
        };
      }
      if (target.endsWith('/scans') && init.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: {
              scan: {
                id: '507f1f77bcf86cd799439099',
                organizationId: '507f1f77bcf86cd799439011',
                sourceIds: ['507f1f77bcf86cd799439055'],
                status: 'QUEUED',
                progress: 0,
                currentStage: 'QUEUED',
                stats: { sourcesTotal: 1, sourcesProcessed: 0, totalLines: 0, totalSegments: 0 },
                createdAt: '2026-12-12T10:05:00.000Z',
              },
            },
          }),
        };
      }
      if (target.includes('/scans')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { scans: [] } }),
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      };
    });

    render(<App />);

    expect(await screen.findByText('prod-env.txt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^scan$/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/scans',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('displays scan jobs in Scan Center and cancels a queued job', async () => {
    document.cookie = 'dlr_csrf_token=csrf-test-token; path=/';
    window.history.pushState({}, '', '/scans');

    const scans = [
      {
        id: '507f1f77bcf86cd799439099',
        organizationId: '507f1f77bcf86cd799439011',
        sourceIds: ['507f1f77bcf86cd799439055'],
        status: 'QUEUED',
        progress: 0,
        currentStage: 'QUEUED',
        stats: { sourcesTotal: 1, sourcesProcessed: 0, totalLines: 0, totalSegments: 0 },
        sourceResults: [],
        createdAt: '2026-12-12T10:05:00.000Z',
      },
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: buildSession('ADMIN') }),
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
      if (target.endsWith('/scans/507f1f77bcf86cd799439099/cancel') && init.method === 'POST') {
        scans[0].status = 'CANCELLED';
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { scan: scans[0] } }),
        };
      }
      if (target.includes('/scans')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { scans } }),
        };
      }
      if (target.includes('/sources')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { sources: [] } }),
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }),
      };
    });

    render(<App />);

    expect(await screen.findByText('99439099')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/scans/507f1f77bcf86cd799439099/cancel',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
