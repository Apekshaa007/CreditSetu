import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Lock,
  Mic,
  Scale,
  Shield,
  Sparkles,
} from 'lucide-react';
import { checkBackendHealth, getApiBaseUrl } from '../services/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { validateAuthForm } from '../utils/validators.js';
import BrandMark from '../components/brand/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Badge from '../components/ui/Badge.jsx';

import tailorImg from '../assets/illustrations/tailor.jpg';
import fabricatorImg from '../assets/illustrations/fabricator.jpg';
import dairyImg from '../assets/illustrations/dairy.jpg';
import shopkeeperImg from '../assets/illustrations/shopkeeper.jpg';
import documentsImg from '../assets/illustrations/documents.jpg';
import analysisImg from '../assets/illustrations/analysis.jpg';

const BUSINESS_SHOWCASE = [
  {
    name: 'Tailoring & Apparel',
    description: 'Boutiques, bespoke tailors, and garment job-work units tracking seasonal orders.',
    image: tailorImg,
    alt: 'Editorial illustration of an Indian tailor working at a sewing machine beside folded fabrics',
  },
  {
    name: 'Metal Fabrication',
    description: 'Grill, gate, shutter, and welding workshops managing material costs and EMIs.',
    image: fabricatorImg,
    alt: 'Editorial illustration of an Indian metal fabrication workshop owner measuring a steel frame',
  },
  {
    name: 'Dairy & Allied Units',
    description: 'Daily milk collection, chilling, and local supply ledgers with steady inflows.',
    image: dairyImg,
    alt: 'Editorial illustration of an Indian dairy business owner recording collection beside steel milk cans',
  },
  {
    name: 'Neighborhood Retail',
    description: 'Kirana and small traders organizing digital receipts, inventory, and cash books.',
    image: shopkeeperImg,
    alt: 'Editorial illustration of an Indian small shopkeeper behind a tidy counter with ledger book',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Build your business profile',
    detail: 'Capture structure, sector, location, and optional Udyam or GSTIN details in four calm steps.',
  },
  {
    num: '02',
    title: 'Organise ₹ cash-flow records',
    detail: 'Log monthly or quarterly sales, operating expenses, and existing EMIs with source labels.',
  },
  {
    num: '03',
    title: 'Run deterministic intelligence',
    detail: 'Compute exact Decimal-precision EMI, FOIR, DSCR, and cross-source triangulation on the backend.',
  },
  {
    num: '04',
    title: 'Stay in control with consent',
    detail: 'Review assumptions, limitations, and grant or withdraw purpose-specific permissions anytime.',
  },
];

const SAMPLE_CASHFLOW = [
  { month: 'Jul', rev: 76, exp: 48, debt: 12 },
  { month: 'Aug', rev: 84, exp: 51, debt: 12 },
  { month: 'Sep', rev: 72, exp: 49, debt: 12 },
  { month: 'Oct', rev: 96, exp: 56, debt: 12 },
];

