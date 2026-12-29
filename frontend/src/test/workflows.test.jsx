import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { AppStateProvider } from '../hooks/useAppState.jsx';
import { AppRoutes } from '../App.jsx';
import { apiRequest, businessApi, checkBackendHealth } from '../services/api.js';

const MOCK_AUTH = {
  isConfigured: true,
  session: {
    access_token: 'mock-jwt-token',
    user: { id: 'user-1', email: 'ramesh@tailors.in' },
  },
  backendUser: { id: 'user-1', email: 'ramesh@tailors.in', role: 'authenticated' },
};

function renderWithAuth(initialRoute, authOverrides = MOCK_AUTH) {
  return render(
    <AuthProvider initialAuth={authOverrides}>
      <AppStateProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}

function mockFetchRoutes(routeMap) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+\/api\/v1/, '');

    for (const [pattern, handler] of Object.entries(routeMap)) {
      const [m, p] = pattern.split(' ');
      if (m === method && path.startsWith(p)) {
        const result = typeof handler === 'function' ? await handler(path, options) : handler;
        if (result instanceof Error) throw result;
        const status = result.status || 200;
        return {
          ok: status >= 200 && status < 300,
          status,
          json: async () => result.body,
        };
      }
    }

    return { ok: true, status: 200, json: async () => [] };
  });
}

describe('API client & authentication', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Authorization header and parses backend error envelope', async () => {
    const fetchSpy = mockFetchRoutes({
      'GET /businesses': {
        status: 422,
        body: {
          error: 'validation_error',
          message: 'Invalid query parameter',
          status_code: 422,
          path: '/api/v1/businesses',
          details: null,
        },
      },
    });

    await expect(businessApi.list('secret-token')).rejects.toMatchObject({
      message: 'Invalid query parameter',
      statusCode: 422,
      error: 'validation_error',
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/businesses'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token',
        }),
      })
    );
  });

  it('rejects authenticated requests without a token and handles network errors', async () => {
    await expect(apiRequest('/businesses', { requireAuth: true })).rejects.toMatchObject({
      statusCode: 401,
    });

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(checkBackendHealth()).rejects.toMatchObject({
      error: 'network_error',
    });
  });

  it('redirects signed-out users from protected routes to landing', () => {
    renderWithAuth('/app/dashboard', { isConfigured: false, session: null, backendUser: null });
    expect(screen.getByRole('heading', { name: 'CreditSetu' })).toBeInTheDocument();
    expect(screen.getByText(/Supabase Configuration Required/i)).toBeInTheDocument();
  });

  it('displays expired session error when authError is present', () => {
    renderWithAuth('/', {
      isConfigured: true,
      session: null,
      backendUser: null,
      authError: 'Your session has expired. Please sign in again.',
    });
    expect(screen.getByText(/Your session has expired/i)).toBeInTheDocument();
  });
});

