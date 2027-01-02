import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';

const TOTAL_SLIDES = 7;

const SLIDE_TITLES = [
  'Welcome to CreditSetu',
  'Who Can Benefit from CreditSetu?',
  'How CreditSetu Works',
  'Getting Started and Account Setup',
  'Using CreditSetu',
  'Security, Privacy and Data Protection',
  "You're Ready to Get Started!",
];

export default function HowItWorksPage() {
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slideNumber = currentSlide + 1;
  const progressPct = Math.round((slideNumber / TOTAL_SLIDES) * 100);

  function goPrev() {
    setCurrentSlide((prev) => Math.max(0, prev - 1));
  }

  function goNext() {
    setCurrentSlide((prev) => Math.min(TOTAL_SLIDES - 1, prev + 1));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">How It Works</h1>
            <p className="text-xs text-slate-500">
              A quick, step-by-step guide to using CreditSetu
            </p>
          </div>
        </div>
        <Badge variant="info" className="tabular-nums">
          {slideNumber} of {TOTAL_SLIDES}
        </Badge>
      </div>

      {/* Progress Bar & 7-Step Indicator */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div
          className="grid grid-cols-7 gap-1.5"
          role="tablist"
          aria-label="Guide slides"
        >
          {SLIDE_TITLES.map((title, idx) => {
            const isActive = idx === currentSlide;
            const isVisited = idx < currentSlide;
            return (
              <button
                key={title}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${idx + 1}: ${title}`}
                onClick={() => setCurrentSlide(idx)}
                className={`flex items-center justify-center rounded-lg py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : isVisited
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-slate-100'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Slide Content */}
      <Card>
        <div key={currentSlide} className="space-y-6">
          {/* Slide 1: Welcome to CreditSetu */}
          {currentSlide === 0 && (
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <Badge variant="info">Step 1 • Overview</Badge>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Welcome to CreditSetu
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  CreditSetu is a financial information and business-readiness platform built to
                  help Indian micro and small businesses organize their records in one clear place.
                </p>
                <p className="text-sm leading-relaxed text-slate-600">
                  Instead of scattered notebooks or confusing paperwork, you can keep your business
                  profile, monthly sales and expenses in ₹, and data-sharing permissions neatly
                  structured.
                </p>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">What you will learn in this guide:</p>
                  <ul className="mt-2 space-y-1.5">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      Who CreditSetu is designed for and how the workflow fits together
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      How to set up your business profile and record ₹ cash flows
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      How your data permissions and consent controls work
                    </li>
                  </ul>
                </div>
              </div>
              <div className="flex items-center justify-center md:col-span-5">
                <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">
                    CS
                  </div>
                  <p className="mt-4 text-sm font-semibold text-slate-900">
                    Organized MSME Records
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] text-slate-600">
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <Building2 className="mx-auto h-4 w-4 text-indigo-600" aria-hidden="true" />
                      <span className="mt-1 block">Profile</span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <IndianRupee className="mx-auto h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="mt-1 block">Cash Flow</span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <FileCheck2 className="mx-auto h-4 w-4 text-indigo-600" aria-hidden="true" />
                      <span className="mt-1 block">Consent</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Slide 2: Who Can Benefit */}
          {currentSlide === 1 && (
            <div className="space-y-5">
              <div>
                <Badge variant="info">Step 2 • Intended Users</Badge>
                <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
                  Who Can Benefit from CreditSetu?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  CreditSetu is built for users who want a simple, trustworthy way to organize
                  business and financial details.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">
                    Small Businesses & Entrepreneurs
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Tailors, metal fabricators, dairy owners, and other micro-enterprises can keep
                    registration IDs and monthly sales/expense records together.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">
                    Individual Proprietors
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    First-time formal credit seekers can track revenue, operating costs, and
                    existing EMIs clearly in ₹ before approaching a bank.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">
                    Advisors & Stakeholders
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Mentors and financial facilitators can help owners review structured records
                    and understand illustrative scheme requirements.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Slide 3: How CreditSetu Works */}
          {currentSlide === 2 && (
            <div className="space-y-5">
              <div>
                <Badge variant="info">Step 3 • Application Workflow</Badge>
                <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
                  How CreditSetu Works
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Follow these five simple steps inside the application to organize your profile.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-5">
                {[
                  {
                    step: '1',
                    title: 'Sign In',
                    desc: 'Create or access your account.',
                  },
                  {
                    step: '2',
                    title: 'Onboard',
                    desc: 'Add business, location & IDs.',
                  },
                  {
                    step: '3',
                    title: 'Log ₹ Data',
                    desc: 'Enter revenue, costs & EMIs.',
                  },
                  {
                    step: '4',
                    title: 'Set Consent',
                    desc: 'Choose data permissions.',
                  },
                  {
                    step: '5',
                    title: 'Review',
                    desc: 'View dashboard & previews.',
                  },
                ].map((item, idx) => (
                  <div
                    key={item.step}
                    className="relative flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div>
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white tabular-nums">
                        {item.step}
                      </span>
                      <h3 className="mt-2.5 text-xs font-semibold text-slate-900">{item.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
                    </div>
                    {idx < 4 && (
                      <ArrowRight
                        className="mt-2 hidden h-3.5 w-3.5 text-slate-400 sm:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Slide 4: Getting Started and Account Setup */}
          {currentSlide === 3 && (
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <Badge variant="info">Step 4 • Account Setup</Badge>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Getting Started and Account Setup
                </h2>
                <ol className="space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 tabular-nums">
                      1
                    </span>
                    <span>
                      <strong>Open CreditSetu</strong> and choose <strong>Sign Up</strong> (for new
                      users) or <strong>Sign In</strong> (for existing users).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 tabular-nums">
                      2
                    </span>
                    <span>
                      <strong>Verify your email</strong> if email confirmation is enabled on your
                      account, then sign in to reach your Dashboard.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 tabular-nums">
                      3
                    </span>
                    <span>
                      <strong>Complete Business Onboarding</strong> using the 4-step form (basics,
                      location, Udyam/GSTIN & contact details, and review).
                    </span>
                  </li>
                </ol>
              </div>
              <div className="flex items-center justify-center md:col-span-5">
                <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Account Registration</p>
                      <p className="text-[11px] text-slate-500">Email + Password</p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2 text-[11px] text-slate-600">
                    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
                      1. Enter Full Name & Email
                    </div>
                    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
                      2. Confirm Email (if enabled)
                    </div>
                    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
                      3. Open Dashboard & Onboard
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Slide 5: Using CreditSetu */}
          {currentSlide === 4 && (
            <div className="space-y-5">
              <div>
                <Badge variant="info">Step 5 • Everyday Features</Badge>
                <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
                  Using CreditSetu
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Every implemented feature is available from the left sidebar:
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-900">Dashboard</h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Shows your onboarding progress, latest ₹ financial summary, active consents,
                    and recent audit activity at a glance.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Onboarding & Business Profile
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Add your business details once and update them anytime from Business Profile.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2">
                    <IndianRupee className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-900">Financial Records</h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Log monthly, quarterly, or annual revenue, expenses, and existing EMIs in ₹, and
                    view your cash-flow comparison chart.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-900">Consent & Previews</h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Grant or withdraw permissions in Consent & Data. Credit Readiness and Credit
                    Schemes are currently available in Demo / Preview mode.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Slide 6: Security, Privacy and Data Protection */}
          {currentSlide === 5 && (
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <Badge variant="info">Step 6 • Privacy & Control</Badge>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Security, Privacy and Data Protection
                </h2>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                    <span>
                      <strong>Private Account Access:</strong> Your workspace is protected by
                      account authentication. Keep your email and password private.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>
                      <strong>Explicit Consent Control:</strong> You decide which permissions to
                      grant, and withdrawing consent requires an explicit confirmation step.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                    <span>
                      <strong>Review Before Submitting:</strong> Double-check your business and ₹
                      financial figures before saving. Verified records are locked to protect
                      record integrity.
                    </span>
                  </li>
                </ul>
              </div>
              <div className="flex items-center justify-center md:col-span-5">
                <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    Consent-First Ledger
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Every consent grant and withdrawal is recorded with a timestamp so you always
                    know your current permission status.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Slide 7: Ready to Get Started */}
          {currentSlide === 6 && (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <Badge variant="success">Step 7 • Complete</Badge>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  You&apos;re Ready to Get Started!
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                  You now know how to set up your business profile, record ₹ financial entries,
                  manage your data consent, and explore readiness previews.
                </p>
              </div>

              <div className="mx-auto grid max-w-2xl gap-3 text-left sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">1. Visit the Dashboard</p>
                  <p className="mt-1 text-slate-600">
                    Check your onboarding checklist and recent activity.
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">2. Complete Your Setup</p>
                  <p className="mt-1 text-slate-600">
                    Add your business profile, financial records, and consent preferences.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Button size="lg" onClick={() => navigate('/app/dashboard')}>
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {/* Slide Navigation Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <Button variant="outline" onClick={goPrev} disabled={currentSlide === 0}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>

            {currentSlide < TOTAL_SLIDES - 1 ? (
              <Button onClick={goNext}>
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={() => navigate('/app/dashboard')}>
                Go to Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
