import { formatINR, formatDate } from '../../utils/formatters.js';

export default function RevenueExpenseChart({ records = [] }) {
  if (!records.length) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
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
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" aria-hidden="true" />
          Reported Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
          Reported Expenses
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" aria-hidden="true" />
          Existing Monthly Debt
        </span>
      </div>

      <div className="space-y-3">
        {displayRecords.map((rec) => {
          const revPct = Math.round(((Number(rec.revenue) || 0) / maxVal) * 100);
          const expPct = Math.round(((Number(rec.expenses) || 0) / maxVal) * 100);
          const debtPct = Math.round(((Number(rec.existing_monthly_debt) || 0) / maxVal) * 100);

          return (
            <div key={rec.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">
                  {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                </span>
                <span className="capitalize text-slate-500">{rec.period_type}</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-16 text-[11px] text-slate-500">Revenue</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${revPct}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-medium tabular-nums text-slate-800">
                    {formatINR(rec.revenue)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-16 text-[11px] text-slate-500">Expenses</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${expPct}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-medium tabular-nums text-slate-800">
                    {formatINR(rec.expenses)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-16 text-[11px] text-slate-500">Debt/mo</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all"
                      style={{ width: `${debtPct}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-medium tabular-nums text-slate-800">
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
