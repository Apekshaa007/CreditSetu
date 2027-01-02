import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  capitalizeLabel,
  formatMoney,
  formatPercent,
  formatRatio,
} from '../../utils/formatters.js';
import Badge from '../ui/Badge.jsx';
import Card from '../ui/Card.jsx';
import AssessmentBasisBadge from './AssessmentBasisBadge.jsx';
import ExplainabilityPanel from './ExplainabilityPanel.jsx';

const ADJUSTMENT_LABELS = [
  { key: 'depreciation_amortization', label: 'Depreciation & Amortization (+)' },
  { key: 'interest_expense', label: 'Interest Expense Add-Back (+)' },
  { key: 'taxes', label: 'Cash Taxes (−)' },
  { key: 'capex', label: 'Capital Expenditure (−)' },
  { key: 'working_capital_change', label: 'Working Capital Change (+ outflow / − inflow)' },
  { key: 'owner_drawings', label: 'Owner Drawings (−)' },
];

function isZeroDecimalString(val) {
  if (val === null || val === undefined) return false;
  const s = String(val).trim();
  return s === '0' || s === '0.0' || s === '0.00';
}

function MetricStatusNote({ status, reason }) {
  if (!reason && status === 'computed') return null;
  const tone =
    status === 'invalid_input'
      ? 'border-[#E8C5B6] bg-[#F8ECE6] text-[#7A371E]'
      : 'border-[#DCE0D5] bg-[#F8F7F1] text-[#4E5951]';
  return (
    <p className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${tone}`}>
      {reason || `Status: ${capitalizeLabel(status)}`}
    </p>
  );
}

/**
 * Displays backend FOIR, DSCR, optional EMI summary, and CADS adjustment breakdown.
 * Strictly separates non-indicative (explicit / complete adjusted) metrics from
 * indicative / proxy / incomplete-adjusted metrics. Performs zero client-side math.
 */
export default function AssessmentMetricsGrid({ foir, dscr, emi = null, currency = 'INR' }) {
  if (!foir && !dscr && !emi) {
    return null;
  }

  const foirHasActual =
    foir?.status === 'computed' && !foir.indicative_only && !foir.is_proxy;
  const foirHasIndicative =
    foir?.status === 'computed' && (foir.indicative_only || foir.is_proxy);

  const dscrHasActual =
    dscr?.status === 'computed' && !dscr.indicative_only && !dscr.is_proxy;
  const dscrHasIndicative =
    dscr?.status === 'computed' && (dscr.indicative_only || dscr.is_proxy);

  const breakdown = dscr?.adjustment_breakdown || null;

  return (
    <div className="space-y-6">
      {/* Primary Assessment Metrics (Explicit / Complete Adjusted only) */}
      <div className="grid gap-6 md:grid-cols-2">
        {foir && (
          <Card
            title="FOIR"
            subtitle="Fixed Obligation to Income Ratio"
            action={
              <AssessmentBasisBadge
                basisClassification={foir.basis_classification}
                isProxy={foir.is_proxy}
                isVerified={foir.is_verified}
                indicativeOnly={foir.indicative_only}
                status={foir.status}
              />
            }
          >
            <div className="space-y-4">
              {foirHasActual ? (
                <div>
                  <p className="font-serif text-4xl font-semibold tracking-tight tabular-nums text-[#173F35]">
                    {formatPercent(foir.foir_percent)}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-[#68736B]">
                    Ratio: <span className="font-medium text-[#242923]">{formatRatio(foir.foir_ratio)}</span>
                    {foir.proposed_monthly_emi !== null &&
                      foir.current_foir_percent !== null && (
                        <span className="ml-2">
                          (Current: {formatPercent(foir.current_foir_percent)})
                        </span>
                      )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-serif text-4xl font-semibold tabular-nums text-[#9BA39C]">—</p>
                  {foirHasIndicative ? (
                    <p className="text-xs font-medium text-[#8E4326]">
                      Only an indicative proxy value is available. See the separate Indicative /
                      Proxy Metrics section below.
                    </p>
                  ) : (
                    <MetricStatusNote status={foir.status} reason={foir.reason} />
                  )}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3.5 border-t border-[#E5E7DF] pt-3.5 text-xs">
                <div>
                  <dt className="text-[#68736B]">Monthly Income</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#242923]">
                    {formatMoney(foir.monthly_income, currency, { decimals: true })}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Total Fixed Obligations</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#242923]">
                    {formatMoney(foir.total_fixed_obligations, currency, { decimals: true })}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Existing Monthly Debt</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#242923]">
                    {formatMoney(foir.existing_monthly_obligations, currency, { decimals: true })}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Debt Source</dt>
                  <dd className="mt-0.5 font-semibold text-[#242923]">
                    {capitalizeLabel(foir.debt_source)}
                  </dd>
                </div>
              </dl>

              <ExplainabilityPanel
                title="FOIR Explainability"
                basisClassification={foir.basis_classification}
                basisUsed={foir.basis_used}
                isVerified={foir.is_verified}
                indicativeOnly={foir.indicative_only}
                formula={foir.formula}
                reason={foir.reason}
                inputs={[
                  {
                    label: 'Existing Monthly Debt',
                    value: formatMoney(foir.existing_monthly_obligations, currency, {
                      decimals: true,
                    }),
                  },
                  {
                    label: 'Other Fixed Obligations',
                    value: formatMoney(foir.other_fixed_monthly_obligations, currency, {
                      decimals: true,
                    }),
                  },
                  {
                    label: 'Proposed Monthly EMI',
                    value:
                      foir.proposed_monthly_emi !== null
                        ? formatMoney(foir.proposed_monthly_emi, currency, { decimals: true })
                        : 'Not included',
                  },
                  {
                    label: 'Monthly Income Basis',
                    value: formatMoney(foir.monthly_income, currency, { decimals: true }),
                  },
                ]}
                warnings={foir.warnings}
                assumptions={foir.assumptions}
                reproducibility={foir.reproducibility}
              />
            </div>
          </Card>
        )}

        {dscr && (
          <Card
            title="DSCR"
            subtitle={`Debt Service Coverage Ratio (${capitalizeLabel(dscr.period_basis)})`}
            action={
              <AssessmentBasisBadge
                basisClassification={dscr.basis_classification}
                adjustmentCompleteness={dscr.adjustment_completeness}
                isProxy={dscr.is_proxy}
                isVerified={dscr.is_verified}
                indicativeOnly={dscr.indicative_only}
                status={dscr.status}
              />
            }
          >
            <div className="space-y-4">
              {dscrHasActual ? (
                <div>
                  <p className="font-serif text-4xl font-semibold tracking-tight tabular-nums text-[#173F35]">
                    {formatRatio(dscr.dscr_ratio)}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-[#68736B]">
                    CADS:{' '}
                    <span className="font-medium text-[#242923]">
                      {formatMoney(dscr.cads, currency, { decimals: true })}
                    </span>
                    {dscr.proposed_debt_service !== null && dscr.current_dscr_ratio !== null && (
                      <span className="ml-2">
                        (Current: {formatRatio(dscr.current_dscr_ratio)})
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-serif text-4xl font-semibold tabular-nums text-[#9BA39C]">—</p>
                  {dscrHasIndicative ? (
                    <p className="text-xs font-medium text-[#8E4326]">
                      Only an indicative value is available (proxy or incomplete adjustments). See
                      the separate Indicative / Proxy Metrics section below.
                    </p>
                  ) : (
                    <MetricStatusNote status={dscr.status} reason={dscr.reason} />
                  )}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3.5 border-t border-[#E5E7DF] pt-3.5 text-xs">
                <div>
                  <dt className="text-[#68736B]">Existing Debt Service</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#242923]">
                    {formatMoney(dscr.existing_debt_service, currency, { decimals: true })}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Total Debt Service</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#242923]">
                    {formatMoney(dscr.total_debt_service, currency, { decimals: true })}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Adjustment Completeness</dt>
                  <dd className="mt-0.5 font-semibold text-[#242923]">
                    {capitalizeLabel(dscr.adjustment_completeness)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#68736B]">Debt Source</dt>
                  <dd className="mt-0.5 font-semibold text-[#242923]">
                    {capitalizeLabel(dscr.debt_source)}
                  </dd>
                </div>
              </dl>

              <ExplainabilityPanel
                title="DSCR Explainability"
                basisClassification={dscr.basis_classification}
                basisUsed={dscr.basis_used}
                isVerified={dscr.is_verified}
                indicativeOnly={dscr.indicative_only}
                formula={dscr.formula}
                reason={dscr.reason}
                inputs={[
                  {
                    label: 'Period Basis',
                    value: capitalizeLabel(dscr.period_basis),
                  },
                  {
                    label: 'Existing Debt Service',
                    value: formatMoney(dscr.existing_debt_service, currency, { decimals: true }),
                  },
                  {
                    label: 'Proposed Debt Service',
                    value:
                      dscr.proposed_debt_service !== null
                        ? formatMoney(dscr.proposed_debt_service, currency, { decimals: true })
                        : 'Not included',
                  },
                  {
                    label: 'Total Debt Service',
                    value: formatMoney(dscr.total_debt_service, currency, { decimals: true }),
                  },
                ]}
                warnings={dscr.warnings}
                assumptions={dscr.assumptions}
                reproducibility={dscr.reproducibility}
              />
            </div>
          </Card>
        )}
      </div>

      {/* Separate Indicative / Proxy Metrics Section */}
      {(foirHasIndicative || dscrHasIndicative) && (
        <section
          aria-label="Indicative and proxy metrics"
          className="rounded-xl border border-dashed border-[#C76D4B] bg-[#F8ECE6]/65 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C76D4B]" aria-hidden="true" />
              <div>
                <h3 className="font-sans text-sm font-semibold text-[#7A371E]">
                  Indicative / Proxy Metrics (Not Actual)
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#8E4326]">
                  These values are derived from unadjusted proxy figures or incomplete adjustments.
                  Never present them as actual disposable income or actual CADS.
                </p>
              </div>
            </div>
            <Badge variant="warning">Indicative Only</Badge>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {foirHasIndicative && (
              <div className="rounded-lg border border-[#E8C5B6] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#242923]">Indicative FOIR</span>
                  <AssessmentBasisBadge
                    basisClassification={foir.basis_classification}
                    isProxy={foir.is_proxy}
                    isVerified={foir.is_verified}
                    indicativeOnly
                    status={foir.status}
                  />
                </div>
                <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#8E4326]">
                  {formatPercent(foir.indicative_foir_percent)}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-[#68736B]">
                  Ratio: {formatRatio(foir.indicative_foir_ratio)}
                  {foir.current_indicative_foir_percent !== null && (
                    <span className="ml-2">
                      (Current: {formatPercent(foir.current_indicative_foir_percent)})
                    </span>
                  )}
                </p>
              </div>
            )}

            {dscrHasIndicative && (
              <div className="rounded-lg border border-[#E8C5B6] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#242923]">Indicative DSCR</span>
                  <AssessmentBasisBadge
                    basisClassification={dscr.basis_classification}
                    adjustmentCompleteness={dscr.adjustment_completeness}
                    isProxy={dscr.is_proxy}
                    isVerified={dscr.is_verified}
                    indicativeOnly
                    status={dscr.status}
                  />
                </div>
                <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#8E4326]">
                  {formatRatio(dscr.indicative_dscr_ratio)}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-[#68736B]">
                  Indicative CADS: {formatMoney(dscr.indicative_cads, currency, { decimals: true })}
                  {dscr.current_indicative_dscr_ratio !== null && (
                    <span className="ml-2">
                      (Current: {formatRatio(dscr.current_indicative_dscr_ratio)})
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* CADS Adjustment Breakdown */}
      {breakdown && (
        <Card
          title="CADS Adjustment Breakdown"
          subtitle={`Base source: ${capitalizeLabel(breakdown.base_net_profit_source)}`}
          action={
            <Badge variant={breakdown.adjustment_completeness === 'complete' ? 'info' : 'warning'}>
              {breakdown.adjustment_completeness === 'complete' ? 'Complete' : 'Incomplete'}
            </Badge>
          }
        >
          <div className="table-wrapper">
            <table className="w-full min-w-[460px] text-left text-xs">
              <caption className="sr-only">CADS adjustment line items</caption>
              <thead>
                <tr className="border-b border-[#E5E7DF] text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                  <th scope="col" className="bg-white pb-2.5 pr-3">
                    Component
                  </th>
                  <th scope="col" className="bg-white pb-2.5 pr-3">
                    Status
                  </th>
                  <th scope="col" className="bg-white pb-2.5 text-right">
                    Monthly Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7DF]">
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#242923]">Base Net Profit</td>
                  <td className="py-2.5 pr-3 text-[#68736B]">
                    {capitalizeLabel(breakdown.base_net_profit_source)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-[#242923]">
                    {formatMoney(breakdown.base_net_profit, currency, { decimals: true })}
                  </td>
                </tr>
                {ADJUSTMENT_LABELS.map(({ key, label }) => {
                  const raw = breakdown[key];
                  const isMissing = raw === null || raw === undefined;
                  const confirmedZero = !isMissing && isZeroDecimalString(raw);
                  return (
                    <tr key={key}>
                      <td className="py-2.5 pr-3 text-[#4E5951]">{label}</td>
                      <td className="py-2.5 pr-3">
                        {isMissing ? (
                          <Badge variant="warning">Not provided</Badge>
                        ) : confirmedZero ? (
                          <Badge variant="neutral">Confirmed zero</Badge>
                        ) : (
                          <Badge variant="info">Provided</Badge>
                        )}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-[#242923]">
                        {isMissing ? '—' : formatMoney(raw, currency, { decimals: true })}
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t border-[#D1D5C9] bg-[#F8F7F1] font-semibold">
                  <td className="px-2 py-2.5 pr-3 text-[#173F35]">Computed Monthly CADS</td>
                  <td className="py-2.5 pr-3 font-normal text-[#68736B]">
                    {breakdown.missing_adjustment_fields.length > 0
                      ? `${breakdown.missing_adjustment_fields.length} field(s) missing`
                      : 'All 6 adjustments provided'}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-[#173F35]">
                    {formatMoney(breakdown.computed_monthly_cads, currency, { decimals: true })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Optional Proposed Loan EMI Summary */}
      {emi && (
        <Card
          title="Proposed Loan EMI Summary"
          subtitle={`${emi.tenure_months} months @ ${emi.annual_interest_rate_percent}% p.a.`}
          action={
            <Badge variant={emi.schedule_reconciled ? 'success' : 'warning'}>
              {emi.schedule_reconciled ? (
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Info className="h-3 w-3" aria-hidden="true" />
              )}
              {emi.schedule_reconciled ? 'Schedule Reconciled' : 'Unreconciled'}
            </Badge>
          }
        >
          <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-[#68736B]">Scheduled Monthly EMI</dt>
              <dd className="mt-1 font-serif text-2xl font-semibold tabular-nums text-[#173F35]">
                {formatMoney(emi.scheduled_monthly_emi, currency, { decimals: true })}
              </dd>
            </div>
            <div>
              <dt className="text-[#68736B]">Final Installment</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#242923]">
                {formatMoney(emi.final_installment_amount, currency, { decimals: true })}
                <span className="ml-1 text-[11px] font-normal text-[#68736B]">
                  (adj: {emi.final_rounding_adjustment})
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[#68736B]">Total Interest</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#C76D4B]">
                {formatMoney(emi.total_interest, currency, { decimals: true })}
              </dd>
            </div>
            <div>
              <dt className="text-[#68736B]">Total Payment</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-[#242923]">
                {formatMoney(emi.total_payment, currency, { decimals: true })}
              </dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}
