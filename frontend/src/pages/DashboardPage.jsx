import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  Landmark,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { checkBackendHealth } from '../services/api.js';
import {
  capitalizeLabel,
  formatDate,
  formatDateTime,
  formatINR,
  formatPercent,
  formatRatio,
} from '../utils/formatters.js';
import { ILLUSTRATIVE_SCHEMES } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/States.jsx';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart.jsx';
import AssessmentBasisBadge from '../components/finance/AssessmentBasisBadge.jsx';

import documentsImg from '../assets/illustrations/documents.jpg';
import shopkeeperImg from '../assets/illustrations/shopkeeper.jpg';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, backendUser } = useAuth();
  const {
    activeBusiness,
    activeBusinessRecords,
    consents,
    auditLogs,
    loading,
    error,
    refreshAll,
    activeAssessment,
    activeAssessmentStatus,
    activeAssessmentIsStale,
    activeAssessmentLoading,
  } = useAppState();

  const [apiConnected, setApiConnected] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    checkBackendHealth(controller.signal)
      .then(() => setApiConnected(true))
      .catch((err) => {
        if (err?.name !== 'AbortError') setApiConnected(false);
      });
    return () => controller.abort();
  }, []);

  if (loading && !activeBusiness && activeBusinessRecords.length === 0) {
    return <LoadingState message="Loading your CreditSetu workspace..." />;
  }

  const activeConsents = consents.filter((c) => c.status === 'granted');
  const latestRecord = activeBusinessRecords[0] || null;
  const userEmail = backendUser?.user?.email || user?.email || '';

  const onboardingSteps = [
    { label: 'Business Profile Created', done: Boolean(activeBusiness) },
    {
      label: 'Registration Details (Udyam / GSTIN)',
      done: Boolean(activeBusiness?.udyam_registration_number || activeBusiness?.gstin),
    },
    { label: 'At Least 1 Financial Record Added', done: activeBusinessRecords.length > 0 },
    { label: 'Data Consent Granted', done: activeConsents.length > 0 },
  ];
  const completedCount = onboardingSteps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / onboardingSteps.length) * 100);

  const assessmentFoir = activeAssessment?.foir || null;
  const assessmentDscr = activeAssessment?.dscr || null;
  const hasIndicativeMetric = Boolean(
    assessmentFoir?.indicative_only || assessmentDscr?.indicative_only
  );

  return (
    <div className="space-y-6">
      <ErrorBanner
        title="Unable to load workspace data"
        message={error}
        onRetry={() => refreshAll()}
      />

      {/* Editorial Welcome Header */}
      <section className="surface-grain flex flex-col justify-between gap-5 rounded-xl border border-[#DCE8DD] bg-[#EDF3ED]/70 p-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-medium tracking-tight text-[#173F35] sm:text-3xl">
              {activeBusiness ? `Welcome, ${activeBusiness.business_name}` : 'Welcome to CreditSetu'}
            </h1>
            {apiConnected === true && <Badge variant="success">Backend Connected</Badge>}
            {apiConnected === false && <Badge variant="warning">Backend Unreachable</Badge>}
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-[#4E5951]">
            {userEmail ? `Signed in as ${userEmail}. ` : ''}
            Manage your business profile, financial records in ₹, and data consent.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2.5">
          <Button variant="outline" size="sm" onClick={() => navigate('/app/onboarding')}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            New Business
          </Button>
          <Button size="sm" onClick={() => navigate('/app/financials')}>
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
            Record Financials
          </Button>
        </div>
      </section>

      {/* Top KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68736B]">
              Onboarding Progress
            </span>
            <ClipboardCheck className="h-4 w-4 text-[#28785B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
            {progressPct}%
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EDF3ED]">
            <div
              className="h-full rounded-full bg-[#28785B] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#68736B]">
            {completedCount} of {onboardingSteps.length} steps complete
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68736B]">
              Financial Records
            </span>
            <IndianRupee className="h-4 w-4 text-[#28785B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
            {activeBusinessRecords.length}
          </p>
          <p className="mt-1.5 text-xs text-[#68736B]">
            {latestRecord
              ? `Latest rev: ${formatINR(latestRecord.revenue)} (${formatDate(latestRecord.period_end)})`
              : 'No financial records yet'}
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68736B]">
              Credit Readiness
            </span>
            <ShieldCheck className="h-4 w-4 text-[#5552A6]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {activeAssessmentLoading ? (
              <Badge variant="info">Loading</Badge>
            ) : activeAssessmentIsStale ? (
              <Badge variant="warning">Stale</Badge>
            ) : activeAssessmentStatus === 'ready' && activeAssessment ? (
              <Badge variant={hasIndicativeMetric ? 'warning' : 'success'}>
                {hasIndicativeMetric ? 'Ready (Indicative)' : 'Ready'}
              </Badge>
            ) : activeAssessmentStatus === 'error' ? (
              <Badge variant="danger">Error</Badge>
            ) : (
              <Badge variant="neutral">Not Run</Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-[#68736B]">
            {activeAssessmentLoading
              ? 'Running backend assessment…'
              : activeAssessmentIsStale
                ? 'Records changed — rerun on Credit Readiness'
                : activeAssessmentStatus === 'ready' && activeAssessment
                  ? hasIndicativeMetric
                    ? 'Includes indicative/proxy figures (unverified)'
                    : 'Deterministic backend metrics available'
                  : activeAssessmentStatus === 'error'
                    ? 'Last assessment request failed'
                    : 'Run an assessment on Credit Readiness'}
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#68736B]">
              Active Consents
            </span>
            <FileCheck2 className="h-4 w-4 text-[#28785B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
            {activeConsents.length}
          </p>
          <p className="mt-1.5 text-xs text-[#68736B]">
            {activeConsents.length > 0
              ? 'Append-only consent permissions active'
              : 'No active data permissions'}
          </p>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Financial Intelligence Summary (Read-only, never auto-runs) */}
          <Card
            title="Financial Intelligence Summary"
            subtitle={
              activeAssessmentIsStale
                ? 'Assessment outdated — financial records changed since last run'
                : activeAssessment
                  ? 'Latest in-memory backend assessment for selected business'
                  : 'No assessment has been run for this business in the current session'
            }
            action={
              <Button variant="outline" size="sm" onClick={() => navigate('/app/readiness')}>
                {activeAssessment ? 'View Full Assessment' : 'Open Credit Readiness'}
              </Button>
            }
          >
            {activeAssessmentLoading ? (
              <LoadingState message="Running assessment…" />
            ) : activeAssessment ? (
              <div className="space-y-3 text-xs">
                {activeAssessmentIsStale && (
                  <p
                    role="status"
                    className="rounded-lg border border-[#E8C5B6] bg-[#F8ECE6] px-3.5 py-2.5 text-[#7A371E]"
                  >
                    This assessment is <strong>stale</strong>. Rerun it on Credit Readiness to
                    reflect updated financial records.
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-[#242923]">FOIR</span>
                      <AssessmentBasisBadge
                        basisClassification={assessmentFoir?.basis_classification}
                        isProxy={assessmentFoir?.is_proxy}
                        isVerified={assessmentFoir?.is_verified}
                        indicativeOnly={assessmentFoir?.indicative_only}
                        status={assessmentFoir?.status}
                      />
                    </div>
                    <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
                      {assessmentFoir?.status === 'computed'
                        ? assessmentFoir.indicative_only
                          ? formatPercent(assessmentFoir.indicative_foir_percent)
                          : formatPercent(assessmentFoir.foir_percent)
                        : '—'}
                    </p>
                    {assessmentFoir?.indicative_only && (
                      <p className="mt-1 text-[11px] font-medium text-[#8E4326]">
                        Indicative / proxy only
                      </p>
                    )}
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      assessmentDscr?.indicative_only
                        ? 'border-dashed border-[#C76D4B] bg-[#F8ECE6]/60'
                        : 'border-[#E5E7DF] bg-[#F8F7F1]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-[#242923]">DSCR</span>
                      <AssessmentBasisBadge
                        basisClassification={assessmentDscr?.basis_classification}
                        adjustmentCompleteness={assessmentDscr?.adjustment_completeness}
                        isProxy={assessmentDscr?.is_proxy}
                        isVerified={assessmentDscr?.is_verified}
                        indicativeOnly={assessmentDscr?.indicative_only}
                        status={assessmentDscr?.status}
                      />
                    </div>
                    <p
                      className={`mt-2 font-serif text-3xl font-semibold tabular-nums ${
                        assessmentDscr?.indicative_only ? 'text-[#8E4326]' : 'text-[#173F35]'
                      }`}
                    >
                      {assessmentDscr?.status === 'computed'
                        ? assessmentDscr.indicative_only
                          ? formatRatio(assessmentDscr.indicative_dscr_ratio)
                          : formatRatio(assessmentDscr.dscr_ratio)
                        : '—'}
                    </p>
                    {assessmentDscr?.indicative_only && (
                      <p className="mt-1 text-[11px] font-medium text-[#8E4326]">
                        Indicative / proxy only
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-4 py-5 text-xs leading-relaxed text-[#68736B]">
                Assessments run only when you request them on the Credit Readiness page. No
                financial metrics are calculated locally on the dashboard.
              </p>
            )}
          </Card>

          {/* Cash-flow visualization */}
          {activeBusinessRecords.length > 0 && (
            <Card
              title="Cash-Flow Trend"
              subtitle="Reported revenue, expenses, and existing monthly debt"
              action={
                <Button variant="outline" size="sm" onClick={() => navigate('/app/financials')}>
                  Manage Records
                </Button>
              }
            >
              <RevenueExpenseChart records={activeBusinessRecords} />
            </Card>
          )}

          {/* Business Profile Summary */}
          <Card
            title="Business Profile Summary"
            subtitle={
              activeBusiness
                ? `${activeBusiness.district}, ${activeBusiness.state}`
                : 'No business profile created yet'
            }
            action={
              activeBusiness && (
                <Button variant="outline" size="sm" onClick={() => navigate('/app/profile')}>
                  View &amp; Edit
                </Button>
              )
            }
          >
            {activeBusiness ? (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#68736B]">Business Name</dt>
                  <dd className="mt-0.5 font-medium text-[#242923]">
                    {activeBusiness.business_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#68736B]">Structure &amp; Sector</dt>
                  <dd className="mt-0.5 font-medium text-[#242923]">
                    {capitalizeLabel(activeBusiness.business_type)} •{' '}
                    {activeBusiness.industry_sector || 'General'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#68736B]">Udyam Registration</dt>
                  <dd className="mt-0.5 font-mono text-xs text-[#242923]">
                    {activeBusiness.udyam_registration_number || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#68736B]">Years in Operation</dt>
                  <dd className="mt-0.5 font-medium text-[#242923]">
                    {activeBusiness.years_in_operation ?? '—'} years
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                illustration={shopkeeperImg}
                illustrationAlt="Indian small business owner standing beside a neat counter and ledger book"
                icon={Building2}
                title="No business profile yet"
                description="Complete the guided onboarding wizard to create your business profile."
                action={
                  <Button size="sm" onClick={() => navigate('/app/onboarding')}>
                    Start Onboarding
                  </Button>
                }
              />
            )}
          </Card>

          {/* Financial Records Summary */}
          <Card
            title="Financial Records Summary"
            subtitle="Recorded cash-flow periods & debt obligations"
            action={
              <Button variant="outline" size="sm" onClick={() => navigate('/app/financials')}>
                Manage Records
              </Button>
            }
          >
            {activeBusinessRecords.length > 0 ? (
              <div className="divide-y divide-[#E5E7DF]">
                {activeBusinessRecords.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#242923]">
                        {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                      </p>
                      <p className="text-xs text-[#68736B]">
                        {capitalizeLabel(rec.period_type)} • {capitalizeLabel(rec.source_type)}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-semibold text-[#173F35]">Rev: {formatINR(rec.revenue)}</p>
                      <p className="text-xs text-[#68736B]">
                        Exp: {formatINR(rec.expenses)} • Debt: {formatINR(rec.existing_monthly_debt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                illustration={documentsImg}
                illustrationAlt="Organized business folders, stitched ledger book, and financial statement sheets"
                icon={IndianRupee}
                title="No financial records added"
                description="Add your monthly or quarterly revenue, expenses, and existing EMI obligations."
                action={
                  <Button size="sm" onClick={() => navigate('/app/financials')}>
                    Add Financial Record
                  </Button>
                }
              />
            )}
          </Card>

          {/* Illustrative Schemes Preview */}
          <Card
            title="Illustrative Government Credit Schemes"
            subtitle="Preview only — scheme recommendation engine not yet connected"
            action={
              <Button variant="outline" size="sm" onClick={() => navigate('/app/schemes')}>
                Explore Schemes
              </Button>
            }
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {ILLUSTRATIVE_SCHEMES.map((scheme) => (
                <div
                  key={scheme.id}
                  className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-3.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <Landmark className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                    <Badge variant="demo">Illustrative</Badge>
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-[#242923]">{scheme.shortName}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#68736B]">
                    {scheme.coverage}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6 lg:col-span-5">
          <Card title="Readiness Checklist" subtitle="Steps to prepare your profile">
            <ul className="space-y-2.5 text-sm">
              {onboardingSteps.map((step) => (
                <li
                  key={step.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] px-3.5 py-2.5"
                >
                  <span
                    className={
                      step.done ? 'text-xs font-medium text-[#173F35]' : 'text-xs text-[#68736B]'
                    }
                  >
                    {step.label}
                  </span>
                  <Badge variant={step.done ? 'success' : 'neutral'}>
                    {step.done ? 'Done' : 'Pending'}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Quick Actions">
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => navigate('/app/readiness')}
                className="flex items-center justify-between rounded-lg border border-[#E5E7DF] bg-white px-3.5 py-2.5 text-left text-sm font-medium text-[#242923] transition hover:border-[#28785B]/40 hover:bg-[#EDF3ED]/60"
              >
                <span>Open Credit Readiness Assessment</span>
                <ArrowRight className="h-4 w-4 text-[#68736B]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/emi-calculator')}
                className="flex items-center justify-between rounded-lg border border-[#E5E7DF] bg-white px-3.5 py-2.5 text-left text-sm font-medium text-[#242923] transition hover:border-[#28785B]/40 hover:bg-[#EDF3ED]/60"
              >
                <span>Estimate Loan EMI Schedule</span>
                <ArrowRight className="h-4 w-4 text-[#68736B]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/consent')}
                className="flex items-center justify-between rounded-lg border border-[#E5E7DF] bg-white px-3.5 py-2.5 text-left text-sm font-medium text-[#242923] transition hover:border-[#28785B]/40 hover:bg-[#EDF3ED]/60"
              >
                <span>Manage Data Consent</span>
                <ArrowRight className="h-4 w-4 text-[#68736B]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/onboarding')}
                className="flex items-center justify-between rounded-lg border border-[#E5E7DF] bg-white px-3.5 py-2.5 text-left text-sm font-medium text-[#242923] transition hover:border-[#28785B]/40 hover:bg-[#EDF3ED]/60"
              >
                <span>Onboard Another Business</span>
                <ArrowRight className="h-4 w-4 text-[#68736B]" aria-hidden="true" />
              </button>
            </div>
          </Card>

          <Card
            title="Recent Audit Activity"
            subtitle="From backend audit ledger"
            action={<Activity className="h-4 w-4 text-[#68736B]" aria-hidden="true" />}
          >
            {auditLogs.length > 0 ? (
              <ul className="space-y-3">
                {auditLogs.slice(0, 5).map((item) => (
                  <li key={item.id} className="border-l-2 border-[#28785B]/45 pl-3 text-xs">
                    <p className="font-semibold text-[#242923]">
                      {capitalizeLabel(item.action || 'Activity')}
                    </p>
                    <p className="mt-0.5 text-[#68736B]">
                      {item.entity_type ? `${capitalizeLabel(item.entity_type)} • ` : ''}
                      {formatDateTime(item.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#68736B]">No audit activity recorded yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
