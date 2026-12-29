import { useState } from 'react';
import { FileCheck2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { CONSENT_TYPES } from '../utils/constants.js';
import { formatDateTime, capitalizeLabel } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import { ErrorBanner } from '../components/ui/States.jsx';

export default function ConsentPage() {
  const { activeBusiness, consents, consentHistory, grantConsent, withdrawConsent } = useAppState();
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  function getActiveConsentForType(consentTypeId) {
    return consents.find(
      (c) =>
        c.consent_type === consentTypeId &&
        (c.status === 'granted' || c.status === 'active') &&
        !c.withdrawn_at
    );
  }

  async function handleGrant(type) {
    if (busyId) return;
    setBusyId(type.id);
    setActionError('');
    try {
      await grantConsent({
        ...(activeBusiness?.id ? { business_id: activeBusiness.id } : {}),
        consent_type: type.id,
        purpose: type.purpose,
        policy_version: type.policy_version,
      });
    } catch (err) {
      setActionError(err?.message || 'Failed to grant consent.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmWithdraw() {
    if (!withdrawTarget || busyId) return;
    setBusyId(withdrawTarget.id);
    setActionError('');
    try {
      await withdrawConsent(withdrawTarget.id, withdrawReason.trim() || undefined);
      setWithdrawTarget(null);
      setWithdrawReason('');
    } catch (err) {
      setActionError(err?.message || 'Failed to withdraw consent.');
      setWithdrawTarget(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Consent & Data Permissions
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Append-only consent ledger. Grant or withdraw purpose-specific permissions at any time.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
        <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <p>
          <strong>Consent-First Architecture:</strong> CreditSetu never shares your business
          profile or financial records with any bank or third party without your explicit,
          purpose-specific permission. Every grant and withdrawal is recorded in an append-only
          audit ledger.
        </p>
      </div>

      <ErrorBanner title="Consent action failed" message={actionError} />

      <div className="grid gap-4">
        {CONSENT_TYPES.map((type) => {
          const active = getActiveConsentForType(type.id);
          const isBusy = busyId === type.id || busyId === active?.id;
          return (
            <Card key={type.id}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{type.title}</h2>
                    <Badge variant={active ? 'success' : 'neutral'}>
                      {active ? 'Granted' : 'Not Granted'}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">{type.purpose}</p>
                  <p className="text-xs text-slate-500">
                    <strong>Data Scope:</strong> {type.scope} • <strong>Policy:</strong>{' '}
                    {type.policy_version}
                  </p>
                </div>

                <div className="shrink-0">
                  {active ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(busyId)}
                      onClick={() => {
                        setWithdrawReason('');
                        setWithdrawTarget({ ...active, title: type.title });
                      }}
                    >
                      Withdraw Consent
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      loading={isBusy}
                      disabled={Boolean(busyId)}
                      onClick={() => handleGrant(type)}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Grant Consent
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="Consent Ledger History" subtitle="Append-only history of granted and withdrawn permissions">
        {consentHistory.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-500">
                  <th className="pb-2 pr-3">Consent Type</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 pr-3">Policy</th>
                  <th className="pb-2 pr-3">Granted At</th>
                  <th className="pb-2">Withdrawn At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consentHistory.map((item) => {
                  const isWithdrawn = item.status === 'withdrawn' || Boolean(item.withdrawn_at);
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {capitalizeLabel(item.consent_type)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={isWithdrawn ? 'warning' : 'success'}>
                          {isWithdrawn ? 'Withdrawn' : 'Active'}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{item.policy_version || 'v1.0'}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {formatDateTime(item.granted_at || item.created_at)}
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {item.withdrawn_at ? formatDateTime(item.withdrawn_at) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-500">No consent history recorded yet.</p>
        )}
      </Card>

      <Modal
        open={Boolean(withdrawTarget)}
        onClose={() => !busyId && setWithdrawTarget(null)}
        title="Confirm Consent Withdrawal"
        description="Please review before withdrawing this permission."
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(busyId)}
              onClick={() => setWithdrawTarget(null)}
            >
              Keep Consent
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={Boolean(busyId)}
              disabled={Boolean(busyId)}
              onClick={handleConfirmWithdraw}
            >
              Yes, Withdraw Consent
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <p className="text-sm text-slate-700">
              Are you sure you want to withdraw consent for{' '}
              <strong>{withdrawTarget?.title}</strong>? CreditSetu will stop processing or sharing
              data under this permission until you grant it again.
            </p>
          </div>
          <Textarea
            id="withdraw-reason"
            label="Reason for withdrawal (optional)"
            rows={2}
            placeholder="e.g., No longer applying for credit right now"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
