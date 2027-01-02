import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth.jsx';
import { ApiError, financialIntelligenceApi } from '../services/api.js';
import AssessmentBasisBadge from '../components/finance/AssessmentBasisBadge.jsx';
import AssessmentMetricsGrid from '../components/finance/AssessmentMetricsGrid.jsx';
import DataQualityBanner from '../components/finance/DataQualityBanner.jsx';
import EmiCalculator from '../components/finance/EmiCalculator.jsx';
import ExplainabilityPanel from '../components/finance/ExplainabilityPanel.jsx';
import TriangulationPanel from '../components/finance/TriangulationPanel.jsx';

const MOCK_AUTH = {
  isConfigured: true,
  session: { access_token: 'jwt-test', user: { id: 'u-1', email: 'owner@msme.in' } },
  backendUser: {
    authenticated: true,
    user: { user_id: 'u-1', email: 'owner@msme.in', role: 'authenticated' },
  },
};

const REPRO = {
  engine_version: '1.0.0',
  rounding_policy: 'ROUND_HALF_UP',
  working_precision: 28,
  input_fingerprint: 'abcdef1234567890abcdef1234567890',
};

describe('AssessmentBasisBadge', () => {
  it('renders explicit, adjusted, proxy, unavailable, and non-computed statuses accurately', () => {
    const { rerender } = render(
      <AssessmentBasisBadge basisClassification="explicit" isVerified={false} status="computed" />
    );
    expect(screen.getByText(/Explicit \(Unverified\)/i)).toBeInTheDocument();

    rerender(
      <AssessmentBasisBadge
        basisClassification="adjusted"
        adjustmentCompleteness="complete"
        isVerified={false}
        status="computed"
      />
    );
    expect(screen.getByText(/Adjusted \(Complete, Unverified\)/i)).toBeInTheDocument();

    rerender(
      <AssessmentBasisBadge
        basisClassification="adjusted"
        adjustmentCompleteness="incomplete"
        indicativeOnly
        status="computed"
      />
    );
    expect(screen.getByText(/Adjusted \(Incomplete — Indicative\)/i)).toBeInTheDocument();

    rerender(
      <AssessmentBasisBadge basisClassification="proxy" isProxy status="computed" />
    );
    expect(screen.getByText(/Proxy — Indicative Only/i)).toBeInTheDocument();

    rerender(
      <AssessmentBasisBadge basisClassification="unavailable" status="unavailable" />
    );
    expect(screen.getByText(/Unavailable/i)).toBeInTheDocument();

    rerender(<AssessmentBasisBadge status="insufficient_data" />);
    expect(screen.getByText(/Insufficient Data/i)).toBeInTheDocument();

    rerender(<AssessmentBasisBadge status="not_applicable" />);
    expect(screen.getByText(/Not Applicable/i)).toBeInTheDocument();

    rerender(<AssessmentBasisBadge status="invalid_input" />);
    expect(screen.getByText(/Input Conflict/i)).toBeInTheDocument();
  });
});

describe('ExplainabilityPanel', () => {
  it('toggles details via keyboard-accessible button and marks indicative results separately', () => {
    render(
      <ExplainabilityPanel
        title="DSCR Details"
        basisClassification="proxy"
        basisUsed="reported_net_profit_proxy"
        isVerified={false}
        indicativeOnly
        formula="DSCR = CADS / total_debt_service"
        inputs={[{ label: 'Total Debt Service', value: '₹15,000.00' }]}
        warnings={['Net profit is unadjusted.']}
        assumptions={['No hardcoded threshold.']}
        reproducibility={REPRO}
      />
    );

    const toggle = screen.getByRole('button', { name: /DSCR Details/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Indicative \/ proxy result only/i)).toBeInTheDocument();
    expect(screen.getByText(/Not Independently Verified/i)).toBeInTheDocument();
    expect(screen.getByText('DSCR = CADS / total_debt_service')).toBeInTheDocument();
    expect(screen.getByText('Net profit is unadjusted.')).toBeInTheDocument();
    expect(screen.getByText('No hardcoded threshold.')).toBeInTheDocument();
    expect(screen.getByText(/v1.0.0/i)).toBeInTheDocument();
    expect(screen.getByText(/fp=abcdef123456/i)).toBeInTheDocument();
  });

  it('renders nothing when no explainability fields are provided', () => {
    const { container } = render(<ExplainabilityPanel />);
    expect(container.firstChild).toBeNull();
  });
});

