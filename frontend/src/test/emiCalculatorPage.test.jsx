import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { AppStateProvider } from '../hooks/useAppState.jsx';
import { financialIntelligenceApi } from '../services/api.js';

const MOCK_AUTH = {
  isConfigured: true,
  session: { access_token: 'jwt-emi-test', user: { id: 'u-1', email: 'owner@msme.in' } },
  backendUser: {
    authenticated: true,
    user: { user_id: 'u-1', email: 'owner@msme.in', role: 'authenticated' },
  },
};

function mockWorkspace() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ items: [], count: 0 }),
  }));
}

function renderRoute(initialRoute, auth = MOCK_AUTH) {
  return render(
    <AuthProvider initialAuth={auth}>
      <AppStateProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}

describe('EmiCalculatorPage & routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users away from /app/emi-calculator', () => {
    renderRoute('/app/emi-calculator', {
      isConfigured: false,
      session: null,
      backendUser: null,
    });
    expect(screen.getByRole('heading', { name: 'CreditSetu' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'EMI Calculator' })).not.toBeInTheDocument();
  });

  it('renders /app/emi-calculator directly for authenticated users and executes backend calculation', async () => {
    mockWorkspace();
    const emiSpy = vi.spyOn(financialIntelligenceApi, 'calculateEmi').mockResolvedValueOnce({
      status: 'computed',
      principal: '100000.00',
      annual_interest_rate_percent: '12',
      tenure_months: 12,
      monthly_interest_rate: '0.01000000',
      scheduled_monthly_emi: '8884.88',
      final_installment_amount: '8884.85',
      final_rounding_adjustment: '-0.03',
      total_principal: '100000.00',
      total_interest: '6618.53',
      total_payment: '106618.53',
      ending_balance: '0.00',
      schedule_reconciled: true,
      schedule: [],
      formula: 'EMI = P * r * (1+r)^n / ((1+r)^n - 1)',
      assumptions: [],
      warnings: [],
      reproducibility: {
        engine_version: '1.0.0',
        rounding_policy: 'ROUND_HALF_UP',
        working_precision: 28,
        input_fingerprint: 'abcdef1234567890',
      },
    });

    renderRoute('/app/emi-calculator');

    expect(screen.getByRole('heading', { level: 1, name: 'EMI Calculator' })).toBeInTheDocument();
    const navLink = screen.getByRole('link', { name: 'EMI Calculator' });
    expect(navLink).toHaveAttribute('href', '/app/emi-calculator');
    expect(navLink).toHaveAttribute('aria-current', 'page');

    fireEvent.change(screen.getByLabelText(/Loan Principal/i), {
      target: { value: '100000.00' },
    });
    fireEvent.change(screen.getByLabelText(/Annual Interest Rate/i), {
      target: { value: '12' },
    });
    fireEvent.change(screen.getByLabelText(/Tenure \(Months\)/i), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate EMI/i }));

    await waitFor(() => {
      expect(screen.getByText('₹8,884.88')).toBeInTheDocument();
    });
    expect(emiSpy).toHaveBeenCalledTimes(1);
  });

  it('navigates to /app/emi-calculator via sidebar link and marks it active', async () => {
    mockWorkspace();
    renderRoute('/app/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /Welcome to CreditSetu/i })).toBeInTheDocument();
    });

    const navLink = screen.getByRole('link', { name: 'EMI Calculator' });
    expect(navLink).not.toHaveAttribute('aria-current', 'page');

    fireEvent.click(navLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'EMI Calculator' })).toBeInTheDocument();
    });
    expect(navLink).toHaveAttribute('aria-current', 'page');
  });
});
