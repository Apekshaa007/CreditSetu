import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { parseValidationErrors } from '../services/api.js';
import { PERIOD_TYPES, SOURCE_TYPES } from '../utils/constants.js';
import { capitalizeLabel, formatMoney } from '../utils/formatters.js';
import { validateAssessmentForm } from '../utils/validators.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/States.jsx';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart.jsx';
import DataQualityBanner from '../components/finance/DataQualityBanner.jsx';
import AssessmentMetricsGrid from '../components/finance/AssessmentMetricsGrid.jsx';
import TriangulationPanel from '../components/finance/TriangulationPanel.jsx';
import ExplainabilityPanel from '../components/finance/ExplainabilityPanel.jsx';

import analysisImg from '../assets/illustrations/analysis.jpg';

const INCOME_BASIS_OPTIONS = [
  { value: 'explicit_monthly_income', label: 'Explicit Monthly Income' },
  { value: 'reported_net_profit', label: 'Reported Net Profit (Proxy)' },
  { value: 'derived_operating_surplus', label: 'Derived Operating Surplus (Proxy)' },
];

const CADS_BASIS_OPTIONS = [
  { value: 'explicit_cads', label: 'Explicit CADS' },
  { value: 'structured_adjustments', label: 'Structured CADS Adjustments' },
  { value: 'reported_net_profit_proxy', label: 'Reported Net Profit (Indicative Proxy)' },
  {
    value: 'derived_operating_surplus_proxy',
    label: 'Derived Operating Surplus (Indicative Proxy)',
  },
];

const DSCR_PERIOD_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
];

const EMPTY_FORM = {
  include_loan: false,
  proposed_loan: {
    principal: '',
    annual_interest_rate_percent: '',
    tenure_months: '',
    include_schedule: false,
  },
  explicit_monthly_income: '',
  income_basis: '',
  explicit_existing_monthly_debt: '',
  other_fixed_monthly_obligations: '',
  explicit_cads: '',
  cads_basis: '',
  include_adjustments: false,
  cads_adjustments: {
    base_net_profit: '',
    depreciation_amortization: '',
    interest_expense: '',
    taxes: '',
    capex: '',
    working_capital_change: '',
    owner_drawings: '',
  },
  allow_indicative_proxy: false,
  dscr_period_basis: 'monthly',
  period_start: '',
  period_end: '',
  include_unverified: true,
  max_variance_percent: '',
  external_observations: [],
};

function createEmptyObservation() {
  return {
    source_type: 'self_declared',
    source_reference: '',
    period_type: 'monthly',
    period_start: '',
    period_end: '',
    currency: 'INR',
    revenue: '',
    expenses: '',
    net_profit: '',
  };
}

function buildInputFromForm(form, businessId) {
  return {
    business_id: businessId,
    proposed_loan: form.include_loan ? { ...form.proposed_loan } : null,
    explicit_monthly_income: form.explicit_monthly_income,
    income_basis: form.income_basis,
    explicit_existing_monthly_debt: form.explicit_existing_monthly_debt,
    other_fixed_monthly_obligations: form.other_fixed_monthly_obligations,
    explicit_cads: form.explicit_cads,
    cads_basis: form.cads_basis,
    cads_adjustments: form.include_adjustments ? { ...form.cads_adjustments } : null,
    allow_indicative_proxy: form.allow_indicative_proxy,
    dscr_period_basis: form.dscr_period_basis,
    period_start: form.period_start,
    period_end: form.period_end,
    include_unverified: form.include_unverified,
    max_variance_percent: form.max_variance_percent,
    external_observations: form.external_observations.map((obs) => ({
      source_type: obs.source_type,
      source_reference: obs.source_reference,
      period_type: obs.period_type,
      period_start: obs.period_start,
      period_end: obs.period_end,
      currency: obs.currency,
      revenue: obs.revenue,
      expenses: obs.expenses,
      net_profit: obs.net_profit,
    })),
  };
}

