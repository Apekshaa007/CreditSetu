import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { AppStateProvider } from '../hooks/useAppState.jsx';
import { AppRoutes } from '../App.jsx';
import { apiRequest, businessApi, checkBackendHealth, getApiBaseUrl } from '../services/api.js';
import { validateBusinessProfile, validateFinancialRecord } from '../utils/validators.js';

const MOCK_AUTH = {
  isConfigured: true,
  session: {
    access_token: 'mock-jwt-token',
    user: { id: 'user-1', email: 'session-fallback@tailors.in' },
  },
  backendUser: {
    authenticated: true,
    user: {
      user_id: 'user-1',
      email: 'ramesh@tailors.in',
      role: 'authenticated',
      aal: 'aal1',
      session_id: 'sess-1',
      app_metadata: {},
      user_metadata: {},
    },
  },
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

  it('defaults API base URL to port 8000 matching backend configuration', () => {
    expect(getApiBaseUrl()).toBe('http://localhost:8000/api/v1');
  });

  it('reads nested backendUser.user email and role from AuthSessionResponse', () => {
    renderWithAuth('/app/settings');
    expect(screen.getAllByText('ramesh@tailors.in')).toHaveLength(2);
    expect(screen.getByText(/Role:\s*authenticated/i)).toBeInTheDocument();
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
      'GET /businesses': { body: { items: [], count: 0 } },
      'GET /financial-records': { body: { items: [], count: 0 } },
      'GET /consents/history': { body: { items: [], count: 0 } },
      'GET /consents': { body: { items: [], count: 0 } },
      'GET /audit-logs': { body: { items: [], count: 0 } },
    });

    renderWithAuth('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/No business profile yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No financial records added/i)).toBeInTheDocument();
  });

  it('renders audit log entity_type from AuditLogResponse on Dashboard', async () => {
    mockFetchRoutes({
      'GET /health': { body: { status: 'ok', service: 'CreditSetu API', version: '0.1.0' } },
      'GET /businesses': { body: { items: [], count: 0 } },
      'GET /financial-records': { body: { items: [], count: 0 } },
      'GET /consents/history': { body: { items: [], count: 0 } },
      'GET /consents': { body: { items: [], count: 0 } },
      'GET /audit-logs': {
        body: {
          items: [
            {
              id: 'audit-1',
              actor_id: 'user-1',
              action: 'business.created',
              entity_type: 'financial_record',
              entity_id: 'rec-1',
              outcome: 'success',
              metadata: {},
              created_at: '2026-11-05T10:00:00Z',
            },
          ],
          count: 1,
        },
      },
    });

    renderWithAuth('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Financial Record •/i)).toBeInTheDocument();
    });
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
      'GET /businesses': { body: { items: [], count: 0 } },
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

  it('sends null for blank optional business fields on onboarding submit', async () => {
    const fetchSpy = mockFetchRoutes({
      'GET /businesses': { body: { items: [], count: 0 } },
      'POST /businesses': {
        status: 201,
        body: {
          id: 'biz-min',
          user_id: 'user-1',
          business_name: 'Minimal Craft Unit',
          business_type: 'sole_proprietorship',
          state: 'Madhya Pradesh',
          district: 'Indore',
        },
      },
    });

    renderWithAuth('/app/onboarding');

    fireEvent.change(screen.getByLabelText(/Business Name/i), {
      target: { value: 'Minimal Craft Unit' },
    });
    fireEvent.change(screen.getByLabelText(/Business Type/i), {
      target: { value: 'sole_proprietorship' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'Madhya Pradesh' },
    });
    fireEvent.change(screen.getByLabelText(/District/i), { target: { value: 'Indore' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/Contact Phone/i), {
      target: { value: '+91 98260 12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.click(screen.getByRole('button', { name: /Submit Business Profile/i }));

    await waitFor(() => {
      const postCall = fetchSpy.mock.calls.find(
        ([url, opts]) => String(url).includes('/businesses') && opts?.method === 'POST'
      );
      expect(postCall).toBeTruthy();
      const body = JSON.parse(postCall[1].body);
      expect(body).toMatchObject({
        business_name: 'Minimal Craft Unit',
        business_type: 'sole_proprietorship',
        state: 'Madhya Pradesh',
        district: 'Indore',
        industry_sector: null,
        pincode: null,
        contact_phone: '+91 98260 12345',
        contact_email: null,
        description: null,
        years_in_operation: null,
      });
    });
  });

  it('validates financial records, saves new record, and blocks verified-record edits', async () => {
    mockFetchRoutes({
      'GET /businesses': {
        body: {
          items: [
            {
              id: 'biz-1',
              user_id: 'user-1',
              business_name: 'Narmada Tailors',
              business_type: 'sole_proprietorship',
              state: 'Madhya Pradesh',
              district: 'Gwalior',
            },
          ],
          count: 1,
        },
      },
      'GET /financial-records': {
        body: {
          items: [
            {
              id: 'rec-verified',
              business_id: 'biz-1',
              user_id: 'user-1',
              period_start: '2026-09-01',
              period_end: '2026-09-30',
              period_type: 'monthly',
              currency: 'INR',
              revenue: '80000.00',
              expenses: '50000.00',
              net_profit: '30000.00',
              existing_monthly_debt: '3000.00',
              source_type: 'bank_statement',
              verification_status: 'verified',
              notes: null,
            },
          ],
          count: 1,
        },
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

  it('edits an unverified financial record with only FinancialRecordUpdate fields on PATCH', async () => {
    const fetchSpy = mockFetchRoutes({
      'GET /businesses': {
        body: {
          items: [
            {
              id: 'biz-1',
              user_id: 'user-1',
              business_name: 'Narmada Tailors',
              business_type: 'sole_proprietorship',
              state: 'Madhya Pradesh',
              district: 'Gwalior',
            },
          ],
          count: 1,
        },
      },
      'GET /financial-records': {
        body: {
          items: [
            {
              id: 'rec-unverified',
              business_id: 'biz-1',
              user_id: 'user-1',
              period_start: '2026-10-01',
              period_end: '2026-10-31',
              period_type: 'monthly',
              currency: 'INR',
              revenue: '90000.00',
              expenses: '52000.00',
              net_profit: '38000.00',
              existing_monthly_debt: '2500.00',
              source_type: 'self_declared',
              verification_status: 'unverified',
              notes: 'Initial note',
            },
          ],
          count: 1,
        },
      },
      'PATCH /financial-records/rec-unverified': {
        status: 200,
        body: { id: 'rec-unverified', business_id: 'biz-1' },
      },
    });

    renderWithAuth('/app/financials');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Edit$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

    expect(screen.getByLabelText(/Period Start/i)).toBeDisabled();
    expect(screen.getByLabelText(/Period End/i)).toBeDisabled();
    expect(screen.getByLabelText(/Period Type/i)).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Total Revenue/i), { target: { value: '98000' } });
    fireEvent.change(screen.getByLabelText(/Notes/i), { target: { value: 'Updated note' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Financial Record/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Financial record updated/i);
    });

    const patchCall = fetchSpy.mock.calls.find(
      ([url, opts]) =>
        String(url).includes('/financial-records/rec-unverified') && opts?.method === 'PATCH'
    );
    expect(patchCall).toBeTruthy();
    const sentBody = JSON.parse(patchCall[1].body);
    expect(Object.keys(sentBody).sort()).toEqual([
      'existing_monthly_debt',
      'expenses',
      'net_profit',
      'notes',
      'revenue',
      'source_type',
    ]);
    expect(sentBody).toEqual({
      revenue: 98000,
      expenses: 52000,
      net_profit: 38000,
      existing_monthly_debt: 2500,
      source_type: 'self_declared',
      notes: 'Updated note',
    });
  });

  it('grants consent, displays recorded_at timestamps accurately, and handles 409 withdrawal error', async () => {
    mockFetchRoutes({
      'GET /businesses': {
        body: {
          items: [
            {
              id: 'biz-1',
              user_id: 'user-1',
              business_name: 'Narmada Tailors',
              business_type: 'sole_proprietorship',
              state: 'Madhya Pradesh',
              district: 'Gwalior',
            },
          ],
          count: 1,
        },
      },
      'GET /consents/history': {
        body: {
          items: [
            {
              id: 'con-2',
              user_id: 'user-1',
              business_id: 'biz-1',
              consent_type: 'voice_transcription',
              purpose: 'Allows speech-to-text transcription.',
              status: 'withdrawn',
              policy_version: 'v1.0',
              parent_consent_id: 'con-0',
              recorded_at: '2026-11-02T12:30:00Z',
              created_at: '2026-11-02T12:30:00Z',
            },
            {
              id: 'con-1',
              user_id: 'user-1',
              business_id: 'biz-1',
              consent_type: 'data_processing',
              purpose: 'Core data processing.',
              status: 'granted',
              policy_version: 'v1.0',
              parent_consent_id: null,
              recorded_at: '2026-11-01T10:00:00Z',
              created_at: '2026-11-01T10:00:00Z',
            },
          ],
          count: 2,
        },
      },
      'GET /consents': {
        body: {
          items: [
            {
              id: 'con-1',
              user_id: 'user-1',
              business_id: 'biz-1',
              consent_type: 'data_processing',
              purpose: 'Core data processing.',
              status: 'granted',
              policy_version: 'v1.0',
              parent_consent_id: null,
              recorded_at: '2026-11-01T10:00:00Z',
              created_at: '2026-11-01T10:00:00Z',
            },
          ],
          count: 1,
        },
      },
      'POST /consents/con-1/withdraw': {
        status: 409,
        body: {
          error: 'conflict',
          message: 'Consent has already been withdrawn.',
          status_code: 409,
          path: '/api/v1/consents/con-1/withdraw',
        },
      },
    });

    renderWithAuth('/app/consent');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Withdraw Consent/i })).toBeInTheDocument();
    });

    const rows = screen.getAllByRole('row');
    // Row 0 is header, Row 1 is withdrawn event, Row 2 is granted event
    const withdrawnCells = rows[1].querySelectorAll('td');
    expect(withdrawnCells[3].textContent.trim()).toBe('—');
    expect(withdrawnCells[4].textContent.trim()).not.toBe('—');

    const grantedCells = rows[2].querySelectorAll('td');
    expect(grantedCells[3].textContent.trim()).not.toBe('—');
    expect(grantedCells[4].textContent.trim()).toBe('—');

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Yes, Withdraw Consent/i }));

    await waitFor(() => {
      expect(screen.getByText(/Consent has already been withdrawn/i)).toBeInTheDocument();
    });
  });

  it('reconciles validator rules with backend Pydantic schemas', () => {
    expect(
      validateBusinessProfile({
        business_name: 'Valid Unit',
        business_type: 'sole_proprietorship',
        state: 'Madhya Pradesh',
        district: 'Gwalior',
        years_in_operation: '120.5',
        contact_phone: '+91 98260 12345',
      })
    ).toEqual({});

    const invalidBiz = validateBusinessProfile({
      business_name: 'A'.repeat(151),
      business_type: 'sole_proprietorship',
      state: 'Madhya Pradesh',
      district: 'D'.repeat(81),
      years_in_operation: '201',
      contact_phone: '12345',
    });
    expect(invalidBiz.business_name).toBeTruthy();
    expect(invalidBiz.district).toBeTruthy();
    expect(invalidBiz.years_in_operation).toBeTruthy();
    expect(invalidBiz.contact_phone).toBeTruthy();

    const invalidFin = validateFinancialRecord(
      {
        revenue: '100.123',
        expenses: '50',
        net_profit: '-10.5',
        existing_monthly_debt: '',
        source_type: 'self_declared',
        notes: 'x'.repeat(501),
      },
      { isUpdate: true }
    );
    expect(invalidFin.revenue).toBeTruthy();
    expect(invalidFin.net_profit).toBeUndefined();
    expect(invalidFin.existing_monthly_debt).toBeUndefined();
    expect(invalidFin.notes).toBeTruthy();
  });
});
