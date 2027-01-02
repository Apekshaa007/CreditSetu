import { AlertTriangle, Database, FileWarning, Info } from 'lucide-react';
import { capitalizeLabel, formatDate } from '../../utils/formatters.js';
import Badge from '../ui/Badge.jsx';

/**
 * Displays backend AssessmentDataSummary metadata, quality flags, overlap conflicts,
 * mixed-currency notices, record truncation notices, and engine warnings.
 * Never styles domain states (no_records, conflicts, insufficient data) as API failures.
 */
export default function DataQualityBanner({
  dataSummary = null,
  dataQualityFlags = [],
  warnings = [],
}) {
  if (!dataSummary && dataQualityFlags.length === 0 && warnings.length === 0) {
    return null;
  }

  const isTruncated = Boolean(dataSummary?.records_truncated);
  const aggregationStatus = dataSummary?.aggregation_status;
  const conflicts = Array.isArray(dataSummary?.overlapping_period_conflicts)
    ? dataSummary.overlapping_period_conflicts
    : [];

  return (
    <section aria-label="Data quality and assessment summary" className="space-y-3">
      {isTruncated && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#E8C5B6] bg-[#F8ECE6] px-4 py-3 text-xs text-[#7A371E]"
        >
          <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]" aria-hidden="true" />
          <div>
            <p className="font-semibold">Stored Financial Records Truncated</p>
            <p className="mt-0.5 text-[#8E4326]">
              This business exceeded the backend fetch cap
              {dataSummary?.record_fetch_limit ? ` (${dataSummary.record_fetch_limit} records)` : ''}
              . Assessment results reflect only the retrieved subset and may be incomplete.
            </p>
          </div>
        </div>
      )}

      {aggregationStatus === 'conflict_overlapping_periods' && (
        <div
          role="status"
          className="rounded-xl border border-[#E8C5B6] bg-[#F8ECE6] px-4 py-3 text-xs text-[#7A371E]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]" aria-hidden="true" />
            <div>
              <p className="font-semibold">Overlapping Stored Periods Detected</p>
              <p className="mt-0.5 text-[#8E4326]">
                Overlapping stored records are rejected for aggregation to prevent double-counting.
                Apply a narrower date filter or pass explicit overrides. Cross-source triangulation
                can still run.
              </p>
            </div>
          </div>

          {conflicts.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-[#E8C5B6] pt-2.5 text-[11px] text-[#7A371E]">
              {conflicts.map((conflict, idx) => (
                <li
                  key={`${conflict.record_id_a}-${conflict.record_id_b}-${idx}`}
                  className="rounded-md border border-[#E8C5B6] bg-white/85 px-2.5 py-1.5"
                >
                  <span className="font-medium">
                    {capitalizeLabel(conflict.source_a)} ({formatDate(conflict.period_a_start)} –{' '}
                    {formatDate(conflict.period_a_end)})
                  </span>{' '}
                  overlaps{' '}
                  <span className="font-medium">
                    {capitalizeLabel(conflict.source_b)} ({formatDate(conflict.period_b_start)} –{' '}
                    {formatDate(conflict.period_b_end)})
                  </span>{' '}
                  by <strong>{conflict.overlap_days} day(s)</strong> (
                  {formatDate(conflict.overlap_start)} – {formatDate(conflict.overlap_end)}).
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {aggregationStatus === 'mixed_currency' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#E8C5B6] bg-[#F8ECE6] px-4 py-3 text-xs text-[#7A371E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]" aria-hidden="true" />
          <div>
            <p className="font-semibold">Mixed Currencies Detected</p>
            <p className="mt-0.5 text-[#8E4326]">
              Stored records use more than one currency. Aggregation is blocked because FX
              conversion is not performed.
            </p>
          </div>
        </div>
      )}

      {aggregationStatus === 'no_records' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#D1D5C9] bg-[#F1EFE6] px-4 py-3 text-xs text-[#4E5951]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#173F35]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#242923]">No Eligible Stored Financial Records</p>
            <p className="mt-0.5">
              No eligible stored records were available for aggregation. Metrics that depend on
              stored records report <strong>Insufficient Data</strong> unless explicit values are
              provided.
            </p>
          </div>
        </div>
      )}

      {dataSummary && (
        <div className="rounded-xl border border-[#E5E7DF] bg-white px-5 py-4 text-xs text-[#4E5951]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[#242923]">
              <Database className="h-3.5 w-3.5 text-[#28785B]" aria-hidden="true" />
              <span>Data Coverage Summary</span>
            </div>
            {dataSummary.currency && <Badge variant="neutral">{dataSummary.currency}</Badge>}
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-4 border-t border-[#E5E7DF] pt-3 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] text-[#68736B]">Stored Records</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#242923]">
                {dataSummary.stored_record_count}
                {dataSummary.excluded_record_count > 0 && (
                  <span className="ml-1 text-[11px] font-normal text-[#68736B]">
                    ({dataSummary.excluded_record_count} excluded)
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#68736B]">Used in Aggregation</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#242923]">
                {dataSummary.included_aggregation_record_count}
                {dataSummary.covered_months_total && (
                  <span className="ml-1 text-[11px] font-normal text-[#68736B]">
                    ({dataSummary.covered_months_total} mo)
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#68736B]">External Observations</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#242923]">
                {dataSummary.external_observation_count}
                <span className="ml-1 text-[11px] font-normal text-[#68736B]">(unverified)</span>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#68736B]">Debt Source</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#242923]">
                {capitalizeLabel(dataSummary.debt_source)}
              </dd>
            </div>
          </dl>

          {dataQualityFlags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E5E7DF] pt-3">
              {dataQualityFlags.map((flag) => (
                <Badge
                  key={flag}
                  variant={
                    flag.includes('truncated') ||
                    flag.includes('conflict') ||
                    flag.includes('mixed') ||
                    flag.includes('proxy') ||
                    flag.includes('incomplete')
                      ? 'warning'
                      : 'neutral'
                  }
                >
                  {capitalizeLabel(flag)}
                </Badge>
              ))}
            </div>
          )}

          {warnings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 border-t border-[#E5E7DF] pt-3 pl-4 text-[11px] text-[#8E4326]">
              {warnings.map((warning, idx) => (
                <li key={`${idx}-${warning.slice(0, 20)}`}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