function StatusBadge({ status, isStale }) {
  if (status === 'loading') return <Badge variant="info">Running…</Badge>;
  if (isStale || status === 'stale') return <Badge variant="warning">Outdated (Stale)</Badge>;
  if (status === 'ready') return <Badge variant="success">Assessment Ready</Badge>;
  if (status === 'error') return <Badge variant="danger">Request Failed</Badge>;
  return <Badge variant="neutral">Not Yet Run</Badge>;
}

export default function CreditReadinessPage() {
  const navigate = useNavigate();
  const {
    activeBusiness,
    activeBusinessRecords,
    consents,
    activeAssessment,
    activeAssessmentStatus,
    activeAssessmentError,
    activeAssessmentIsStale,
    activeAssessmentLoading,
    runFinancialAssessment,
  } = useAppState();

  const [form, setForm] = useState(EMPTY_FORM);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [inputsDirtyAfterRun, setInputsDirtyAfterRun] = useState(false);

  // Reset form dirty flag & validation messages when active business changes.
  useEffect(() => {
    setFieldErrors({});
    setInputsDirtyAfterRun(false);
  }, [activeBusiness?.id]);

  const hasActiveConsent = consents.some((c) => c.status === 'granted');
  const assessmentCurrency = activeAssessment?.currency || 'INR';

  const missingItems = [
    !activeBusiness && {
      label: 'Business profile not created',
      actionLabel: 'Complete Onboarding',
      to: '/app/onboarding',
    },
    activeBusiness &&
      !activeBusiness.udyam_registration_number && {
        label: 'Udyam Registration Number not provided (strengthens formal MSME verification)',
        actionLabel: 'Update Profile',
        to: '/app/profile',
      },
    activeBusinessRecords.length === 0 && {
      label: 'At least one financial cash-flow record is needed',
      actionLabel: 'Add Financial Record',
      to: '/app/financials',
    },
    !hasActiveConsent && {
      label: 'Data assessment consent not yet granted',
      actionLabel: 'Manage Consent',
      to: '/app/consent',
    },
  ].filter(Boolean);

  function markFormChanged() {
    if (activeAssessment) {
      setInputsDirtyAfterRun(true);
    }
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined, _form: undefined }));
    markFormChanged();
  }

  function updateLoanField(field, value) {
    setForm((prev) => ({
      ...prev,
      proposed_loan: { ...prev.proposed_loan, [field]: value },
    }));
    setFieldErrors((prev) => ({
      ...prev,
      [`proposed_loan.${field}`]: undefined,
      _form: undefined,
    }));
    markFormChanged();
  }

  function updateAdjustmentField(field, value) {
    setForm((prev) => ({
      ...prev,
      cads_adjustments: { ...prev.cads_adjustments, [field]: value },
    }));
    setFieldErrors((prev) => ({
      ...prev,
      [`cads_adjustments.${field}`]: undefined,
      cads_adjustments: undefined,
      _form: undefined,
    }));
    markFormChanged();
  }

  function addObservation() {
    setForm((prev) => ({
      ...prev,
      external_observations: [...prev.external_observations, createEmptyObservation()],
    }));
    markFormChanged();
  }

  function removeObservation(index) {
    setForm((prev) => ({
      ...prev,
      external_observations: prev.external_observations.filter((_, idx) => idx !== index),
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`external_observations.${index}.`)) {
          delete next[key];
        }
      });
      return next;
    });
    markFormChanged();
  }

  function updateObservation(index, field, value) {
    setForm((prev) => ({
      ...prev,
      external_observations: prev.external_observations.map((obs, idx) =>
        idx === index ? { ...obs, [field]: value } : obs
      ),
    }));
    setFieldErrors((prev) => ({
      ...prev,
      [`external_observations.${index}.${field}`]: undefined,
      _form: undefined,
    }));
    markFormChanged();
  }

  async function executeAssessment({ force = false } = {}) {
    if (!activeBusiness?.id || activeAssessmentLoading) return;

    const input = buildInputFromForm(form, activeBusiness.id);
    const errors = validateAssessmentForm(input);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setOptionsOpen(true);
      return;
    }

    try {
      const result = await runFinancialAssessment(input, { force });
      if (result) {
        setInputsDirtyAfterRun(false);
        setFieldErrors({});
      }
    } catch (err) {
      if (err?.statusCode === 422) {
        const parsed = parseValidationErrors(err);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
          setOptionsOpen(true);
        }
      }
    }
  }

  const errorMessage = activeAssessmentError
    ? activeAssessmentError.error === 'audit_logging_error'
      ? `${activeAssessmentError.message} Verify that backend audit logging (SUPABASE_SERVICE_ROLE_KEY) is configured.`
      : activeAssessmentError.message || 'Unable to run financial assessment.'
    : '';

  const showDebtFromAssessment = Boolean(activeAssessment?.data_summary);
  const assessmentDebtValue =
    activeAssessment?.foir?.existing_monthly_obligations ??
    activeAssessment?.dscr?.existing_debt_service ??
    null;

  return (
    <div className="space-y-6">
      {/* 1. Assessment Overview & Status Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7DF] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5552A6]">
            Assessment Workspace
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-medium tracking-tight text-[#173F35]">
              Credit Readiness
            </h1>
            <StatusBadge status={activeAssessmentStatus} isStale={activeAssessmentIsStale} />
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-[#68736B]">
            Run deterministic FOIR, DSCR, EMI, and cross-source triangulation metrics via the
            CreditSetu backend engine. No automated credit score or approval verdict is generated.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/app/emi-calculator')}>
            EMI Calculator
          </Button>
          {activeBusiness && (
            <Button
              size="sm"
              loading={activeAssessmentLoading}
              disabled={activeAssessmentLoading}
              onClick={() =>
                executeAssessment({
                  force: Boolean(activeAssessmentIsStale || inputsDirtyAfterRun),
                })
              }
            >
              {activeAssessmentIsStale ? (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Rerun Assessment
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {activeAssessment ? 'Refresh Assessment' : 'Run Assessment'}
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Deterministic Engine Scope Note */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[#D3CFF0] bg-[#EFEDF8]/70 px-4 py-3 text-xs text-[#2F2D66]"
      >
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5552A6]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Deterministic Metrics Only:</strong> FOIR, DSCR, EMI, and triangulation are
          computed strictly on the backend using exact <code>Decimal</code> arithmetic.
          Caller-provided overrides are labelled <strong>Explicit (Unverified)</strong>, and proxy
          or incomplete adjustments are always separated as <strong>Indicative Only</strong>.
        </p>
      </div>

      {!activeBusiness ? (
        <EmptyState
          illustration={analysisImg}
          illustrationAlt="Editorial financial analysis illustration with charts and scale"
          icon={ShieldCheck}
          title="No business selected"
          description="Complete Business Onboarding or select a business profile to run a financial intelligence assessment."
          action={
            <Button onClick={() => navigate('/app/onboarding')}>Start Business Onboarding</Button>
          }
        />
      ) : (
        <>
          {/* Stale & Modified Input Notices */}
          {activeAssessmentIsStale && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8C5B6] bg-[#F8ECE6] px-4 py-3 text-xs text-[#7A371E]"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Assessment Outdated (Stale)</p>
                  <p className="mt-0.5 text-[#8E4326]">
                    Financial records changed after this assessment ran. Rerun to compute updated
                    metrics.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                loading={activeAssessmentLoading}
                onClick={() => executeAssessment({ force: true })}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Rerun Assessment
              </Button>
            </div>
          )}

          {inputsDirtyAfterRun && activeAssessment && !activeAssessmentIsStale && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8C5B6] bg-[#F8ECE6]/65 px-4 py-2.5 text-xs text-[#7A371E]"
            >
              <span>
                Assessment parameters have changed. Run the assessment again to update displayed
                results.
              </span>
              <Button
                variant="outline"
                size="sm"
                loading={activeAssessmentLoading}
                onClick={() => executeAssessment({ force: true })}
              >
                Apply &amp; Rerun
              </Button>
            </div>
          )}

          {/* 2. Assessment Parameters */}
          <Card
            title="Assessment Parameters"
            subtitle={`Active business: ${activeBusiness.business_name} (${activeBusinessRecords.length} loaded record(s))`}
            action={
              <button
                type="button"
                aria-expanded={optionsOpen}
                onClick={() => setOptionsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5C9] bg-[#F8F7F1] px-3 py-1.5 text-xs font-medium text-[#173F35] transition hover:bg-[#EDF3ED]"
              >
                {optionsOpen ? 'Hide Options' : 'Configure Overrides & Options'}
                {optionsOpen ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
          >
            {fieldErrors._form && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-[#E5C1C1] bg-[#FAEDED] px-3 py-2 text-xs text-[#8C2D2D]"
              >
                {fieldErrors._form}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4E5951]">
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.allow_indicative_proxy}
                    onChange={(e) => updateField('allow_indicative_proxy', e.target.checked)}
                    className="h-4 w-4 rounded border-[#D1D5C9] text-[#173F35] focus:ring-[#28785B]"
                  />
                  <span>Allow indicative proxy DSCR (opt-in)</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.include_unverified}
                    onChange={(e) => updateField('include_unverified', e.target.checked)}
                    className="h-4 w-4 rounded border-[#D1D5C9] text-[#173F35] focus:ring-[#28785B]"
                  />
                  <span>Include unverified stored records</span>
                </label>
              </div>

              <Button
                size="sm"
                loading={activeAssessmentLoading}
                disabled={activeAssessmentLoading}
                onClick={() =>
                  executeAssessment({
                    force: Boolean(activeAssessmentIsStale || inputsDirtyAfterRun),
                  })
                }
              >
                {activeAssessmentIsStale ? 'Rerun Assessment' : 'Run Assessment'}
              </Button>
            </div>

            {optionsOpen && (
              <div className="mt-5 space-y-5 border-t border-[#E5E7DF] pt-5">
                {/* Explicit Overrides */}
                <div>
                  <h3 className="text-xs font-semibold text-[#173F35]">
                    Explicit Overrides (Caller-Provided, Not Independently Verified)
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Input
                      id="assess-explicit-income"
                      type="text"
                      inputMode="decimal"
                      label="Explicit Monthly Income"
                      placeholder="50000.00"
                      value={form.explicit_monthly_income}
                      onChange={(e) => updateField('explicit_monthly_income', e.target.value)}
                      error={fieldErrors.explicit_monthly_income}
                    />
                    <Select
                      id="assess-income-basis"
                      label="Income Basis"
                      placeholder="Auto (explicit → net profit)"
                      options={INCOME_BASIS_OPTIONS}
                      value={form.income_basis}
                      onChange={(e) => updateField('income_basis', e.target.value)}
                      error={fieldErrors.income_basis}
                    />
                    <Input
                      id="assess-explicit-debt"
                      type="text"
                      inputMode="decimal"
                      label="Explicit Existing Monthly Debt"
                      placeholder="Leave blank for latest stored"
                      value={form.explicit_existing_monthly_debt}
                      onChange={(e) =>
                        updateField('explicit_existing_monthly_debt', e.target.value)
                      }
                      error={fieldErrors.explicit_existing_monthly_debt}
                    />
                    <Input
                      id="assess-other-obligations"
                      type="text"
                      inputMode="decimal"
                      label="Other Fixed Monthly Obligations"
                      placeholder="0.00"
                      value={form.other_fixed_monthly_obligations}
                      onChange={(e) =>
                        updateField('other_fixed_monthly_obligations', e.target.value)
                      }
                      error={fieldErrors.other_fixed_monthly_obligations}
                    />
                    <Input
                      id="assess-explicit-cads"
                      type="text"
                      inputMode="decimal"
                      label="Explicit Monthly CADS"
                      placeholder="Leave blank unless known"
                      value={form.explicit_cads}
                      onChange={(e) => updateField('explicit_cads', e.target.value)}
                      error={fieldErrors.explicit_cads}
                    />
                    <Select
                      id="assess-cads-basis"
                      label="CADS Basis"
                      placeholder="Auto"
                      options={CADS_BASIS_OPTIONS}
                      value={form.cads_basis}
                      onChange={(e) => updateField('cads_basis', e.target.value)}
                      error={fieldErrors.cads_basis}
                    />
                  </div>
                </div>

                {/* Proposed Loan */}
                <div className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#173F35]">
                    <input
                      type="checkbox"
                      checked={form.include_loan}
                      onChange={(e) => updateField('include_loan', e.target.checked)}
                      className="h-4 w-4 rounded border-[#D1D5C9] text-[#173F35] focus:ring-[#28785B]"
                    />
                    <span>Include Proposed Loan (EMI impact on FOIR &amp; DSCR)</span>
                  </label>
                  {form.include_loan && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <Input
                        id="assess-loan-principal"
                        type="text"
                        inputMode="decimal"
                        label="Loan Principal"
                        required
                        placeholder="100000.00"
                        value={form.proposed_loan.principal}
                        onChange={(e) => updateLoanField('principal', e.target.value)}
                        error={fieldErrors['proposed_loan.principal']}
                      />
                      <Input
                        id="assess-loan-rate"
                        type="text"
                        inputMode="decimal"
                        label="Annual Interest Rate (%)"
                        required
                        placeholder="12.00"
                        value={form.proposed_loan.annual_interest_rate_percent}
                        onChange={(e) =>
                          updateLoanField('annual_interest_rate_percent', e.target.value)
                        }
                        error={fieldErrors['proposed_loan.annual_interest_rate_percent']}
                      />
                      <Input
                        id="assess-loan-tenure"
                        type="text"
                        inputMode="numeric"
                        label="Tenure (Months)"
                        required
                        placeholder="12"
                        value={form.proposed_loan.tenure_months}
                        onChange={(e) => updateLoanField('tenure_months', e.target.value)}
                        error={fieldErrors['proposed_loan.tenure_months']}
                      />
                    </div>
                  )}
                </div>

                {/* Structured CADS Adjustments */}
                <div className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#173F35]">
                    <input
                      type="checkbox"
                      checked={form.include_adjustments}
                      onChange={(e) => updateField('include_adjustments', e.target.checked)}
                      className="h-4 w-4 rounded border-[#D1D5C9] text-[#173F35] focus:ring-[#28785B]"
                    />
                    <span>Provide Structured Monthly CADS Adjustments</span>
                  </label>
                  {fieldErrors.cads_adjustments && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#A65536]">
                      {fieldErrors.cads_adjustments}
                    </p>
                  )}
                  {form.include_adjustments && (
                    <div className="mt-3 space-y-3">
                      <p className="text-[11px] text-[#68736B]">
                        Leave a field blank if unknown (sent as <code>null</code>, never assumed
                        zero). Enter <code>0.00</code> only when confirmed zero.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <Input
                          id="cads-base-np"
                          type="text"
                          inputMode="decimal"
                          label="Base Net Profit"
                          placeholder="Blank = stored"
                          value={form.cads_adjustments.base_net_profit}
                          onChange={(e) => updateAdjustmentField('base_net_profit', e.target.value)}
                          error={fieldErrors['cads_adjustments.base_net_profit']}
                        />
                        <Input
                          id="cads-da"
                          type="text"
                          inputMode="decimal"
                          label="D&A (+)"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.depreciation_amortization}
                          onChange={(e) =>
                            updateAdjustmentField('depreciation_amortization', e.target.value)
                          }
                          error={fieldErrors['cads_adjustments.depreciation_amortization']}
                        />
                        <Input
                          id="cads-interest"
                          type="text"
                          inputMode="decimal"
                          label="Interest Expense (+)"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.interest_expense}
                          onChange={(e) => updateAdjustmentField('interest_expense', e.target.value)}
                          error={fieldErrors['cads_adjustments.interest_expense']}
                        />
                        <Input
                          id="cads-taxes"
                          type="text"
                          inputMode="decimal"
                          label="Cash Taxes (−)"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.taxes}
                          onChange={(e) => updateAdjustmentField('taxes', e.target.value)}
                          error={fieldErrors['cads_adjustments.taxes']}
                        />
                        <Input
                          id="cads-capex"
                          type="text"
                          inputMode="decimal"
                          label="Capex (−)"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.capex}
                          onChange={(e) => updateAdjustmentField('capex', e.target.value)}
                          error={fieldErrors['cads_adjustments.capex']}
                        />
                        <Input
                          id="cads-wc"
                          type="text"
                          inputMode="decimal"
                          label="Working Capital Change"
                          helperText="+ outflow, − inflow"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.working_capital_change}
                          onChange={(e) =>
                            updateAdjustmentField('working_capital_change', e.target.value)
                          }
                          error={fieldErrors['cads_adjustments.working_capital_change']}
                        />
                        <Input
                          id="cads-drawings"
                          type="text"
                          inputMode="decimal"
                          label="Owner Drawings (−)"
                          placeholder="Blank = unknown"
                          value={form.cads_adjustments.owner_drawings}
                          onChange={(e) => updateAdjustmentField('owner_drawings', e.target.value)}
                          error={fieldErrors['cads_adjustments.owner_drawings']}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Date Filters & Triangulation Settings */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Select
                    id="assess-dscr-period"
                    label="DSCR Period Basis"
                    options={DSCR_PERIOD_OPTIONS}
                    value={form.dscr_period_basis}
                    onChange={(e) => updateField('dscr_period_basis', e.target.value)}
                    error={fieldErrors.dscr_period_basis}
                  />
                  <Input
                    id="assess-period-start"
                    type="date"
                    label="Filter Start Date"
                    value={form.period_start}
                    onChange={(e) => updateField('period_start', e.target.value)}
                    error={fieldErrors.period_start}
                  />
                  <Input
                    id="assess-period-end"
                    type="date"
                    label="Filter End Date"
                    value={form.period_end}
                    onChange={(e) => updateField('period_end', e.target.value)}
                    error={fieldErrors.period_end}
                  />
                  <Input
                    id="assess-max-variance"
                    type="text"
                    inputMode="decimal"
                    label="Triangulation Threshold (%)"
                    placeholder="Blank = no flag"
                    value={form.max_variance_percent}
                    onChange={(e) => updateField('max_variance_percent', e.target.value)}
                    error={fieldErrors.max_variance_percent}
                  />
                </div>

                {/* External Cross-Source Observations */}
                <div className="space-y-3 rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#173F35]">
                        External Observations (Triangulation Only — Unverified)
                      </h3>
                      <p className="text-[11px] text-[#68736B]">
                        Never used for debt or aggregation. Useful for comparing same-period
                        sources.
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={addObservation}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Observation
                    </Button>
                  </div>

                  {form.external_observations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="space-y-3 rounded-lg border border-[#E5E7DF] bg-white p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#242923]">
                          Observation #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeObservation(idx)}
                          aria-label={`Remove observation ${idx + 1}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#9E3535] hover:bg-[#FAEDED]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        <Select
                          id={`ext-source-${idx}`}
                          label="Source"
                          options={SOURCE_TYPES}
                          value={obs.source_type}
                          onChange={(e) => updateObservation(idx, 'source_type', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.source_type`]}
                        />
                        <Select
                          id={`ext-period-type-${idx}`}
                          label="Period Type"
                          options={PERIOD_TYPES}
                          value={obs.period_type}
                          onChange={(e) => updateObservation(idx, 'period_type', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.period_type`]}
                        />
                        <Input
                          id={`ext-start-${idx}`}
                          type="date"
                          label="Start Date"
                          value={obs.period_start}
                          onChange={(e) => updateObservation(idx, 'period_start', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.period_start`]}
                        />
                        <Input
                          id={`ext-end-${idx}`}
                          type="date"
                          label="End Date"
                          value={obs.period_end}
                          onChange={(e) => updateObservation(idx, 'period_end', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.period_end`]}
                        />
                        <Input
                          id={`ext-currency-${idx}`}
                          type="text"
                          label="Currency"
                          placeholder="INR"
                          value={obs.currency}
                          onChange={(e) => updateObservation(idx, 'currency', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.currency`]}
                        />
                        <Input
                          id={`ext-revenue-${idx}`}
                          type="text"
                          inputMode="decimal"
                          label="Revenue"
                          placeholder="100000.00"
                          value={obs.revenue}
                          onChange={(e) => updateObservation(idx, 'revenue', e.target.value)}
                          error={fieldErrors[`external_observations.${idx}.revenue`]}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Error Banner */}
          {activeAssessmentStatus === 'error' && (
            <ErrorBanner
              title="Financial assessment request failed"
              message={errorMessage}
              onRetry={() => executeAssessment({ force: true })}
            />
          )}

          {/* Loading State */}
          {activeAssessmentLoading && (
            <LoadingState message="Running deterministic financial intelligence assessment…" />
          )}

          {/* Empty / Not Run State */}
          {!activeAssessmentLoading && !activeAssessment && activeAssessmentStatus !== 'error' && (
            <EmptyState
              illustration={analysisImg}
              illustrationAlt="Editorial illustration representing financial analysis and balanced weighing scale"
              icon={ShieldCheck}
              title="No assessment run for this business yet"
              description="Click Run Assessment to evaluate stored financial records, or open Configure Overrides & Options to supply explicit income, CADS adjustments, a proposed loan, or cross-source observations."
              action={
                <Button onClick={() => executeAssessment()}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Run Assessment
                </Button>
              }
            />
          )}

          {/* 3–7. Live Backend Assessment Output */}
          {activeAssessment && !activeAssessmentLoading && (
            <div className="space-y-6">
              <DataQualityBanner
                dataSummary={activeAssessment.data_summary}
                dataQualityFlags={activeAssessment.data_quality_flags}
                warnings={activeAssessment.warnings}
              />

              <AssessmentMetricsGrid
                foir={activeAssessment.foir}
                dscr={activeAssessment.dscr}
                emi={activeAssessment.emi}
                currency={assessmentCurrency}
              />

              <TriangulationPanel triangulation={activeAssessment.triangulation} />

              <ExplainabilityPanel
                title="Overall Assessment Assumptions & Reproducibility"
                assumptions={activeAssessment.assumptions}
                warnings={activeAssessment.warnings}
                reproducibility={activeAssessment.reproducibility}
              />
            </div>
          )}

          {/* 8. Supporting Context */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Card
                title="Revenue & Expense Visualization"
                subtitle="Based on your recorded periods"
              >
                <RevenueExpenseChart records={activeBusinessRecords} />
              </Card>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <Card title="Existing Debt Summary">
                <p className="font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
                  {showDebtFromAssessment
                    ? formatMoney(assessmentDebtValue, assessmentCurrency, { decimals: true })
                    : '—'}
                </p>
                <p className="mt-1.5 text-xs text-[#68736B]">
                  {showDebtFromAssessment
                    ? `Debt source: ${capitalizeLabel(activeAssessment.data_summary.debt_source)}`
                    : 'Run an assessment to resolve latest valid existing monthly debt from the backend.'}
                </p>
              </Card>

              <Card
                title="Missing Information"
                subtitle="Complete these items for a stronger dossier"
              >
                {missingItems.length > 0 ? (
                  <ul className="space-y-2.5">
                    {missingItems.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-3 text-xs"
                      >
                        <span className="text-[#4E5951]">{item.label}</span>
                        <Button variant="outline" size="sm" onClick={() => navigate(item.to)}>
                          {item.actionLabel}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-[#173F35]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
                    All foundational profile, financial, and consent items are complete.
                  </div>
                )}
              </Card>

              <Card title="Documentation Tips" tone="muted">
                <ul className="space-y-2.5 text-xs leading-relaxed text-[#4E5951]">
                  <li className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#28785B]" aria-hidden="true" />
                    <span>
                      <strong>Keep 3–6 months of consistent records:</strong> Lenders review
                      month-on-month stability in sales and expenses.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#28785B]" aria-hidden="true" />
                    <span>
                      <strong>Route sales through UPI or bank account:</strong> Digital transaction
                      trails help corroborate self-reported cash flows.
                    </span>
                  </li>
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