export default function LandingAuthPage() {
  const navigate = useNavigate();
  const authCardRef = useRef(null);
  const {
    isAuthenticated,
    isConfigured,
    user,
    backendUser,
    authError,
    clearAuthError,
    signIn,
    signUp,
    signOut,
  } = useAuth();

  const [authMode, setAuthMode] = useState('signin');
  const [formData, setFormData] = useState({ fullName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState({ type: 'idle', message: '' });
  const [healthState, setHealthState] = useState({ status: 'idle', message: '' });

  function focusAuth(mode) {
    setAuthMode(mode);
    setErrors({});
    setSubmitFeedback({ type: 'idle', message: '' });
    clearAuthError();
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleHealthCheck() {
    setHealthState({ status: 'checking', message: 'Checking backend API...' });
    try {
      const data = await checkBackendHealth();
      setHealthState({
        status: 'healthy',
        message: `Connected — ${data.service} (${data.version}) is ${data.status}.`,
      });
    } catch (error) {
      setHealthState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Unable to reach backend API.',
      });
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    if (!isConfigured) return;

    const validationErrors = validateAuthForm({ mode: authMode, ...formData });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    setSubmitFeedback({ type: 'idle', message: '' });
    clearAuthError();

    try {
      if (authMode === 'signin') {
        await signIn({ email: formData.email.trim(), password: formData.password });
        navigate('/app/dashboard');
      } else {
        const result = await signUp({
          email: formData.email.trim(),
          password: formData.password,
          fullName: formData.fullName.trim(),
        });
        if (result?.session) {
          navigate('/app/dashboard');
        } else {
          setSubmitFeedback({
            type: 'success',
            message:
              'Account created. Please verify your email address if required by Supabase, then sign in.',
          });
        }
      }
    } catch (error) {
      setSubmitFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Authentication failed.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const displayedError = submitFeedback.type === 'error' ? submitFeedback.message : authError;

  return (
    <div className="min-h-dvh bg-[#F8F7F1] text-[#242923]">
      {/* Sticky Editorial Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7DF] bg-[#F8F7F1]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="shrink-0">
            <BrandMark />
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#4E5951] md:flex">
            <a href="#product" className="transition hover:text-[#173F35]">
              Product
            </a>
            <a href="#how-it-works" className="transition hover:text-[#173F35]">
              How it works
            </a>
            <a href="#features" className="transition hover:text-[#173F35]">
              Features
            </a>
            <a href="#trust" className="transition hover:text-[#173F35]">
              Consent &amp; Trust
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Button size="sm" onClick={() => navigate('/app/dashboard')}>
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => focusAuth('signin')}
                  className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-[#173F35] transition hover:bg-[#EDF3ED] sm:inline-flex"
                >
                  Sign in
                </button>
                <Button size="sm" onClick={() => focusAuth('signup')}>
                  Get started
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Editorial Hero Section */}
        <section className="surface-grain border-b border-[#E5E7DF]">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
            <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#CEDCCB] bg-[#EDF3ED] px-3 py-1 text-[11px] font-medium text-[#173F35]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#28785B]" aria-hidden="true" />
                  Frontend Running • Foundation Ready
                </div>

                <h1 className="mt-5 font-serif text-[clamp(2.35rem,4.6vw,3.75rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[#173F35]">
                  Make your business financially understood.
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4E5951] sm:text-[17px]">
                  Organise your business records, understand your cash flow, and explore credit
                  readiness with transparent financial intelligence built for Indian small
                  businesses.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {isAuthenticated ? (
                    <Button size="lg" onClick={() => navigate('/app/dashboard')}>
                      Open Your Workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button size="lg" onClick={() => focusAuth('signup')}>
                      Get Started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                  <a
                    href="#product"
                    className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-[#D1D5C9] bg-white px-5 py-2.5 text-sm font-medium text-[#242923] transition hover:border-[#173F35]/40 hover:bg-[#F1EFE6]"
                  >
                    Explore the Platform
                  </a>
                </div>

                {/* Hero Editorial Illustration */}
                <figure className="mt-8 overflow-hidden rounded-xl border border-[#E5E7DF] bg-[#F8F7F1]">
                  <div className="illustration-frame aspect-[16/9] w-full overflow-hidden bg-[#F8F7F1]">
                    <img
                      src={tailorImg}
                      alt="Indian tailor working calmly at a classic sewing machine with fabrics and ledger notebook"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7DF] bg-white/80 px-4 py-2.5 text-[11px] text-[#68736B]">
                    <span>Built for tailors, workshops, dairy owners &amp; local retailers across India</span>
                    <span className="font-medium text-[#173F35]">INR (₹) • Consent-first</span>
                  </figcaption>
                </figure>
              </div>

              {/* Right Column: Authentication Surface */}
              <div className="lg:col-span-5 lg:sticky lg:top-[88px]" ref={authCardRef}>
                <section
                  aria-label="Authentication"
                  className="rounded-xl border border-[#D1D5C9] bg-white p-6 shadow-[0_6px_24px_rgba(23,63,53,0.06)] sm:p-7"
                >
                  {isAuthenticated ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-serif text-xl font-medium text-[#173F35]">
                          Active Session
                        </h2>
                        <Badge variant="success">Authenticated</Badge>
                      </div>
                      <p className="text-sm leading-relaxed text-[#4E5951]">
                        Signed in as{' '}
                        <span className="font-semibold text-[#242923]">
                          {backendUser?.user?.email || user?.email || 'MSME User'}
                        </span>
                        .
                      </p>
                      <div className="flex flex-col gap-2.5 pt-2">
                        <Button onClick={() => navigate('/app/dashboard')}>
                          Go to Dashboard
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" onClick={signOut}>
                          Sign Out
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-[#173F35]">
                            {authMode === 'signin' ? 'Sign in to CreditSetu' : 'Create MSME Account'}
                          </h2>
                          <p className="mt-1 text-xs text-[#68736B]">
                            Access your business workspace and financial ledger.
                          </p>
                        </div>
                        <Badge variant={isConfigured ? 'success' : 'warning'}>
                          {isConfigured ? 'Auth Ready' : 'Config Required'}
                        </Badge>
                      </div>

                      {!isConfigured && (
                        <div
                          role="alert"
                          className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#E8C5B6] bg-[#F8ECE6] p-3 text-xs text-[#7A371E]"
                        >
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-semibold">Supabase Configuration Required</p>
                            <p className="mt-0.5 text-[#8E4326]">
                              Set <code>VITE_SUPABASE_URL</code> and{' '}
                              <code>VITE_SUPABASE_ANON_KEY</code> in your frontend environment to
                              enable sign-in and sign-up.
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="mt-5 grid grid-cols-2 rounded-lg border border-[#E5E7DF] bg-[#F1EFE6] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signin');
                            setErrors({});
                            setSubmitFeedback({ type: 'idle', message: '' });
                            clearAuthError();
                          }}
                          className={`rounded-md py-2 text-xs font-medium transition ${
                            authMode === 'signin'
                              ? 'bg-white text-[#173F35] shadow-[0_1px_2px_rgba(23,63,53,0.08)]'
                              : 'text-[#68736B] hover:text-[#173F35]'
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signup');
                            setErrors({});
                            setSubmitFeedback({ type: 'idle', message: '' });
                            clearAuthError();
                          }}
                          className={`rounded-md py-2 text-xs font-medium transition ${
                            authMode === 'signup'
                              ? 'bg-white text-[#173F35] shadow-[0_1px_2px_rgba(23,63,53,0.08)]'
                              : 'text-[#68736B] hover:text-[#173F35]'
                          }`}
                        >
                          Sign Up
                        </button>
                      </div>

                      <form onSubmit={handleAuthSubmit} noValidate className="mt-5 space-y-4">
                        {authMode === 'signup' && (
                          <Input
                            id="auth-fullname"
                            label="Full Name"
                            required
                            autoComplete="name"
                            placeholder="e.g., Ramesh Sharma"
                            value={formData.fullName}
                            onChange={(e) =>
                              setFormData({ ...formData, fullName: e.target.value })
                            }
                            error={errors.fullName}
                            disabled={!isConfigured || submitting}
                          />
                        )}

                        <Input
                          id="auth-email"
                          type="email"
                          label="Email Address"
                          required
                          autoComplete="email"
                          placeholder="owner@business.in"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          error={errors.email}
                          disabled={!isConfigured || submitting}
                        />

                        <Input
                          id="auth-password"
                          type="password"
                          label="Password"
                          required
                          autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                          placeholder="Minimum 8 characters"
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          error={errors.password}
                          disabled={!isConfigured || submitting}
                        />

                        {displayedError && (
                          <p
                            role="alert"
                            className="rounded-lg border border-[#E5C1C1] bg-[#FAEDED] px-3 py-2 text-xs text-[#8C2D2D]"
                          >
                            {displayedError}
                          </p>
                        )}

                        {submitFeedback.type === 'success' && (
                          <p
                            role="status"
                            className="rounded-lg border border-[#C5DBC9] bg-[#E6F0E8] px-3 py-2 text-xs text-[#173F35]"
                          >
                            {submitFeedback.message}
                          </p>
                        )}

                        <Button
                          type="submit"
                          loading={submitting}
                          disabled={!isConfigured || submitting}
                          className="w-full"
                        >
                          {authMode === 'signin' ? 'Sign In' : 'Create Account'}
                        </Button>
                      </form>

                      <p className="mt-4 border-t border-[#E5E7DF] pt-3.5 text-[11px] leading-relaxed text-[#68736B]">
                        Authentication is verified via Supabase JWT. CreditSetu never shares your
                        records without explicit consent.
                      </p>
                    </>
                  )}
                </section>
              </div>
            </div>
          </div>
        </section>

        {/* Product Preview Composition (Clearly Labelled Illustrative Sample Data) */}
        <section id="product" className="border-b border-[#E5E7DF] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#28785B]">
                  Inside the Platform
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#173F35] sm:text-4xl">
                  A calm, auditable view of every rupee.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#68736B]">
                  Preview how CreditSetu organizes monthly cash flows, FOIR and DSCR indicators,
                  EMI estimates, and financial record trails in one structured workspace.
                </p>
              </div>
              <Badge variant="demo">Illustrative Sample Data Only — Not Real User Data</Badge>
            </div>

            <div className="mt-10 overflow-hidden rounded-xl border border-[#D1D5C9] bg-[#F8F7F1] shadow-[0_12px_36px_rgba(23,63,53,0.06)]">
              {/* Mock workspace top bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7DF] bg-[#173F35] px-5 py-3 text-xs text-[#F8F7F1]">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C76D4B]" aria-hidden="true" />
                  <span className="font-medium">Sample Workspace — Kaveri Garment Unit (Gwalior)</span>
                </div>
                <span className="rounded bg-white/12 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#DCE8DD]">
                  Illustrative Preview
                </span>
              </div>

              <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-12">
                {/* Left: Cash-flow overview */}
                <div className="space-y-5 lg:col-span-7">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-[#E5E7DF] bg-white p-3.5">
                      <p className="text-[10.5px] uppercase tracking-wide text-[#68736B]">
                        Sample Revenue
                      </p>
                      <p className="mt-1 font-serif text-lg font-semibold tabular-nums text-[#173F35] sm:text-xl">
                        ₹96,000
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7DF] bg-white p-3.5">
                      <p className="text-[10.5px] uppercase tracking-wide text-[#68736B]">
                        Sample Expenses
                      </p>
                      <p className="mt-1 font-serif text-lg font-semibold tabular-nums text-[#C76D4B] sm:text-xl">
                        ₹56,000
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7DF] bg-white p-3.5">
                      <p className="text-[10.5px] uppercase tracking-wide text-[#68736B]">
                        Sample EMI
                      </p>
                      <p className="mt-1 font-serif text-lg font-semibold tabular-nums text-[#5552A6] sm:text-xl">
                        ₹8,885
                      </p>
                    </div>
                  </div>

                  {/* Sample bar visualization */}
                  <div className="rounded-lg border border-[#E5E7DF] bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#242923]">
                        Monthly Cash Flow (Illustrative)
                      </span>
                      <span className="flex items-center gap-3 text-[11px] text-[#68736B]">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-[2px] bg-[#28785B]" aria-hidden="true" />
                          Sales
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-[2px] bg-[#C76D4B]" aria-hidden="true" />
                          Costs
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-[2px] bg-[#5552A6]" aria-hidden="true" />
                          Debt
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-3 pt-2">
                      {SAMPLE_CASHFLOW.map((m) => (
                        <div key={m.month} className="space-y-1.5">
                          <div className="flex h-28 items-end justify-center gap-1 rounded-md bg-[#F8F7F1] px-2 pt-3 pb-1">
                            <div
                              className="w-2.5 rounded-t-[2px] bg-[#28785B]"
                              style={{ height: `${m.rev}%` }}
                              aria-hidden="true"
                            />
                            <div
                              className="w-2.5 rounded-t-[2px] bg-[#C76D4B]"
                              style={{ height: `${m.exp}%` }}
                              aria-hidden="true"
                            />
                            <div
                              className="w-2.5 rounded-t-[2px] bg-[#5552A6]"
                              style={{ height: `${m.debt}%` }}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-center text-[11px] font-medium text-[#68736B]">
                            {m.month}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sample Financial Record Summary */}
                  <div className="rounded-lg border border-[#E5E7DF] bg-white p-4 text-xs">
                    <p className="mb-2.5 font-semibold text-[#242923]">
                      Financial Record Summary (Sample Entries)
                    </p>
                    <div className="divide-y divide-[#E5E7DF]">
                      <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium text-[#242923]">Oct 2026 • Bank Statement</span>
                        <span className="flex items-center gap-2">
                          <Badge variant="success">Verified</Badge>
                          <span className="font-mono tabular-nums text-[#242923]">₹96,000</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium text-[#242923]">Sep 2026 • Self-Declared</span>
                        <span className="flex items-center gap-2">
                          <Badge variant="neutral">Unverified</Badge>
                          <span className="font-mono tabular-nums text-[#242923]">₹72,000</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Ratios + EMI preview */}
                <div className="flex flex-col gap-4 lg:col-span-5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#E5E7DF] bg-white p-4">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                          Sample FOIR
                        </span>
                        <Badge variant="info">Explicit</Badge>
                      </div>
                      <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#173F35]">
                        28.40%
                      </p>
                      <p className="mt-1 text-[11px] text-[#68736B]">Unverified override basis</p>
                    </div>
                    <div className="rounded-lg border border-dashed border-[#C76D4B] bg-[#F8ECE6]/60 p-4">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8E4326]">
                          Sample DSCR
                        </span>
                        <Badge variant="warning">Proxy</Badge>
                      </div>
                      <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#8E4326]">
                        2.1500x
                      </p>
                      <p className="mt-1 text-[11px] text-[#8E4326]">Indicative only — not actual</p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E5E7DF] bg-white p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#242923]">EMI Estimate Preview</span>
                      <span className="text-[11px] text-[#68736B]">₹1L @ 12% • 12 mo</span>
                    </div>
                    <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-[#F1EFE6]">
                      <div className="w-[93%] bg-[#28785B]" aria-hidden="true" />
                      <div className="w-[7%] bg-[#C76D4B]" aria-hidden="true" />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums text-[#68736B]">
                      <span>Principal: ₹1,00,000.00</span>
                      <span>Interest: ₹6,618.53</span>
                    </div>
                  </div>

                  <div className="illustration-frame mt-auto flex items-center gap-4 rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-3">
                    <img
                      src={analysisImg}
                      alt="Editorial illustration of financial charts, magnifying glass, and balanced scale"
                      className="h-24 w-28 shrink-0 rounded-md object-contain"
                      loading="lazy"
                    />
                    <p className="text-xs leading-relaxed text-[#4E5951]">
                      Every real metric in your workspace is computed strictly by the Python backend
                      using exact <code>Decimal</code> arithmetic and carries explicit basis labels.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Financial Intelligence Capabilities (Asymmetric Editorial Splits) */}
        <section id="features" className="border-b border-[#E5E7DF] bg-[#F8F7F1] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl space-y-16 px-4 sm:px-6">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C76D4B]">
                  Financial Intelligence
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#173F35] sm:text-4xl">
                  Deterministic numbers you can actually explain.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#4E5951] sm:text-[15px]">
                  Loan calculations never rely on black-box guesswork or AI approximations. CreditSetu
                  separates verified stored entries from caller-provided overrides and labels every
                  assumption plainly.
                </p>

                <ul className="mt-6 space-y-3.5 text-sm text-[#242923]">
                  <li className="flex items-start gap-3">
                    <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
                    <span>
                      <strong>Exact EMI reconciliation:</strong> Month-by-month reducing-balance
                      schedules reconcile final-installment rounding to zero balance.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
                    <span>
                      <strong>Cross-source triangulation:</strong> Compare bank statements, GST
                      summaries, and self-declared entries without double-counting.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#5552A6]" aria-hidden="true" />
                    <span>
                      <strong>Explainable AI boundary:</strong> Planned Google Gemini assistance
                      focuses on plain-language explanations — never eligibility decisions or math.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <figure className="illustration-frame overflow-hidden rounded-xl border border-[#E5E7DF] bg-white p-4">
                  <img
                    src={analysisImg}
                    alt="Editorial illustration depicting transparent cash-flow assessment and balanced scale"
                    className="aspect-[4/3] w-full object-contain"
                    loading="lazy"
                  />
                </figure>
              </div>
            </div>

            <div className="editorial-rule" />

            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-6">
                <figure className="illustration-frame overflow-hidden rounded-xl border border-[#E5E7DF] bg-white p-4">
                  <img
                    src={documentsImg}
                    alt="Editorial illustration of stitched ledger book, business folders, and statement sheets"
                    className="aspect-[4/3] w-full object-contain"
                    loading="lazy"
                  />
                </figure>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#28785B]">
                  Records &amp; Scheme Readiness
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#173F35] sm:text-4xl">
                  From scattered notebooks to an institutional ledger.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#4E5951] sm:text-[15px]">
                  Keep monthly revenue, expenses, and existing debt cleanly structured with source
                  attribution and verification locks. Review illustrative public scheme frameworks
                  like PMMY, CGTMSE, and state programs alongside your real business data.
                </p>
                <div className="mt-6 flex flex-wrap gap-3 text-xs text-[#4E5951]">
                  <span className="inline-flex items-center gap-2 rounded-md border border-[#E5E7DF] bg-white px-3 py-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#28785B]" aria-hidden="true" />
                    Verified-record edit locks
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-md border border-[#E5E7DF] bg-white px-3 py-2">
                    <Mic className="h-3.5 w-3.5 text-[#5552A6]" aria-hidden="true" />
                    Planned BHASHINI voice support
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-md border border-[#E5E7DF] bg-white px-3 py-2">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#C76D4B]" aria-hidden="true" />
                    Append-only audit trail
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How CreditSetu Works (Editorial Timeline) */}
        <section id="how-it-works" className="border-b border-[#E5E7DF] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#28785B]">
                How It Works
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#173F35] sm:text-4xl">
                Four clear steps from daily sales to structured readiness.
              </h2>
            </div>

            <ol className="mt-10 grid gap-8 border-t border-[#E5E7DF] pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => (
                <li key={step.num} className="space-y-2.5">
                  <span className="block font-serif text-3xl font-medium text-[#C76D4B]">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-[#173F35]">{step.title}</h3>
                  <p className="text-xs leading-relaxed text-[#68736B]">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Business Types Supported (Sage Gallery Band) */}
        <section className="border-b border-[#CEDCCB] bg-[#EDF3ED] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#173F35]">
                Who It&rsquo;s Built For
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#173F35] sm:text-4xl">
                Designed around real Indian micro and small enterprises.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {BUSINESS_SHOWCASE.map((biz) => (
                <article
                  key={biz.name}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#CEDCCB] bg-[#F8F7F1]"
                >
                  <div className="illustration-frame aspect-[4/3] w-full overflow-hidden border-b border-[#DCE8DD] bg-[#F8F7F1]">
                    <img
                      src={biz.image}
                      alt={biz.alt}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex-1 p-4">
                    <h3 className="font-serif text-lg font-medium text-[#173F35]">{biz.name}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4E5951]">
                      {biz.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Explainability & Consent-First Dark Forest Band */}
        <section id="trust" className="surface-forest-grain py-16 text-[#F8F7F1] lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#DCE8DD]/75">
                  Explainability &amp; Consent-First
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium leading-tight text-[#F8F7F1] sm:text-4xl">
                  Your business data stays yours — and every figure shows its work.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#DCE8DD]/85">
                  CreditSetu never invents a hidden credit score, never treats proxy estimates as
                  verified cash flow, and never shares data with lenders without your explicit,
                  revocable consent.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                <div className="rounded-xl border border-white/15 bg-white/6 p-5">
                  <Lock className="h-4 w-4 text-[#C76D4B]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#F8F7F1]">
                    Purpose-specific consent
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#DCE8DD]/80">
                    Every grant and withdrawal is recorded in an append-only ledger with timestamps
                    and policy versions.
                  </p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/6 p-5">
                  <Shield className="h-4 w-4 text-[#8EC5A9]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#F8F7F1]">
                    Clear data limitations
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#DCE8DD]/80">
                    Overlapping periods, mixed currencies, missing adjustments, and truncated
                    histories are flagged openly.
                  </p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/6 p-5 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F8F7F1]">
                      Strict separation of actual, explicit, and proxy figures
                    </h3>
                    <span className="rounded border border-white/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#DCE8DD]">
                      No auto-approval
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#DCE8DD]/80">
                    Caller-provided values are always marked Unverified. Proxy and incomplete
                    adjustments appear inside separate Indicative Only sections.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Backend Connectivity Check + Final CTA */}
        <section className="border-b border-[#E5E7DF] bg-[#F8F7F1] py-14">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-[#DCE8DD] bg-[#EDF3ED] p-7 sm:flex-row sm:items-center sm:p-9">
              <div className="max-w-xl">
                <h2 className="font-serif text-2xl font-medium text-[#173F35] sm:text-3xl">
                  Ready to bring clarity to your business records?
                </h2>
                <p className="mt-2 text-sm text-[#4E5951]">
                  Start organising monthly cash flows and explore transparent credit-readiness
                  metrics in minutes.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                {isAuthenticated ? (
                  <Button size="lg" onClick={() => navigate('/app/dashboard')}>
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button size="lg" onClick={() => focusAuth('signup')}>
                    Get Started Free
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>

            <section
              aria-label="Backend connectivity check"
              className="rounded-xl border border-[#E5E7DF] bg-white px-5 py-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#242923]">
                    Backend API Health Check
                  </h3>
                  <p className="mt-0.5 text-xs text-[#68736B]">
                    Target endpoint:{' '}
                    <code className="rounded bg-[#F1EFE6] px-1.5 py-0.5 font-mono text-[11px] text-[#173F35]">
                      {getApiBaseUrl()}/health
                    </code>
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleHealthCheck}
                  disabled={healthState.status === 'checking'}
                  loading={healthState.status === 'checking'}
                >
                  {healthState.status === 'checking' ? 'Checking...' : 'Check API Health'}
                </Button>
              </div>

              {healthState.status !== 'idle' && (
                <p
                  role="status"
                  className={`mt-3 rounded-lg px-3 py-2 text-xs ${
                    healthState.status === 'healthy'
                      ? 'border border-[#C5DBC9] bg-[#E6F0E8] text-[#173F35]'
                      : healthState.status === 'error'
                        ? 'border border-[#E5C1C1] bg-[#FAEDED] text-[#8C2D2D]'
                        : 'bg-[#F1EFE6] text-[#4E5951]'
                  }`}
                >
                  {healthState.message}
                </p>
              )}
            </section>
          </div>
        </section>
      </main>

      {/* Complete Editorial Footer */}
      <footer className="bg-[#F8F7F1] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 border-b border-[#E5E7DF] pb-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3 lg:col-span-2">
              <div className="flex items-center gap-2.5">
                <BrandMark size="sm" />
              </div>
              <h2 className="sr-only">CreditSetu</h2>
              <p className="max-w-sm text-xs leading-relaxed text-[#68736B]">
                Explainable, consent-first financial intelligence for Indian micro and small
                businesses. Deterministic Python calculations backed by transparent audit trails.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#173F35]">
                Platform
              </p>
              <ul className="mt-3 space-y-2 text-xs text-[#68736B]">
                <li>
                  <a href="#product" className="hover:text-[#173F35]">
                    Product Preview
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#173F35]">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#173F35]">
                    Financial Intelligence
                  </a>
                </li>
                <li>
                  <a href="#trust" className="hover:text-[#173F35]">
                    Consent &amp; Transparency
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#173F35]">
                Workspace Routes
              </p>
              <ul className="mt-3 space-y-2 text-xs text-[#68736B]">
                <li>Dashboard &amp; Business Profile</li>
                <li>Financial Records (INR ₹)</li>
                <li>Credit Readiness Assessment</li>
                <li>EMI Calculator &amp; Consent Ledger</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#68736B]">
            <p>© 2027 CreditSetu • Built for MITS ACM CodeNite 2027 (Problem Statement 17)</p>
            <p>Illustrative scheme summaries do not constitute credit eligibility decisions.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
