import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

describe('Authentication and protected route flows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('redirects unauthenticated visitors from /overview to /login and validates login inputs', async () => {
    window.history.pushState({}, '', '/overview');

    render(<App />);

    expect(await screen.findByText('Sign in to your console')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/must be a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
  });

  it('logs in via POST /api/v1/auth/login and navigates to Overview', async () => {
    window.history.pushState({}, '', '/login');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.endsWith('/auth/login')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              accessToken: 'header.payload.signature',
              expiresInSeconds: 900,
              activeOrganizationId: '507f1f77bcf86cd799439011',
              user: {
                id: '507f1f77bcf86cd799439010',
                email: 'alice@acme.example',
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
                  role: 'ADMIN',
                  status: 'ACTIVE',
                },
              ],
            },
          }),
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
      if (target.endsWith('/members')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              members: [
                {
                  id: '507f1f77bcf86cd799439020',
                  organizationId: '507f1f77bcf86cd799439011',
                  userId: '507f1f77bcf86cd799439010',
                  name: 'Alice Admin',
                  email: 'alice@acme.example',
                  role: 'ADMIN',
                  status: 'ACTIVE',
                  joinedAt: '2026-12-12T10:00:00.000Z',
                },
              ],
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

    fireEvent.input(screen.getByLabelText(/work email/i), {
      target: { value: 'alice@acme.example' },
    });
    fireEvent.input(screen.getByLabelText(/^password/i), {
      target: { value: 'StrongPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Security Posture Overview')).toBeInTheDocument();
    expect(screen.getAllByText('Acme Security').length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/auth/login',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('validates registration password strength before submitting', async () => {
    window.history.pushState({}, '', '/register');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(<App />);

    expect(await screen.findByText('Create account')).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText(/full name/i), { target: { value: 'Jane Analyst' } });
    fireEvent.input(screen.getByLabelText(/work email/i), {
      target: { value: 'jane@acme.example' },
    });
    fireEvent.input(screen.getByLabelText(/^password/i), { target: { value: 'weakpass' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/password must be at least 12 characters/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
