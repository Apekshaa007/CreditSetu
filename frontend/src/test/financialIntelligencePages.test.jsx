import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { AppStateProvider } from '../hooks/useAppState.jsx';
import { ApiError, financialApi, financialIntelligenceApi } from '../services/api.js';

const BIZ_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const MOCK_AUTH = {
  isConfigured: true,
  session: { access_token: 'jwt-step4b', user: { id: USER_ID, email: 'owner@msme.in' } },
  backendUser: {
    authenticated: true,
    user: { user_id: USER_ID, email: 'owner@msme.in', role: 'authenticated' },
  },
};

const REPRO = {
  engine_version: '1.0.0',
  rounding_policy: 'ROUND_HALF_UP',
  working_precision: 28,
  input_fingerprint: 'abcdef1234567890abcdef1234567890',
};

function makeAssessmentResponse(overrides = {}) {
  return {
    business_id: BIZ_ID,
    currency: 'INR',
    data_summary: {
      stored_record_count: 1,
      included_aggregation_record_count: 1,
      excluded_record_count: 0,
      external_observation_count: 0,
      records_truncated: false,
      record_fetch_limit: null,
      aggregation_status: 'ok',
      currency: 'INR',
      covered_months_total: '1.00',
      missing_net_profit_count: 0,
      has_unverified_records: false,
      has_custom_period: false,
      debt_source: 'latest_stored_record',
      debt_source_record_id: 'rec-1',
      debt_values_differ_across_history: false,
      overlapping_period_conflicts: [],
      source_counts: { bank_statement: 1 },
      verification_status_counts: { verified: 1 },
    },
    emi: null,
    foir: {
      status: 'computed',
      basis_used: 'explicit_monthly_income',
      basis_classification: 'explicit',
      is_proxy: false,
      is_verified: false,
      indicative_only: false,
      monthly_income: '60000.00',
      debt_source: 'latest_stored_record',
      existing_monthly_obligations: '6000.00',
      other_fixed_monthly_obligations: '0.00',
      proposed_monthly_emi: null,
      total_fixed_obligations: '6000.00',
      foir_ratio: '0.1000',
      foir_percent: '10.00',
      current_foir_ratio: '0.1000',
      current_foir_percent: '10.00',
      indicative_foir_ratio: null,
      indicative_foir_percent: null,
      formula: 'FOIR = total / income',
      warnings: [],
      assumptions: ['Explicit income is not independently verified.'],
      reproducibility: REPRO,
    },
    dscr: {
      status: 'computed',
      period_basis: 'monthly',
      basis_used: 'reported_net_profit_proxy',
      basis_classification: 'proxy',
      adjustment_completeness: 'not_applicable',
      is_proxy: true,
      is_verified: false,
      indicative_only: true,
      debt_source: 'latest_stored_record',
      existing_debt_service: '6000.00',
      proposed_debt_service: null,
      total_debt_service: '6000.00',
      cads: null,
      dscr_ratio: null,
      indicative_cads: '24000.00',
      indicative_dscr_ratio: '4.0000',
      current_indicative_dscr_ratio: '4.0000',
      adjustment_breakdown: null,
      formula: 'DSCR = CADS / total_debt_service',
      warnings: ['Proxy net profit is not actual CADS.'],
      assumptions: [],
      reproducibility: REPRO,
    },
    triangulation: {
      status: 'insufficient_data',
      comparable_group_count: 0,
      independent_source_count: 0,
      sources_analyzed: [],
      period_comparisons: [],
      non_comparable_observations: [],
      discrepancy_flag: null,
      threshold_applied_percent: null,
      warnings: [],
      assumptions: [],
      reproducibility: REPRO,
    },
    data_quality_flags: ['dscr_proxy_basis'],
    warnings: ['DSCR uses indicative proxy basis.'],
    assumptions: ['No automated eligibility decision is generated.'],
    reproducibility: REPRO,
    ...overrides,
  };
}

