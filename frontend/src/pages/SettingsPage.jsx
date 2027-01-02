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
      <div className="border-b border-[#E5E7DF] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#28785B]">
          Workspace Preferences
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#173F35]">
          Settings
        </h1>
        <p className="mt-1.5 text-sm text-[#68736B]">
          Manage your authenticated session, backend API connectivity, and platform status.
        </p>
      </div>

      <Card title="Authenticated Account" subtitle="Verified via Supabase Auth & backend JWT check">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <p className="font-medium text-[#242923]">
              {backendUser?.user?.email || user?.email || 'Authenticated User'}
            </p>
            <p className="mt-0.5 text-xs text-[#68736B]">
              Role: {backendUser?.user?.role || 'authenticated'}
            </p>
          </div>
          <Button variant="outline" size="sm" loading={refreshing} onClick={handleRefreshSession}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Session
          </Button>
        </div>
        {sessionMsg && (
          <p role="status" className="mt-3 text-xs text-[#4E5951]">
            {sessionMsg}
          </p>
        )}
      </Card>

      <Card title="Backend API Connectivity" subtitle={`Endpoint: ${getApiBaseUrl()}/health`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#4E5951]">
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
                ? 'border border-[#C5DBC9] bg-[#E6F0E8] text-[#173F35]'
                : healthState.status === 'error'
                  ? 'border border-[#E5C1C1] bg-[#FAEDED] text-[#8C2D2D]'
                  : 'bg-[#F1EFE6] text-[#4E5951]'
            }`}
          >
            {healthState.message}
          </p>
        )}
      </Card>

      <Card title="Feature Availability" action={<Badge variant="info">Platform Status</Badge>}>
        <ul className="divide-y divide-[#E5E7DF] text-xs text-[#4E5951]">
          <li className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
            <span>Business Profiles, Financial Records, Consent Ledger &amp; Audit Logs</span>
            <Badge variant="success">Live</Badge>
          </li>
          <li className="flex items-center justify-between gap-2 py-2.5">
            <span>Deterministic Financial Intelligence Engine (EMI, FOIR, DSCR, Triangulation)</span>
            <Badge variant="success">Live</Badge>
          </li>
          <li className="flex items-center justify-between gap-2 py-2.5">
            <span>Government Scheme Eligibility Engine &amp; Dossier Export</span>
            <Badge variant="demo">Preview</Badge>
          </li>
          <li className="flex items-center justify-between gap-2 py-2.5 last:pb-0">
            <span>BHASHINI Voice &amp; Gemini Plain-Language Explanations</span>
            <Badge variant="demo">Planned</Badge>
          </li>
        </ul>
      </Card>
    </div>
  );
}
