import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { formatINR } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart.jsx';

export default function CreditReadinessPage() {
  const navigate = useNavigate();
  const { activeBusiness, activeBusinessRecords, consents } = useAppState();
  const latestRecord = activeBusinessRecords[0] || null;
  const hasActiveConsent = consents.some((c) => c.status === 'granted');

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Credit Readiness</h1>
            <Badge variant="demo">DEMO / PREVIEW</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Structured readiness view prepared for CreditSetu’s deterministic Python engine.
          </p>
        </div>
      </div>

      {/* Mandatory Demo / Preview Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">Demo / Preview Mode — Not an Official Credit Assessment</p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
            All DSCR, FOIR, EMI, and credit-readiness evaluations will be computed deterministically
            by the backend Python engine in Phase 2. This screen previews the layout using your
            reported figures without fabricating scores.
          </p>
        </div>
      </div>

      {/* Readiness Overview & Debt Summary */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card
          title="Readiness Overview"
          action={<Badge variant="demo">Preview</Badge>}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {missingItems.length === 0 ? 'Profile Ready for Evaluation' : 'Data Collection In Progress'}
              </p>
              <p className="text-xs text-slate-500">
                {missingItems.length} item(s) pending before backend scoring
              </p>
            </div>
          </div>
        </Card>

        <Card title="Financial Health Indicators" action={<Badge variant="neutral">Phase 2 Engine</Badge>}>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">DSCR (Debt Service Coverage)</dt>
              <dd className="font-medium text-slate-700">Pending Backend</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">FOIR (Fixed Obligation to Income)</dt>
              <dd className="font-medium text-slate-700">Pending Backend</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Cash-Flow Triangulation</dt>
              <dd className="font-medium text-slate-700">Pending Backend</dd>
            </div>
          </dl>
        </Card>

        <Card title="Existing Debt Summary">
          <p className="text-2xl font-bold tabular-nums text-slate-900">
            {latestRecord ? formatINR(latestRecord.existing_monthly_debt) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Reported monthly EMI obligation from latest record
          </p>
        </Card>
      </div>

      {/* Visualization & Missing Information */}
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
          <Card title="Missing Information" subtitle="Complete these items for a stronger bank dossier">
            {missingItems.length > 0 ? (
              <ul className="space-y-3">
                {missingItems.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <span className="text-slate-700">{item.label}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(item.to)}
                    >
                      {item.actionLabel}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-2 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                All foundational profile, financial, and consent items are complete.
              </div>
            )}
          </Card>

          <Card title="Improvement Recommendations & Explanations">
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>
                  <strong>Keep 3–6 months of consistent records:</strong> Lenders review
                  month-on-month stability in sales and expenses.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>
                  <strong>Route sales through UPI or bank account:</strong> Digital transaction
                  trails help verify self-reported cash flows.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                <span>
                  <strong>Register on Udyam Portal:</strong> Free MSME registration unlocks
                  priority-sector and collateral-free scheme consideration.
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
