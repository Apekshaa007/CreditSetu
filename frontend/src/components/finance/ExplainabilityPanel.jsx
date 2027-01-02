import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Info, ShieldAlert } from 'lucide-react';
import { capitalizeLabel } from '../../utils/formatters.js';

/**
 * Reusable explainability disclosure displaying calculation basis, formula,
 * verification status, warnings, assumptions, inputs, and reproducibility meta.
 * Visually isolates indicative/proxy results from explicit/complete metrics.
 */
export default function ExplainabilityPanel({
  title = 'Explainability & Calculation Details',
  basisClassification = null,
  basisUsed = null,
  isVerified = false,
  indicativeOnly = false,
  formula = null,
  reason = null,
  inputs = [],
  assumptions = [],
  warnings = [],
  reproducibility = null,
  defaultOpen = false,
}) {
  const [open, setOpen] = useState(defaultOpen);

  const visibleInputs = Array.isArray(inputs)
    ? inputs.filter(
        (item) => item && item.label && item.value !== undefined && item.value !== null && item.value !== ''
      )
    : [];
  const hasContent =
    Boolean(basisClassification) ||
    Boolean(basisUsed) ||
    Boolean(formula) ||
    Boolean(reason) ||
    visibleInputs.length > 0 ||
    assumptions.length > 0 ||
    warnings.length > 0 ||
    Boolean(reproducibility);

  if (!hasContent) return null;

  const containerClasses = indicativeOnly
    ? 'border-[#E8C5B6] bg-[#F8ECE6]/55'
    : 'border-[#E5E7DF] bg-[#F8F7F1]';

  return (
    <div className={`rounded-lg border ${containerClasses}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left text-xs font-medium text-[#242923] transition-colors hover:bg-[#F1EFE6]/90"
      >
        <span className="flex items-center gap-2">
          {indicativeOnly ? (
            <ShieldAlert className="h-3.5 w-3.5 text-[#C76D4B]" aria-hidden="true" />
          ) : (
            <Info className="h-3.5 w-3.5 text-[#28785B]" aria-hidden="true" />
          )}
          <span>{title}</span>
          {indicativeOnly && (
            <span className="rounded border border-[#E8C5B6] bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8E4326]">
              Indicative
            </span>
          )}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#68736B]" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-[#68736B]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="space-y-3.5 border-t border-[#E5E7DF] px-3.5 py-3.5 text-xs text-[#242923]">
          {indicativeOnly && (
            <p className="rounded-md border border-[#E8C5B6] bg-[#F8ECE6] px-2.5 py-2 text-[11px] font-medium text-[#7A371E]">
              Indicative / proxy result only — do not treat as verified actual cash flow or debt
              service coverage.
            </p>
          )}

          {(basisClassification || basisUsed) && (
            <dl className="grid gap-2.5 sm:grid-cols-3">
              {basisClassification && (
                <div>
                  <dt className="text-[11px] text-[#68736B]">Basis Classification</dt>
                  <dd className="mt-0.5 font-medium text-[#242923]">
                    {capitalizeLabel(basisClassification)}
                  </dd>
                </div>
              )}
              {basisUsed && (
                <div>
                  <dt className="text-[11px] text-[#68736B]">Basis Used</dt>
                  <dd className="mt-0.5 font-medium text-[#242923]">
                    {capitalizeLabel(basisUsed)}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[11px] text-[#68736B]">Verification Status</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {isVerified ? 'Independently Verified' : 'Not Independently Verified'}
                </dd>
              </div>
            </dl>
          )}

          {reason && (
            <div>
              <p className="text-[11px] font-semibold text-[#4E5951]">Status Reason</p>
              <p className="mt-0.5 text-[#242923]">{reason}</p>
            </div>
          )}

          {formula && (
            <div>
              <p className="text-[11px] font-semibold text-[#4E5951]">Formula</p>
              <code className="mt-1 block overflow-x-auto rounded-md border border-[#E5E7DF] bg-white px-2.5 py-2 font-mono text-[11px] text-[#173F35]">
                {formula}
              </code>
            </div>
          )}

          {visibleInputs.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#4E5951]">Calculation Inputs</p>
              <dl className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {visibleInputs.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7DF] bg-white px-2.5 py-1.5"
                  >
                    <dt className="text-[11px] text-[#68736B]">{item.label}</dt>
                    <dd className="font-mono text-[11px] font-medium tabular-nums text-[#242923]">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {warnings.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8E4326]">
                <AlertTriangle className="h-3 w-3 shrink-0 text-[#C76D4B]" aria-hidden="true" />
                Warnings
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-[#7A371E]">
                {warnings.map((w, idx) => (
                  <li key={`${idx}-${w.slice(0, 20)}`}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {assumptions.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#4E5951]">Assumptions & Limitations</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-[#68736B]">
                {assumptions.map((a, idx) => (
                  <li key={`${idx}-${a.slice(0, 20)}`}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {reproducibility && (
            <div className="border-t border-[#E5E7DF] pt-2.5 text-[10px] text-[#68736B]">
              <p className="flex flex-wrap gap-x-3 gap-y-1 font-mono">
                {reproducibility.engine_version && <span>v{reproducibility.engine_version}</span>}
                {reproducibility.rounding_policy && <span>{reproducibility.rounding_policy}</span>}
                {reproducibility.working_precision && (
                  <span>prec={reproducibility.working_precision}</span>
                )}
                {reproducibility.input_fingerprint && (
                  <span title={reproducibility.input_fingerprint}>
                    fp={reproducibility.input_fingerprint.slice(0, 12)}…
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
