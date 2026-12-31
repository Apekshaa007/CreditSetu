import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { checkBackendHealth, getApiBaseUrl } from '../services/api.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';

export default function SettingsPage() {
  const { user, backendUser, refreshSession } = useAuth();
  const [healthState, setHealthState] = useState({ status: 'idle', message: '' });
  const [refreshing, setRefreshing] = useState(false);
  const [sessionMsg, setSessionMsg] = useState('');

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

  async function handleRefreshSession() {
    setRefreshing(true);
    setSessionMsg('');
    try {
      await refreshSession();
      setSessionMsg('Session refreshed and verified with backend.');
    } catch (err) {
      setSessionMsg(err?.message || 'Unable to refresh session.');
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your authenticated session, backend API connectivity, and platform status.
        </p>
      </div>

      <Card title="Authenticated Account" subtitle="Verified via Supabase Auth & backend JWT check">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <p className="font-medium text-slate-900">
              {backendUser?.user?.email || user?.email || 'Authenticated User'}
            </p>
            <p className="text-xs text-slate-500">
              Role: {backendUser?.user?.role || 'authenticated'}
            </p>
          </div>
          <Button variant="outline" size="sm" loading={refreshing} onClick={handleRefreshSession}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Session
          </Button>
        </div>
        {sessionMsg && (
          <p role="status" className="mt-3 text-xs text-slate-600">
            {sessionMsg}
          </p>
        )}
      </Card>

      <Card title="Backend API Connectivity" subtitle={`Endpoint: ${getApiBaseUrl()}/health`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            Verify connection to the FastAPI backend service.
          </p>
          <Button
            size="sm"
            loading={healthState.status === 'checking'}
            onClick={handleHealthCheck}
          >
            Check API Health
          </Button>
        </div>
        {healthState.status !== 'idle' && (
          <p
            role="status"
            className={`mt-3 rounded-lg px-3 py-2 text-xs ${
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
      </Card>

      <Card title="Feature Availability" action={<Badge variant="info">Preview Roadmap</Badge>}>
        <ul className="space-y-2 text-xs text-slate-600">
          <li>• Business Profiles, Financial Records, Consent Ledger, and Audit Logs: Live</li>
          <li>• Deterministic Credit Readiness Engine (EMI, DSCR, FOIR): Demo / Preview</li>
          <li>• Government Scheme Eligibility Engine & Dossier Export: Demo / Preview</li>
          <li>• BHASHINI Voice & Gemini Explanation: Demo / Preview</li>
        </ul>
      </Card>
    </div>
  );
}
