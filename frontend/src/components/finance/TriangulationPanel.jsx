import { AlertTriangle, CheckCircle2, HelpCircle, Scale } from 'lucide-react';
import {
  capitalizeLabel,
  formatDate,
  formatMoney,
  formatPercent,
} from '../../utils/formatters.js';
import Badge from '../ui/Badge.jsx';
import Card from '../ui/Card.jsx';
import ExplainabilityPanel from './ExplainabilityPanel.jsx';

function DiscrepancyBadge({ flag }) {
  if (flag === null || flag === undefined) {
    return (
      <Badge variant="neutral">
        <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        No threshold applied
      </Badge>
    );
  }
  if (flag) {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        Discrepancy Flagged
      </Badge>
    );
  }
  return (
    <Badge variant="success">
      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
      Within Threshold
    </Badge>
  );
}

function MetricComparisonBlock({ comparison, currency }) {
  if (!comparison) return null;
  return (
    <div className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-[#242923]">
          {capitalizeLabel(comparison.metric_name)} Comparison
        </p>
        <DiscrepancyBadge flag={comparison.discrepancy_flag} />
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div>
          <dt className="text-[11px] text-[#68736B]">Min</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-[#242923]">
            {formatMoney(comparison.min_value, currency, { decimals: true })}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#68736B]">Max</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-[#242923]">
            {formatMoney(comparison.max_value, currency, { decimals: true })}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#68736B]">Mean</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-[#242923]">
            {formatMoney(comparison.mean_value, currency, { decimals: true })}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#68736B]">Spread</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-[#242923]">
            {formatMoney(comparison.absolute_spread, currency, { decimals: true })}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#68736B]">Variance %</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[#173F35]">
            {formatPercent(comparison.variance_percent)}
          </dd>
        </div>
      </dl>

      {comparison.observations?.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-[#E5E7DF] pt-2.5">
          {comparison.observations.map((obs, idx) => (
            <li
              key={`${obs.source_type}-${obs.origin}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <span className="flex flex-wrap items-center gap-1.5 text-[#4E5951]">
                <strong className="text-[#242923]">{capitalizeLabel(obs.source_type)}</strong>
                <Badge variant={obs.origin === 'external_observation' ? 'warning' : 'neutral'}>
                  {obs.origin === 'external_observation'
                    ? 'External (Unverified)'
                    : obs.origin === 'composite_stored'
                      ? 'Composite Stored'
                      : capitalizeLabel(obs.verification_status)}
                </Badge>
                {obs.source_reference && (
                  <span className="text-[#68736B]">({obs.source_reference})</span>
                )}
              </span>
              <span className="font-mono font-medium tabular-nums text-[#242923]">
                {formatMoney(obs.value, obs.currency || currency, { decimals: true })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Displays backend cross-source triangulation results, discrepancy flags,
 * and excluded non-comparable observations. Performs zero discrepancy math.
 */
export default function TriangulationPanel({ triangulation }) {
  if (!triangulation) return null;

  const periodComparisons = Array.isArray(triangulation.period_comparisons)
    ? triangulation.period_comparisons
    : [];
  const nonComparable = Array.isArray(triangulation.non_comparable_observations)
    ? triangulation.non_comparable_observations
    : [];

  return (
    <Card
      title="Cross-Source Cash-Flow Triangulation"
      subtitle={`${triangulation.comparable_group_count} comparable period(s) • ${triangulation.independent_source_count} independent source(s)`}
      action={
        triangulation.status === 'computed' ? (
          <DiscrepancyBadge flag={triangulation.discrepancy_flag} />
        ) : (
          <Badge variant="neutral">
            <Scale className="h-3 w-3 shrink-0" aria-hidden="true" />
            {capitalizeLabel(triangulation.status)}
          </Badge>
        )
      }
    >
      <div className="space-y-4">
        {triangulation.threshold_applied_percent !== null &&
          triangulation.threshold_applied_percent !== undefined && (
            <p className="text-xs text-[#4E5951]">
              Caller-defined variance threshold:{' '}
              <strong className="tabular-nums text-[#242923]">
                {formatPercent(triangulation.threshold_applied_percent)}
              </strong>
            </p>
          )}

        {periodComparisons.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-4 py-4 text-xs leading-relaxed text-[#68736B]">
            No aligned cross-source comparison groups are available yet. At least two independent
            source types covering the exact same or contiguously composable period are required.
          </p>
        ) : (
          <div className="space-y-4">
            {periodComparisons.map((pc) => (
              <div
                key={`${pc.currency}-${pc.period_start}-${pc.period_end}`}
                className="space-y-3 rounded-xl border border-[#E5E7DF] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#242923]">
                      {formatDate(pc.period_start)} – {formatDate(pc.period_end)}
                    </p>
                    <p className="text-[11px] text-[#68736B]">
                      {pc.currency} • {capitalizeLabel(pc.comparability_mode)} •{' '}
                      {pc.sources_analyzed.map(capitalizeLabel).join(', ')}
                    </p>
                  </div>
                  <DiscrepancyBadge flag={pc.discrepancy_flag} />
                </div>

                <MetricComparisonBlock comparison={pc.revenue_comparison} currency={pc.currency} />
                <MetricComparisonBlock comparison={pc.expenses_comparison} currency={pc.currency} />
                <MetricComparisonBlock
                  comparison={pc.net_profit_comparison}
                  currency={pc.currency}
                />

                {pc.warnings?.length > 0 && (
                  <ul className="list-disc space-y-1 pl-4 text-[11px] text-[#8E4326]">
                    {pc.warnings.map((w, idx) => (
                      <li key={`${idx}-${w.slice(0, 20)}`}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {nonComparable.length > 0 && (
          <div className="space-y-2.5 border-t border-[#E5E7DF] pt-4">
            <h3 className="text-xs font-semibold text-[#242923]">
              Excluded / Non-Comparable Observations ({nonComparable.length})
            </h3>
            <div className="table-wrapper rounded-lg border border-[#E5E7DF]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <caption className="sr-only">Excluded non-comparable observations</caption>
                <thead className="bg-[#F1EFE6] text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                  <tr>
                    <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                      Source
                    </th>
                    <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                      Period
                    </th>
                    <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                      Currency
                    </th>
                    <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                      Reason
                    </th>
                    <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7DF] bg-white">
                  {nonComparable.map((obs, idx) => (
                    <tr key={`${obs.source_type}-${obs.period_start}-${idx}`}>
                      <td className="px-3 py-2.5 font-medium text-[#242923]">
                        {capitalizeLabel(obs.source_type)}
                        <span className="ml-1 text-[10px] font-normal text-[#68736B]">
                          ({obs.origin === 'external_observation' ? 'external' : 'stored'})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#4E5951]">
                        {formatDate(obs.period_start)} – {formatDate(obs.period_end)}
                      </td>
                      <td className="px-3 py-2.5 text-[#4E5951]">{obs.currency}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant="neutral">{capitalizeLabel(obs.reason)}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-[#4E5951]">{obs.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <ExplainabilityPanel
          title="Triangulation Assumptions & Warnings"
          warnings={triangulation.warnings}
          assumptions={triangulation.assumptions}
          reproducibility={triangulation.reproducibility}
        />
      </div>
    </Card>
  );
}
