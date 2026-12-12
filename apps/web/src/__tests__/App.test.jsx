import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

describe('DataLeak Radar Web Foundation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders application shell, shared RBAC roles, and live health telemetry', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          status: 'healthy',
          service: 'dataleak-radar-api',
          timestamp: '2026-12-12T17:00:00.000Z',
          dependencies: {
            mongodb: { status: 'up', latencyMs: 4 },
            redis: { status: 'up', latencyMs: 2 },
          },
        },
      }),
    });

    render(<App />);

    expect(screen.getByText('DataLeak Radar')).toBeInTheDocument();
    expect(screen.getByText('ADMIN')).toBeInTheDocument();
    expect(screen.getByText('ANALYST')).toBeInTheDocument();
    expect(screen.getByText('DEVELOPER')).toBeInTheDocument();
    expect(screen.getByText('VIEWER')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Connected (dataleak-radar-api)')).toBeInTheDocument();
      expect(screen.getByText('Connected (4 ms)')).toBeInTheDocument();
      expect(screen.getByText('Connected (2 ms)')).toBeInTheDocument();
    });
  });
});
