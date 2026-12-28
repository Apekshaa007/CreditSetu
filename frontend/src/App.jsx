import { useState } from 'react';
import { checkBackendHealth, getApiBaseUrl } from './services/api.js';

const PILLARS = [
  {
    title: 'Deterministic Financial Engine',
    description:
      'EMI, DSCR, FOIR, statutory eligibility checks, and cash-flow triangulation will run strictly in unit-tested Python modules.',
  },
  {
    title: 'Explainable AI Assistance',
    description:
      'Google Gemini will only assist with transcript structuring and natural-language explanations — never eligibility decisions or loan math.',
  },
  {
    title: 'Multilingual & Consent-First',
    description:
      'Planned support for BHASHINI voice workflows, Supabase Auth with JWT, and consent-based bank appraisal dossiers.',
  },
];

export default function App() {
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

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 px-6 py-16">
      <div className="mx-auto max-w-4xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          Frontend Running • Foundation Ready
        </div>

        <header className="mt-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-700">
            MITS ACM CodeNite 2027 • Problem Statement 17
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            CreditSetu
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
            An explainable, AI-assisted credit-readiness platform for underserved Indian MSMEs.
            Repository foundation is active and ready for module implementation.
          </p>
        </header>

        <section
          aria-label="Backend connectivity check"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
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
            <button
              type="button"
              onClick={handleHealthCheck}
              disabled={healthState.status === 'checking'}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {healthState.status === 'checking' ? 'Checking...' : 'Check API Health'}
            </button>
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

        <section aria-label="Architecture principles" className="mt-8 grid gap-4 sm:grid-cols-3">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="text-sm font-semibold text-slate-900">{pillar.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{pillar.description}</p>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
