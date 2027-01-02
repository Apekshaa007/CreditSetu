import { useEffect, useRef, useState } from 'react';
import { Calculator, CheckCircle2, Info } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.jsx';
import { financialIntelligenceApi, parseValidationErrors } from '../../services/api.js';
import { formatMoney } from '../../utils/formatters.js';
import { toDecimalStringOrNull, validateEmiForm } from '../../utils/validators.js';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';
import Input from '../ui/Input.jsx';
import { ErrorBanner, LoadingState } from '../ui/States.jsx';
import ExplainabilityPanel from './ExplainabilityPanel.jsx';

const INITIAL_EMI_FORM = {
  principal: '',
  annual_interest_rate_percent: '',
  tenure_months: '',
  include_schedule: true,
};

/**
 * Reusable reducing-balance EMI calculator backed exclusively by
 * POST /api/v1/financial-intelligence/emi.
 * Sends exact decimal strings, protects against outdated concurrent responses,
 * and performs zero client-side EMI math.
 */
export default function EmiCalculator({
  currency = 'INR',
  defaultValues = null,
  onCalculated = null,
  title = 'EMI Calculator',
  subtitle = 'Server-computed reducing-balance EMI with final-installment reconciliation',
}) {
  const { accessToken } = useAuth();
  const [formData, setFormData] = useState({
    ...INITIAL_EMI_FORM,
    ...(defaultValues || {}),
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [dirtyAfterCalc, setDirtyAfterCalc] = useState(false);

  const requestSeqRef = useRef(0);
  const abortRef = useRef(null);

  useEffect(
    () => () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    },
    []
  );

  function cancelInFlight() {
    requestSeqRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setLoading(false);
  }

  function updateField(field, value) {
    if (abortRef.current) {
      cancelInFlight();
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined, _form: undefined }));
    setApiError('');
    if (result) {
      setDirtyAfterCalc(true);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const errors = validateEmiForm(formData);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;

    const tenureStr = toDecimalStringOrNull(formData.tenure_months);
    const payload = {
      principal: toDecimalStringOrNull(formData.principal),
      annual_interest_rate_percent: toDecimalStringOrNull(formData.annual_interest_rate_percent),
      tenure_months: tenureStr !== null ? parseInt(tenureStr, 10) : formData.tenure_months,
      include_schedule: Boolean(formData.include_schedule),
    };

    setLoading(true);
    setApiError('');

    try {
      const response = await financialIntelligenceApi.calculateEmi(
        payload,
        accessToken,
        controller.signal
      );
      if (requestSeqRef.current !== seq) return;
      setResult(response);
      setDirtyAfterCalc(false);
      if (typeof onCalculated === 'function') {
        onCalculated(response, payload);
      }
    } catch (err) {
      if (err?.name === 'AbortError' || requestSeqRef.current !== seq) return;
      if (err?.statusCode === 422) {
        const parsed = parseValidationErrors(err);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
        }
      }
      setApiError(err?.message || 'Unable to calculate EMI right now.');
    } finally {
      if (requestSeqRef.current === seq) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  }

  // Visual bar share only — uses backend total_principal / total_interest / total_payment.
  const principalNum = Number(result?.total_principal ?? result?.principal ?? 0);
  const totalPayNum = Number(result?.total_payment ?? 0);
  const principalBarPct =
    totalPayNum > 0 ? Math.min(100, Math.max(0, Math.round((principalNum / totalPayNum) * 100))) : 0;
  const interestBarPct = totalPayNum > 0 ? 100 - principalBarPct : 0;

  return (
    <Card
      title={title}
      subtitle={subtitle}
      action={<Calculator className="h-4 w-4 text-[#28785B]" aria-hidden="true" />}
    >
      <div className="space-y-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="emi-principal"
              type="text"
              inputMode="decimal"
              prefix={currency === 'INR' ? '₹' : undefined}
              label="Loan Principal"
              required
              placeholder="100000.00"
              helperText={`Exact amount in ${currency} (up to 2 decimals)`}
              value={formData.principal}
              onChange={(e) => updateField('principal', e.target.value)}
              error={fieldErrors.principal}
            />
            <Input
              id="emi-rate"
              type="text"
              inputMode="decimal"
              label="Annual Interest Rate (%)"
              required
              placeholder="12.00"
              helperText="0 to 100 (up to 4 decimals)"
              value={formData.annual_interest_rate_percent}
              onChange={(e) => updateField('annual_interest_rate_percent', e.target.value)}
              error={fieldErrors.annual_interest_rate_percent}
            />
            <Input
              id="emi-tenure"
              type="text"
              inputMode="numeric"
              label="Tenure (Months)"
              required
              placeholder="12"
              helperText="Whole months (1 to 600)"
              value={formData.tenure_months}
              onChange={(e) => updateField('tenure_months', e.target.value)}
              error={fieldErrors.tenure_months}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7DF] pt-4">
            <label
              htmlFor="emi-include-schedule"
              className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#4E5951]"
            >
              <input
                id="emi-include-schedule"
                type="checkbox"
                checked={Boolean(formData.include_schedule)}
                onChange={(e) => updateField('include_schedule', e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5C9] text-[#173F35] focus:ring-[#28785B]"
              />
              <span>Include full amortization schedule</span>
            </label>

            <Button type="submit" loading={loading} disabled={loading}>
              Calculate EMI
            </Button>
          </div>

          {fieldErrors._form && (
            <p
              role="alert"
              className="rounded-lg border border-[#E5C1C1] bg-[#FAEDED] px-3 py-2 text-xs text-[#8C2D2D]"
            >
              {fieldErrors._form}
            </p>
          )}
        </form>

        <ErrorBanner title="EMI calculation failed" message={apiError} />

        {loading && <LoadingState message="Calculating EMI schedule on backend..." />}

        {!loading && !result && (
          <p className="rounded-lg border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-4 py-8 text-center text-xs text-[#68736B]">
            Enter loan principal, interest rate, and tenure above, then select{' '}
            <strong className="text-[#242923]">Calculate EMI</strong>.
          </p>
        )}

        {!loading && result && (
          <div className="space-y-5 border-t border-[#E5E7DF] pt-5">
            {dirtyAfterCalc && (
              <p
                role="status"
                className="rounded-lg border border-[#E8C5B6] bg-[#F8ECE6] px-3.5 py-2 text-xs text-[#7A371E]"
              >
                Loan inputs have changed. Select <strong>Calculate EMI</strong> to refresh these
                results.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#68736B]">
                Monthly rate:{' '}
                <span className="font-mono font-medium text-[#242923]">
                  {result.monthly_interest_rate}
                </span>
              </p>
              <Badge variant={result.schedule_reconciled ? 'success' : 'warning'}>
                {result.schedule_reconciled ? (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Info className="h-3 w-3" aria-hidden="true" />
                )}
                {result.schedule_reconciled ? 'Schedule Reconciled' : 'Not Reconciled'}
              </Badge>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#173F35] bg-[#173F35] p-4 text-[#F8F7F1]">
                <p className="text-[11px] uppercase tracking-wider text-[#DCE8DD]/80">
                  Scheduled Monthly EMI
                </p>
                <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums">
                  {formatMoney(result.scheduled_monthly_emi, currency, { decimals: true })}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#68736B]">
                  Final Installment
                </p>
                <p className="mt-1.5 font-serif text-xl font-semibold tabular-nums text-[#242923]">
                  {formatMoney(result.final_installment_amount, currency, { decimals: true })}
                </p>
                <p className="mt-0.5 text-[10px] tabular-nums text-[#68736B]">
                  Adjustment: {result.final_rounding_adjustment}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#68736B]">Total Interest</p>
                <p className="mt-1.5 font-serif text-xl font-semibold tabular-nums text-[#C76D4B]">
                  {formatMoney(result.total_interest, currency, { decimals: true })}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#68736B]">Total Payment</p>
                <p className="mt-1.5 font-serif text-xl font-semibold tabular-nums text-[#173F35]">
                  {formatMoney(result.total_payment, currency, { decimals: true })}
                </p>
              </div>
            </div>

            {/* Visual Principal vs Interest Split */}
            {totalPayNum > 0 && (
              <div className="rounded-lg border border-[#E5E7DF] bg-white p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#242923]">
                    Principal vs Interest Breakdown
                  </span>
                  <span className="text-[11px] text-[#68736B]">
                    From backend reconciled totals
                  </span>
                </div>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full bg-[#F1EFE6]"
                  aria-hidden="true"
                >
                  <div
                    className="h-full bg-[#28785B] transition-all duration-300"
                    style={{ width: `${principalBarPct}%` }}
                  />
                  <div
                    className="h-full bg-[#C76D4B] transition-all duration-300"
                    style={{ width: `${interestBarPct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-2 text-[#4E5951]">
                    <span className="h-2.5 w-2.5 rounded-[2px] bg-[#28785B]" aria-hidden="true" />
                    Principal:{' '}
                    <strong className="text-[#242923]">
                      {formatMoney(result.total_principal ?? result.principal, currency, {
                        decimals: true,
                      })}
                    </strong>
                    <span className="text-[#68736B]">({principalBarPct}%)</span>
                  </span>
                  <span className="inline-flex items-center gap-2 text-[#4E5951]">
                    <span className="h-2.5 w-2.5 rounded-[2px] bg-[#C76D4B]" aria-hidden="true" />
                    Interest:{' '}
                    <strong className="text-[#242923]">
                      {formatMoney(result.total_interest, currency, { decimals: true })}
                    </strong>
                    <span className="text-[#68736B]">({interestBarPct}%)</span>
                  </span>
                </div>
              </div>
            )}

            {Array.isArray(result.schedule) && result.schedule.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#242923]">
                  Amortization Schedule ({result.schedule.length} installments)
                </h3>
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Amortization schedule table"
                  className="table-wrapper max-h-80 rounded-lg border border-[#E5E7DF]"
                >
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <caption className="sr-only">
                      Month-by-month reducing-balance loan amortization schedule
                    </caption>
                    <thead className="bg-[#F1EFE6] text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                      <tr>
                        <th scope="col" className="border-b border-[#E5E7DF] px-3.5 py-2.5">
                          Month
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#E5E7DF] px-3.5 py-2.5 text-right"
                        >
                          Opening Balance
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#E5E7DF] px-3.5 py-2.5 text-right"
                        >
                          Installment
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#E5E7DF] px-3.5 py-2.5 text-right"
                        >
                          Principal
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#E5E7DF] px-3.5 py-2.5 text-right"
                        >
                          Interest
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#E5E7DF] px-3.5 py-2.5 text-right"
                        >
                          Closing Balance
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7DF] bg-white">
                      {result.schedule.map((row) => (
                        <tr key={row.month} className="tabular-nums hover:bg-[#F8F7F1]">
                          <th scope="row" className="px-3.5 py-2.5 font-semibold text-[#173F35]">
                            {row.month}
                          </th>
                          <td className="px-3.5 py-2.5 text-right text-[#4E5951]">
                            {formatMoney(row.opening_balance, currency, { decimals: true })}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-[#242923]">
                            {formatMoney(row.installment_amount, currency, { decimals: true })}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[#28785B]">
                            {formatMoney(row.principal_component, currency, { decimals: true })}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[#C76D4B]">
                            {formatMoney(row.interest_component, currency, { decimals: true })}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-medium text-[#242923]">
                            {formatMoney(row.closing_balance, currency, { decimals: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <ExplainabilityPanel
              title="EMI Calculation Details"
              formula={result.formula}
              warnings={result.warnings}
              assumptions={result.assumptions}
              reproducibility={result.reproducibility}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
