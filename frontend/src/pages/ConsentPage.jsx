import { useState } from 'react';
import { CheckCircle2, FileCheck2, ShieldAlert } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { CONSENT_TYPES } from '../utils/constants.js';
import { capitalizeLabel, formatDateTime } from '../utils/formatters.js';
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
    return consents.find((c) => c.consent_type === consentTypeId && c.status === 'granted');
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
      <div className="border-b border-[#E5E7DF] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#28785B]">
          Trust &amp; Privacy
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#173F35]">
          Consent &amp; Data Permissions
        </h1>
        <p className="mt-1.5 text-sm text-[#68736B]">
          Append-only consent ledger. Grant or withdraw purpose-specific permissions at any time.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#CEDCCB] bg-[#EDF3ED] px-4 py-3.5 text-xs text-[#173F35]">
        <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
        <p className="leading-relaxed">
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
                    <h2 className="font-sans text-[15px] font-semibold text-[#242923]">
                      {type.title}
                    </h2>
                    <Badge variant={active ? 'success' : 'neutral'}>
                      {active ? 'Granted' : 'Not Granted'}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-[#4E5951]">{type.purpose}</p>
                  <p className="text-xs text-[#68736B]">
                    <strong className="text-[#242923]">Data Scope:</strong> {type.scope} •{' '}
                    <strong className="text-[#242923]">Policy:</strong> {type.policy_version}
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

      <Card
        title="Consent Ledger History"
        subtitle="Append-only history of granted and withdrawn permissions"
      >
        {consentHistory.length > 0 ? (
          <div
            tabIndex={0}
            role="region"
            aria-label="Consent ledger history table"
            className="table-wrapper rounded-lg border border-[#E5E7DF]"
          >
            <table className="w-full min-w-[580px] text-left text-xs">
              <caption className="sr-only">Append-only consent grant and withdrawal ledger</caption>
              <thead className="bg-[#F1EFE6] text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                <tr>
                  <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                    Consent Type
                  </th>
                  <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                    Policy
                  </th>
                  <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                    Granted At
                  </th>
                  <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                    Withdrawn At
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7DF] bg-white">
                {consentHistory.map((item) => {
                  const isWithdrawn = item.status === 'withdrawn';
                  const eventTimestamp = item.recorded_at || item.created_at;
                  return (
                    <tr key={item.id} className="hover:bg-[#F8F7F1]">
                      <td className="px-3 py-2.5 font-medium text-[#242923]">
                        {capitalizeLabel(item.consent_type)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={isWithdrawn ? 'warning' : 'success'}>
                          {isWithdrawn ? 'Withdrawn' : 'Granted'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-[#4E5951]">
                        {item.policy_version || 'v1.0'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#4E5951]">
                        {isWithdrawn ? '—' : formatDateTime(eventTimestamp)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#4E5951]">
                        {isWithdrawn ? formatDateTime(eventTimestamp) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#68736B]">No consent history recorded yet.</p>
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
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#9E3535]" aria-hidden="true" />
            <p className="text-sm text-[#242923]">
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
