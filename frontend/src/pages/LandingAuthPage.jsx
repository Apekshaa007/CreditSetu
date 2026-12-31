import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Shield, Sparkles, Mic } from 'lucide-react';
import { checkBackendHealth, getApiBaseUrl } from '../services/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { validateAuthForm } from '../utils/validators.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Badge from '../components/ui/Badge.jsx';
import ThemeSwitcher from '../components/ui/ThemeSwitcher.jsx';

const PILLARS = [
  {
    icon: Shield,
    title: 'Deterministic Financial Engine',
    description:
      'EMI, DSCR, FOIR, statutory eligibility checks, and cash-flow triangulation run strictly in unit-tested Python modules.',
  },
  {
    icon: Sparkles,
    title: 'Explainable AI Assistance',
    description:
      'Google Gemini assists with transcript structuring and plain-language explanations — never eligibility decisions or loan math.',
  },
  {
    icon: Mic,
    title: 'Multilingual & Consent-First',
    description:
      'Built for Indian tailors, fabricators, and dairy owners with consent-first bank appraisal dossiers and planned BHASHINI voice support.',
  },
];

export default function LandingAuthPage() {
  const navigate = useNavigate();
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              CS
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">CreditSetu</span>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Button size="sm" onClick={() => navigate('/app/dashboard')}>
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Badge variant="info">Supabase Auth</Badge>
            )}
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Frontend Running • Foundation Ready
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              MITS ACM CodeNite 2027 • Problem Statement 17
            </p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              CreditSetu
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              An explainable, consent-first credit-readiness platform built for Indian micro and
              small businesses — tailors, metal fabricators, and dairy owners. Organize business
              records, track cash flows in ₹, and understand government credit schemes clearly.
            </p>

            <ul className="mt-6 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Tailored for Tailors, Fabricators & Dairy
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Transparent ₹ Cash-Flow Records
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                PMMY, CGTMSE & State Scheme Guides
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Explicit Consent & Withdrawal Controls
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5">
            <section
              aria-label="Authentication"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              {isAuthenticated ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">Active Session</h2>
                    <Badge variant="success">Authenticated</Badge>
                  </div>
                  <p className="text-sm text-slate-600">
                    Signed in as{' '}
                    <span className="font-semibold text-slate-900">
                      {backendUser?.user?.email || user?.email || 'MSME User'}
                    </span>
                    .
                  </p>
                  <div className="flex flex-col gap-2">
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
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {authMode === 'signin' ? 'Sign in to CreditSetu' : 'Create MSME Account'}
                    </h2>
                    <Badge variant={isConfigured ? 'success' : 'warning'}>
                      {isConfigured ? 'Auth Ready' : 'Config Required'}
                    </Badge>
                  </div>

                  {!isConfigured && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Supabase Configuration Required</p>
                        <p className="mt-0.5 text-amber-800">
                          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>{' '}
                          in your frontend environment to enable sign-in and sign-up.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signin');
                        setErrors({});
                        setSubmitFeedback({ type: 'idle', message: '' });
                        clearAuthError();
                      }}
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        authMode === 'signin'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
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
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        authMode === 'signup'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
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
                        placeholder="e.g., Ramesh Sharma"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        error={errors.fullName}
                        disabled={!isConfigured || submitting}
                      />
                    )}

                    <Input
                      id="auth-email"
                      type="email"
                      label="Email Address"
                      required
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
                      placeholder="Minimum 8 characters"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      error={errors.password}
                      disabled={!isConfigured || submitting}
                    />

                    {displayedError && (
                      <p
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                      >
                        {displayedError}
                      </p>
                    )}

                    {submitFeedback.type === 'success' && (
                      <p
                        role="status"
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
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
                </>
              )}
            </section>
          </div>
        </div>

        <section aria-label="Architecture principles" className="mt-12 grid gap-4 sm:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">{pillar.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{pillar.description}</p>
              </article>
            );
          })}
        </section>

        <section
          aria-label="Backend connectivity check"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Backend API Health Check</h2>
              <p className="mt-1 text-sm text-slate-600">
                Target endpoint:{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                  {getApiBaseUrl()}/health
                </code>
              </p>
            </div>
            <Button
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
              className={`mt-4 rounded-lg px-3 py-2 text-sm ${
                healthState.status === 'healthy'
                  ? 'bg-emerald-50 text-emerald-800'
                  : healthState.status === 'error'
                    ? 'bg-rose-50 text-rose-800'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {healthState.message}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