describe('Dashboard, Navigation, Onboarding, Financials & Consent workflows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Dashboard empty state when authenticated user has no business', async () => {
    mockFetchRoutes({
      'GET /health': { body: { status: 'ok', service: 'CreditSetu API', version: '0.1.0' } },
      'GET /businesses': { body: [] },
      'GET /financial-records': { body: [] },
      'GET /consents/history': { body: [] },
      'GET /consents': { body: [] },
      'GET /audit-logs': { body: [] },
    });

    renderWithAuth('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/No business profile yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No financial records added/i)).toBeInTheDocument();
  });

  it('renders Dashboard error state when API fails', async () => {
    mockFetchRoutes({
      'GET /health': { body: { status: 'ok' } },
      'GET /businesses': {
        status: 500,
        body: { error: 'server_error', message: 'Database unavailable', status_code: 500 },
      },
    });

    renderWithAuth('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Database unavailable/i)).toBeInTheDocument();
    });
  });

  it('supports responsive mobile navigation drawer', async () => {
    mockFetchRoutes({
      'GET /health': { body: { status: 'ok' } },
      'GET /businesses': { body: [] },
    });

    renderWithAuth('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Open navigation menu/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /Mobile navigation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(screen.queryByRole('dialog', { name: /Mobile navigation/i })).not.toBeInTheDocument();
  });

  it('validates onboarding and creates a business profile via POST /businesses', async () => {
    const fetchSpy = mockFetchRoutes({
      'GET /businesses': { body: [] },
      'POST /businesses': {
        status: 201,
        body: {
          id: 'biz-101',
          business_name: 'Kaveri Boutique',
          business_type: 'sole_proprietorship',
          industry_sector: 'Textiles & Apparel',
          state: 'Madhya Pradesh',
          district: 'Gwalior',
          pincode: '474001',
          contact_phone: '9826012345',
          contact_email: 'kaveri@boutique.in',
          description: 'Custom tailoring and bridal stitching services.',
          years_in_operation: 4,
        },
      },
    });

    renderWithAuth('/app/onboarding');

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/Business name is required/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Business Name/i), { target: { value: 'Kaveri Boutique' } });
    fireEvent.change(screen.getByLabelText(/Business Type/i), { target: { value: 'sole_proprietorship' } });
    fireEvent.change(screen.getByLabelText(/Industry \/ Sector/i), { target: { value: 'Textiles & Apparel' } });
    fireEvent.change(screen.getByLabelText(/Years in Operation/i), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/Business Description/i), {
      target: { value: 'Custom tailoring and bridal stitching services.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), { target: { value: 'Madhya Pradesh' } });
    fireEvent.change(screen.getByLabelText(/District/i), { target: { value: 'Gwalior' } });
    fireEvent.change(screen.getByLabelText(/Pincode/i), { target: { value: '474001' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/Contact Phone/i), { target: { value: '9826012345' } });
    fireEvent.change(screen.getByLabelText(/Contact Email/i), { target: { value: 'kaveri@boutique.in' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.click(screen.getByRole('button', { name: /Submit Business Profile/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/businesses'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('validates financial records, saves new record, and blocks verified-record edits', async () => {
    mockFetchRoutes({
      'GET /businesses': {
        body: [{ id: 'biz-1', business_name: 'Narmada Tailors', state: 'Madhya Pradesh', district: 'Gwalior' }],
      },
      'GET /financial-records': {
        body: [
          {
            id: 'rec-verified',
            business_id: 'biz-1',
            period_start: '2026-09-01',
            period_end: '2026-09-30',
            period_type: 'monthly',
            revenue: 80000,
            expenses: 50000,
            existing_monthly_debt: 3000,
            source_type: 'bank_statement',
            is_verified: true,
          },
        ],
      },
      'POST /financial-records': {
        status: 201,
        body: { id: 'rec-new', business_id: 'biz-1' },
      },
    });

    renderWithAuth('/app/financials');

    await waitFor(() => {
      expect(screen.getByText(/Locked/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Financial Record/i }));
    expect(screen.getByText(/Period start date is required/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Period Start/i), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText(/Period End/i), { target: { value: '2026-10-31' } });
    fireEvent.change(screen.getByLabelText(/Total Revenue/i), { target: { value: '95000' } });
    fireEvent.change(screen.getByLabelText(/Operating Expenses/i), { target: { value: '55000' } });
    fireEvent.change(screen.getByLabelText(/Existing Monthly Debt/i), { target: { value: '3000' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Financial Record/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Financial record saved to backend/i);
    });
  });

  it('grants consent, displays history, and handles withdrawal confirmation & errors', async () => {
    mockFetchRoutes({
      'GET /businesses': { body: [{ id: 'biz-1', business_name: 'Narmada Tailors' }] },
      'GET /consents/history': {
        body: [
          {
            id: 'con-1',
            consent_type: 'data_processing',
            status: 'granted',
            policy_version: 'v1.0',
            granted_at: '2026-11-01T10:00:00Z',
            withdrawn_at: null,
          },
        ],
      },
      'GET /consents': {
        body: [
          {
            id: 'con-1',
            consent_type: 'data_processing',
            status: 'granted',
            policy_version: 'v1.0',
            granted_at: '2026-11-01T10:00:00Z',
            withdrawn_at: null,
          },
        ],
      },
      'POST /consents/con-1/withdraw': {
        status: 400,
        body: { error: 'withdraw_failed', message: 'Consent already withdrawn', status_code: 400 },
      },
    });

    renderWithAuth('/app/consent');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Withdraw Consent/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Yes, Withdraw Consent/i }));

    await waitFor(() => {
      expect(screen.getByText(/Consent already withdrawn/i)).toBeInTheDocument();
    });
  });
});