function mockWorkspace({ withBusiness = true, records = [] } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const u = String(url);
    if (u.includes('/health')) {
      return { ok: true, status: 200, json: async () => ({ status: 'ok', service: 'API', version: '0.1.0' }) };
    }
    if (u.includes('/businesses')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: withBusiness
            ? [
                {
                  id: BIZ_ID,
                  user_id: USER_ID,
                  business_name: 'Narmada Tailors',
                  business_type: 'sole_proprietorship',
                  industry_sector: 'Textiles',
                  state: 'Madhya Pradesh',
                  district: 'Gwalior',
                  years_in_operation: '3.0',
                },
              ]
            : [],
          count: withBusiness ? 1 : 0,
        }),
      };
    }
    if (u.includes('/financial-records')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ items: records, count: records.length }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ items: [], count: 0 }) };
  });
}

function renderRoute(initialRoute) {
  return render(
    <AuthProvider initialAuth={MOCK_AUTH}>
      <AppStateProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}

describe('Phase 6 Step 4B — Page Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles missing business safely on CreditReadinessPage without runtime error', async () => {
    mockWorkspace({ withBusiness: false });
    const runSpy = vi.spyOn(financialIntelligenceApi, 'runAssessment');

    renderRoute('/app/readiness');

    await waitFor(() => {
      expect(screen.getByText(/No business selected/i)).toBeInTheDocument();
    });
    expect(runSpy).not.toHaveBeenCalled();
  });

  it('executes assessment on CreditReadinessPage, separates explicit vs indicative metrics, and flags modified inputs', async () => {
    mockWorkspace({
      records: [
        {
          id: 'rec-1',
          business_id: BIZ_ID,
          period_start: '2026-04-01',
          period_end: '2026-04-30',
          period_type: 'monthly',
          revenue: '80000.00',
          expenses: '50000.00',
          net_profit: '30000.00',
          existing_monthly_debt: '6000.00',
          source_type: 'bank_statement',
          verification_status: 'verified',
        },
      ],
    });
    const runSpy = vi
      .spyOn(financialIntelligenceApi, 'runAssessment')
      .mockResolvedValueOnce(makeAssessmentResponse());

    renderRoute('/app/readiness');

    await waitFor(() => {
      expect(screen.getByText(/No assessment run for this business yet/i)).toBeInTheDocument();
    });
    expect(runSpy).not.toHaveBeenCalled();

    // Open options, configure explicit income & opt-in proxy DSCR
    fireEvent.click(screen.getByRole('button', { name: /Configure Overrides & Options/i }));
    fireEvent.change(screen.getByLabelText(/Explicit Monthly Income/i), {
      target: { value: '60000.00' },
    });
    fireEvent.click(screen.getByLabelText(/Allow indicative proxy DSCR/i));

    fireEvent.click(screen.getAllByRole('button', { name: /Run Assessment/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Assessment Ready')).toBeInTheDocument();
    });
    expect(runSpy).toHaveBeenCalledTimes(1);

    // Explicit FOIR renders in primary section; proxy DSCR isolated to indicative section
    expect(screen.getByText('10.00%')).toBeInTheDocument();
    const indicativeRegion = screen.getByRole('region', {
      name: /Indicative and proxy metrics/i,
    });
    expect(within(indicativeRegion).getByText('4.0000x')).toBeInTheDocument();
    expect(screen.getByText(/Cross-Source Cash-Flow Triangulation/i)).toBeInTheDocument();
    expect(screen.getAllByText('₹6,000.00').length).toBeGreaterThanOrEqual(3);

    // Changing inputs after run warns that parameters changed
    fireEvent.change(screen.getByLabelText(/Explicit Monthly Income/i), {
      target: { value: '70000.00' },
    });
    expect(
      screen.getByText(/Assessment parameters have changed/i)
    ).toBeInTheDocument();
  });

  it('surfaces audit_logging_error API failures cleanly on CreditReadinessPage', async () => {
    mockWorkspace();
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockRejectedValueOnce(
      new ApiError({
        message: 'Operation aborted because audit logging failed.',
        statusCode: 500,
        error: 'audit_logging_error',
      })
    );

    renderRoute('/app/readiness');

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Run Assessment/i }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Run Assessment/i })[0]);

    await waitFor(() => {
      expect(screen.getByText(/Financial assessment request failed/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/SUPABASE_SERVICE_ROLE_KEY/i)).toBeInTheDocument();
  });

  it('shows stale assessment state across FinancialRecordsPage, DashboardPage, and CreditReadinessPage without auto-rerunning', async () => {
    mockWorkspace({
      records: [
        {
          id: 'rec-1',
          business_id: BIZ_ID,
          period_start: '2026-04-01',
          period_end: '2026-04-30',
          period_type: 'monthly',
          revenue: '80000.00',
          expenses: '50000.00',
          net_profit: '30000.00',
          existing_monthly_debt: '6000.00',
          source_type: 'self_declared',
          verification_status: 'unverified',
        },
      ],
    });
    const runSpy = vi
      .spyOn(financialIntelligenceApi, 'runAssessment')
      .mockResolvedValueOnce(makeAssessmentResponse())
      .mockResolvedValueOnce(
        makeAssessmentResponse({
          foir: {
            ...makeAssessmentResponse().foir,
            foir_percent: '12.50',
            foir_ratio: '0.1250',
          },
        })
      );
    vi.spyOn(financialApi, 'create').mockResolvedValueOnce({
      id: 'rec-2',
      business_id: BIZ_ID,
      period_start: '2026-05-01',
      period_end: '2026-05-31',
      period_type: 'monthly',
      revenue: '90000.00',
      expenses: '55000.00',
      existing_monthly_debt: '6000.00',
      source_type: 'self_declared',
      verification_status: 'unverified',
    });

    // Start on Dashboard -> no auto-run, shows Not Run
    renderRoute('/app/dashboard');
    await waitFor(() => {
      expect(screen.getByText('Not Run')).toBeInTheDocument();
    });
    expect(runSpy).not.toHaveBeenCalled();

    // Navigate to Credit Readiness via Dashboard CTA
    fireEvent.click(screen.getByRole('button', { name: /Open Credit Readiness$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Credit Readiness' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Run Assessment/i })[0]);
    await waitFor(() => {
      expect(screen.getByText('Assessment Ready')).toBeInTheDocument();
    });
    expect(runSpy).toHaveBeenCalledTimes(1);

    // Go to Dashboard -> shows Ready (Indicative) and summary with indicative notice
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    await waitFor(() => {
      expect(screen.getByText('Ready (Indicative)')).toBeInTheDocument();
    });
    expect(screen.getByText('10.00%')).toBeInTheDocument();
    expect(screen.getByText('4.0000x')).toBeInTheDocument();
    expect(screen.getByText(/Indicative \/ proxy only/i)).toBeInTheDocument();

    // Go to Financial Records and add a new record -> marks stale WITHOUT auto-rerunning
    fireEvent.click(screen.getByRole('link', { name: 'Financial Records' }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Period Start/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Period Start/i), { target: { value: '2026-05-01' } });
    fireEvent.change(screen.getByLabelText(/Period End/i), { target: { value: '2026-05-31' } });
    fireEvent.change(screen.getByLabelText(/Total Revenue/i), { target: { value: '90000' } });
    fireEvent.change(screen.getByLabelText(/Operating Expenses/i), { target: { value: '55000' } });
    fireEvent.change(screen.getByLabelText(/Existing Monthly Debt/i), { target: { value: '6000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Financial Record/i }));

    await waitFor(() => {
      expect(screen.getByText(/previous Credit Readiness assessment is now marked outdated/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Assessment outdated:/i)).toBeInTheDocument();
    expect(runSpy).toHaveBeenCalledTimes(1); // NEVER auto-reran!

    // Check Dashboard shows Stale
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    await waitFor(() => {
      expect(screen.getByText('Stale')).toBeInTheDocument();
    });

    // Navigate back to Credit Readiness and rerun stale assessment
    fireEvent.click(screen.getByRole('button', { name: /View Full Assessment/i }));
    await waitFor(() => {
      expect(screen.getByText(/Assessment Outdated \(Stale\)/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Rerun Assessment/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('12.50%')).toBeInTheDocument();
    });
    expect(runSpy).toHaveBeenCalledTimes(2);
  });
});