describe('DataQualityBanner', () => {
  it('renders truncation, overlap conflicts, mixed currencies, and flags as informational notices', () => {
    render(
      <DataQualityBanner
        dataSummary={{
          stored_record_count: 1000,
          included_aggregation_record_count: 998,
          excluded_record_count: 2,
          external_observation_count: 1,
          records_truncated: true,
          record_fetch_limit: 1000,
          aggregation_status: 'conflict_overlapping_periods',
          currency: 'INR',
          covered_months_total: '12.00',
          debt_source: 'conflict_overlapping_periods',
          overlapping_period_conflicts: [
            {
              record_id_a: 'r1',
              record_id_b: 'r2',
              period_a_start: '2026-01-01',
              period_a_end: '2026-03-31',
              period_a_type: 'quarterly',
              source_a: 'gst_return',
              period_b_start: '2026-02-01',
              period_b_end: '2026-02-28',
              period_b_type: 'monthly',
              source_b: 'bank_statement',
              overlap_start: '2026-02-01',
              overlap_end: '2026-02-28',
              overlap_days: 28,
            },
          ],
        }}
        dataQualityFlags={['stored_records_truncated', 'overlapping_period_conflict']}
        warnings={['Records truncated at 1000.']}
      />
    );

    expect(screen.getByText(/Stored Financial Records Truncated/i)).toBeInTheDocument();
    expect(screen.getByText(/Overlapping Stored Periods Detected/i)).toBeInTheDocument();
    expect(screen.getByText(/28 day\(s\)/i)).toBeInTheDocument();
    expect(screen.getByText('Records truncated at 1000.')).toBeInTheDocument();
    // Should use role="status", not role="alert" (API/network error)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders mixed_currency and no_records states cleanly', () => {
    const { rerender } = render(
      <DataQualityBanner
        dataSummary={{
          stored_record_count: 2,
          included_aggregation_record_count: 2,
          excluded_record_count: 0,
          external_observation_count: 0,
          aggregation_status: 'mixed_currency',
          debt_source: 'unavailable',
        }}
      />
    );
    expect(screen.getByText(/Mixed Currencies Detected/i)).toBeInTheDocument();

    rerender(
      <DataQualityBanner
        dataSummary={{
          stored_record_count: 0,
          included_aggregation_record_count: 0,
          excluded_record_count: 0,
          external_observation_count: 0,
          aggregation_status: 'no_records',
          debt_source: 'unavailable',
        }}
      />
    );
    expect(screen.getByText(/No Eligible Stored Financial Records/i)).toBeInTheDocument();
  });
});

