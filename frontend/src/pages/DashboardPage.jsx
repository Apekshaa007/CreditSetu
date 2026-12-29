import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  Landmark,
  PlusCircle,
  ShieldCheck,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { checkBackendHealth } from '../services/api.js';
import { formatINR, formatDate, formatDateTime, capitalizeLabel } from '../utils/formatters.js';
import { ILLUSTRATIVE_SCHEMES } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/States.jsx';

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

  const activeConsents = consents.filter((c) => c.status === 'granted' || c.status === 'active');
  const latestRecord = activeBusinessRecords[0] || null;
  const userEmail = backendUser?.email || user?.email || '';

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

  return (
    <div className="space-y-6">
      <ErrorBanner title="Unable to load workspace data" message={error} onRetry={() => refreshAll()} />

      {/* Welcome Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {activeBusiness ? `Welcome, ${activeBusiness.business_name}` : 'Welcome to CreditSetu'}
            </h1>
            {apiConnected === true && <Badge variant="success">Backend Connected</Badge>}
            {apiConnected === false && <Badge variant="warning">Backend Unreachable</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {userEmail ? `Signed in as ${userEmail}. ` : ''}
            Manage your business profile, financial records in ₹, and data consent.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/app/onboarding')}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            New Business
          </Button>
          <Button size="sm" onClick={() => navigate('/app/financials')}>
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
            Record Financials
          </Button>
        </div>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Onboarding Progress</span>
            <ClipboardCheck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{progressPct}%</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {completedCount} of {onboardingSteps.length} steps complete
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Financial Records</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {activeBusinessRecords.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {latestRecord
              ? `Latest rev: ${formatINR(latestRecord.revenue)} (${formatDate(latestRecord.period_end)})`
              : 'No financial records yet'}
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Credit Readiness</span>
            <ShieldCheck className="h-4 w-4 text-purple-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-lg font-bold text-slate-900">Preview</span>
            <Badge variant="demo">Demo</Badge>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Live evaluation endpoint not yet connected
          </p>
        </Card>

        <Card className="p-0" bodyClassName="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Consents</span>
            <FileCheck2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {activeConsents.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {activeConsents.length > 0
              ? 'Append-only consent permissions active'
              : 'No active data permissions'}
          </p>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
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
                  View & Edit
                </Button>
              )
            }
          >
            {activeBusiness ? (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Business Name</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeBusiness.business_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Structure & Sector</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {capitalizeLabel(activeBusiness.business_type)} • {activeBusiness.industry_sector}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Udyam Registration</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-800">
                    {activeBusiness.udyam_registration_number || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Years in Operation</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeBusiness.years_in_operation} years
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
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
              <div className="space-y-3">
                {activeBusinessRecords.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {capitalizeLabel(rec.period_type)} • {capitalizeLabel(rec.source_type)}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-semibold text-slate-900">Rev: {formatINR(rec.revenue)}</p>
                      <p className="text-xs text-slate-500">
                        Exp: {formatINR(rec.expenses)} • Debt: {formatINR(rec.existing_monthly_debt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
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
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="flex items-center justify-between gap-1">
                    <Landmark className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <Badge variant="demo">Illustrative</Badge>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-900">{scheme.shortName}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{scheme.coverage}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card title="Readiness Checklist" subtitle="Steps to prepare your profile">
            <ul className="space-y-2.5 text-sm">
              {onboardingSteps.map((step) => (
                <li
                  key={step.label}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                >
                  <span className={step.done ? 'font-medium text-slate-900' : 'text-slate-600'}>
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
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
              >
                <span>View Credit Readiness Preview</span>
                <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/consent')}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
              >
                <span>Manage Data Consent</span>
                <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/onboarding')}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
              >
                <span>Onboard Another Business</span>
                <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </button>
            </div>
          </Card>

          <Card
            title="Recent Audit Activity"
            subtitle="From backend audit ledger"
            action={<Activity className="h-4 w-4 text-slate-400" aria-hidden="true" />}
          >
            {auditLogs.length > 0 ? (
              <ul className="space-y-3">
                {auditLogs.slice(0, 5).map((item) => (
                  <li key={item.id} className="border-l-2 border-indigo-200 pl-3 text-xs">
                    <p className="font-semibold text-slate-800">
                      {capitalizeLabel(item.action || item.event_type || 'Activity')}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {item.resource_type ? `${capitalizeLabel(item.resource_type)} • ` : ''}
                      {formatDateTime(item.created_at || item.timestamp)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No audit activity recorded yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
