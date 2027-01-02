import { formatINR, formatDate } from '../../utils/formatters.js';

export default function RevenueExpenseChart({ records = [] }) {
  if (!records.length) {
    return (
      <p className="rounded-lg border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-4 py-8 text-center text-xs text-[#68736B]">
        Add financial records to visualize reported revenue, expenses, and existing monthly debt.
      </p>
    );
  }

  const displayRecords = records.slice(0, 6).reverse();
  const maxVal = Math.max(
    ...displayRecords.flatMap((r) => [
      Number(r.revenue) || 0,
      Number(r.expenses) || 0,
      Number(r.existing_monthly_debt) || 0,
    ]),
    1
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E5E7DF] pb-3 text-xs text-[#4E5951]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-[#28785B]" aria-hidden="true" />
          Reported Revenue
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-[#C76D4B]" aria-hidden="true" />
          Reported Expenses
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-[#5552A6]" aria-hidden="true" />
          Existing Monthly Debt
        </span>
      </div>

      <div className="divide-y divide-[#E5E7DF]">
        {displayRecords.map((rec) => {
          const revPct = Math.round(((Number(rec.revenue) || 0) / maxVal) * 100);
          const expPct = Math.round(((Number(rec.expenses) || 0) / maxVal) * 100);
          const debtPct = Math.round(((Number(rec.existing_monthly_debt) || 0) / maxVal) * 100);

          return (
            <div key={rec.id} className="py-3.5 first:pt-1 last:pb-0">
              <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#242923]">
                  {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                </span>
                <span className="rounded bg-[#F1EFE6] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#68736B]">
                  {rec.period_type}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="w-16 shrink-0 text-[11px] text-[#68736B]">Revenue</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EDF3ED]">
                    <div
                      className="h-full rounded-full bg-[#28785B] transition-all duration-300"
                      style={{ width: `${revPct}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs font-medium tabular-nums text-[#242923]">
                    {formatINR(rec.revenue)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-16 shrink-0 text-[11px] text-[#68736B]">Expenses</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F8ECE6]">
                    <div
                      className="h-full rounded-full bg-[#C76D4B] transition-all duration-300"
                      style={{ width: `${expPct}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs font-medium tabular-nums text-[#242923]">
                    {formatINR(rec.expenses)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-16 shrink-0 text-[11px] text-[#68736B]">Debt/mo</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFEDF8]">
                    <div
                      className="h-full rounded-full bg-[#5552A6] transition-all duration-300"
                      style={{ width: `${debtPct}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs font-medium tabular-nums text-[#242923]">
                    {formatINR(rec.existing_monthly_debt)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