describe('AssessmentMetricsGrid', () => {
  it('separates explicit metrics from indicative/proxy metrics and shows CADS confirmed zero vs missing', () => {
    render(
      <AssessmentMetricsGrid
        currency="INR"
        foir={{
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
          proposed_monthly_emi: '9000.00',
          total_fixed_obligations: '15000.00',
          foir_ratio: '0.2500',
          foir_percent: '25.00',
          current_foir_ratio: '0.1000',
          current_foir_percent: '10.00',
          indicative_foir_ratio: null,
          indicative_foir_percent: null,
          formula: 'FOIR = total / income',
          warnings: [],
          assumptions: [],
          reproducibility: REPRO,
        }}
        dscr={{
          status: 'computed',
          period_basis: 'monthly',
          basis_used: 'structured_adjustments',
          basis_classification: 'adjusted',
          adjustment_completeness: 'incomplete',
          is_proxy: false,
          is_verified: false,
          indicative_only: true,
          debt_source: 'latest_stored_record',
          existing_debt_service: '6000.00',
          proposed_debt_service: '9000.00',
          total_debt_service: '15000.00',
          cads: null,
          dscr_ratio: null,
          indicative_cads: '30000.00',
          indicative_dscr_ratio: '2.0000',
          current_indicative_dscr_ratio: '5.0000',
          adjustment_breakdown: {
            base_net_profit: '28000.00',
            base_net_profit_source: 'stored_records',
            depreciation_amortization: '2000.00',
            interest_expense: null,
            taxes: null,
            capex: '0.00',
            working_capital_change: null,
            owner_drawings: null,
            provided_adjustment_fields: ['depreciation_amortization', 'capex'],
            missing_adjustment_fields: [
              'interest_expense',
              'taxes',
              'working_capital_change',
              'owner_drawings',
            ],
            adjustment_completeness: 'incomplete',
            computed_monthly_cads: '30000.00',
          },
          formula: 'DSCR = CADS / total_debt_service',
          warnings: ['Incomplete CADS adjustments.'],
          assumptions: [],
          reproducibility: REPRO,
        }}
      />
    );

    // Explicit FOIR shows in primary grid
    expect(screen.getByText('25.00%')).toBeInTheDocument();

    // Indicative DSCR is isolated inside the separate indicative section
    const indicativeSection = screen.getByRole('region', {
      name: /Indicative and proxy metrics/i,
    });
    expect(within(indicativeSection).getByText('2.0000x')).toBeInTheDocument();

    // Breakdown distinguishes Not provided vs Confirmed zero
    expect(screen.getAllByText('Not provided')).toHaveLength(4);
    expect(screen.getByText('Confirmed zero')).toBeInTheDocument();
  });

  it('shows dash and reason when metrics are insufficient_data', () => {
    render(
      <AssessmentMetricsGrid
        foir={{
          status: 'insufficient_data',
          basis_classification: 'unavailable',
          is_proxy: false,
          is_verified: false,
          indicative_only: false,
          debt_source: 'unavailable',
          other_fixed_monthly_obligations: '0.00',
          reason: 'No explicit monthly income or complete net_profit available.',
          formula: 'FOIR = total / income',
          warnings: [],
          assumptions: [],
          reproducibility: REPRO,
        }}
      />
    );

    expect(
      screen.getByText('No explicit monthly income or complete net_profit available.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /Indicative and proxy metrics/i })
    ).not.toBeInTheDocument();
  });
});

describe('TriangulationPanel', () => {
  it('displays comparisons, discrepancy badge, and excluded non-comparable observations', () => {
    render(
      <TriangulationPanel
        triangulation={{
          status: 'computed',
          comparable_group_count: 1,
          independent_source_count: 2,
          sources_analyzed: ['bank_statement', 'self_declared'],
          discrepancy_flag: true,
          threshold_applied_percent: '10.00',
          period_comparisons: [
            {
              period_start: '2026-04-01',
              period_end: '2026-04-30',
              currency: 'INR',
              comparability_mode: 'exact_period',
              independent_source_count: 2,
              sources_analyzed: ['bank_statement', 'self_declared'],
              discrepancy_flag: true,
              warnings: ['Includes unverified external observation(s).'],
              revenue_comparison: {
                metric_name: 'revenue',
                min_value: '80000.00',
                max_value: '100000.00',
                mean_value: '90000.00',
                median_value: '90000.00',
                absolute_spread: '20000.00',
                variance_ratio: '0.2000',
                variance_percent: '20.00',
                reference_source: 'bank_statement',
                discrepancy_flag: true,
                observations: [
                  {
                    source_type: 'bank_statement',
                    origin: 'stored_record',
                    verification_status: 'verified',
                    is_verified_stored_record: true,
                    currency: 'INR',
                    value: '100000.00',
                  },
                  {
                    source_type: 'self_declared',
                    origin: 'external_observation',
                    verification_status: 'unverified',
                    is_verified_stored_record: false,
                    source_reference: 'Owner notebook',
                    currency: 'INR',
                    value: '80000.00',
                  },
                ],
              },
            },
          ],
          non_comparable_observations: [
            {
              source_type: 'gst_return',
              origin: 'external_observation',
              verification_status: 'unverified',
              is_verified_stored_record: false,
              period_start: '2025-04-01',
              period_end: '2026-03-31',
              period_type: 'annual',
              currency: 'INR',
              reason: 'no_matching_cross_source_period',
              detail: 'No independent source covers 2025-04-01..2026-03-31.',
            },
          ],
          warnings: [],
          assumptions: ['discrepancy_flag remains null unless caller supplies threshold.'],
          reproducibility: REPRO,
        }}
      />
    );

    expect(screen.getAllByText('Discrepancy Flagged').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('20.00%')).toBeInTheDocument();
    expect(screen.getByText(/External \(Unverified\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Excluded \/ Non-Comparable Observations \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/No Matching Cross Source Period/i)).toBeInTheDocument();
    expect(
      screen.getByText('No independent source covers 2025-04-01..2026-03-31.')
    ).toBeInTheDocument();
  });

  it('shows "No threshold applied" when discrepancy_flag is null', () => {
    render(
      <TriangulationPanel
        triangulation={{
          status: 'computed',
          comparable_group_count: 1,
          independent_source_count: 2,
          discrepancy_flag: null,
          threshold_applied_percent: null,
          period_comparisons: [],
          non_comparable_observations: [],
          warnings: [],
          assumptions: [],
          reproducibility: REPRO,
        }}
      />
    );

    expect(screen.getByText('No threshold applied')).toBeInTheDocument();
  });
});

describe('EmiCalculator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates inputs, sends exact decimal strings, and renders reconciled schedule', async () => {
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
      schedule: [
        {
          month: 1,
          opening_balance: '100000.00',
          installment_amount: '8884.88',
          principal_component: '7884.88',
          interest_component: '1000.00',
          closing_balance: '92115.12',
        },
        {
          month: 12,
          opening_balance: '8796.88',
          installment_amount: '8884.85',
          principal_component: '8796.88',
          interest_component: '87.97',
          closing_balance: '0.00',
        },
      ],
      formula: 'EMI = P * r * (1+r)^n / ((1+r)^n - 1)',
      assumptions: ['Final installment reconciles remainder.'],
      warnings: [],
      reproducibility: REPRO,
    });

    render(
      <AuthProvider initialAuth={MOCK_AUTH}>
        <EmiCalculator currency="INR" />
      </AuthProvider>
    );

    // Submitting empty shows validation errors and does not call API
    fireEvent.click(screen.getByRole('button', { name: /Calculate EMI/i }));
    expect(screen.getByText(/Principal amount is required/i)).toBeInTheDocument();
    expect(emiSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Loan Principal/i), {
      target: { value: '100000.00' },
    });
    fireEvent.change(screen.getByLabelText(/Annual Interest Rate/i), {
      target: { value: '12.0000' },
    });
    fireEvent.change(screen.getByLabelText(/Tenure \(Months\)/i), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate EMI/i }));

    await waitFor(() => {
      expect(screen.getByText('Schedule Reconciled')).toBeInTheDocument();
    });

    expect(emiSpy).toHaveBeenCalledWith(
      {
        principal: '100000.00',
        annual_interest_rate_percent: '12.0000',
        tenure_months: 12,
        include_schedule: true,
      },
      'jwt-test',
      expect.any(AbortSignal)
    );
    expect(screen.getAllByText('₹8,884.88')).toHaveLength(2);
    expect(screen.getByText(/Adjustment: -0.03/i)).toBeInTheDocument();
    expect(screen.getByText(/Amortization Schedule \(2 installments\)/i)).toBeInTheDocument();
  });

  it('shows loading state, cancels outdated requests on input change, and displays 422/API errors', async () => {
    let firstSignal;
    let resolveFirst;
    const emiSpy = vi
      .spyOn(financialIntelligenceApi, 'calculateEmi')
      .mockImplementationOnce((_payload, _token, signal) => {
        firstSignal = signal;
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      })
      .mockRejectedValueOnce(
        new ApiError({
          message: 'Request validation failed.',
          statusCode: 422,
          details: [{ loc: ['body', 'principal'], msg: 'Backend rejected principal' }],
        })
      );

    render(
      <AuthProvider initialAuth={MOCK_AUTH}>
        <EmiCalculator currency="INR" />
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/Loan Principal/i), { target: { value: '50000.00' } });
    fireEvent.change(screen.getByLabelText(/Annual Interest Rate/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Tenure \(Months\)/i), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate EMI/i }));

    expect(screen.getByText(/Calculating EMI schedule on backend/i)).toBeInTheDocument();

    // Changing input aborts the in-flight request
    fireEvent.change(screen.getByLabelText(/Loan Principal/i), { target: { value: '60000.00' } });
    expect(firstSignal.aborted).toBe(true);
    resolveFirst({ scheduled_monthly_emi: '9999.99', schedule_reconciled: true });

    // Resubmit triggers API 422 error display mapped to principal field
    fireEvent.click(screen.getByRole('button', { name: /Calculate EMI/i }));
    await waitFor(() => {
      expect(screen.getByText('Backend rejected principal')).toBeInTheDocument();
    });
    expect(screen.queryByText('₹9,999.99')).not.toBeInTheDocument();
    expect(emiSpy).toHaveBeenCalledTimes(2);
  });
});
