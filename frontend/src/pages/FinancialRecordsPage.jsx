import { useState } from 'react';
import { IndianRupee, CheckCircle2, Edit3, Lock } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { PERIOD_TYPES, SOURCE_TYPES } from '../utils/constants.js';
import { validateFinancialRecord } from '../utils/validators.js';
import { formatINR, formatDate, capitalizeLabel } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { EmptyState, ErrorBanner } from '../components/ui/States.jsx';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart.jsx';

export default function FinancialRecordsPage() {
  const {
    businesses,
    activeBusiness,
    financialRecords,
    addFinancialRecord,
    updateFinancialRecord,
  } = useAppState();

  const [editingRecordId, setEditingRecordId] = useState(null);
  const [formData, setFormData] = useState({
    business_id: activeBusiness?.id || '',
    period_start: '',
    period_end: '',
    period_type: 'monthly',
    revenue: '',
    expenses: '',
    net_profit: '',
    existing_monthly_debt: '',
    source_type: 'self_declared',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [savedBanner, setSavedBanner] = useState('');

  const selectedBusinessId = formData.business_id || activeBusiness?.id || '';
  const visibleRecords = financialRecords.filter((r) => r.business_id === selectedBusinessId);

  function updateField(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setSavedBanner('');
    setSubmitError('');
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function startEditRecord(rec) {
    if (rec.verification_status === 'verified') {
      setSubmitError('Verified financial records cannot be modified.');
      return;
    }
    setEditingRecordId(rec.id);
    setFormData({
      business_id: rec.business_id,
      period_start: rec.period_start || '',
      period_end: rec.period_end || '',
      period_type: rec.period_type || 'monthly',
      revenue: String(rec.revenue ?? ''),
      expenses: String(rec.expenses ?? ''),
      net_profit: rec.net_profit === null || rec.net_profit === undefined ? '' : String(rec.net_profit),
      existing_monthly_debt: String(rec.existing_monthly_debt ?? '0'),
      source_type: rec.source_type || 'self_declared',
      notes: rec.notes || '',
    });
    setErrors({});
    setSubmitError('');
    setSavedBanner('');
  }

  function cancelEdit() {
    setEditingRecordId(null);
    setFormData((prev) => ({
      ...prev,
      period_start: '',
      period_end: '',
      revenue: '',
      expenses: '',
      net_profit: '',
      existing_monthly_debt: '',
      notes: '',
    }));
    setErrors({});
    setSubmitError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const payload = { ...formData, business_id: selectedBusinessId };
    const validationErrors = validateFinancialRecord(payload, {
      isUpdate: Boolean(editingRecordId),
    });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    setSubmitError('');
    setSavedBanner('');

    const mutableFields = {
      revenue: Number(payload.revenue),
      expenses: Number(payload.expenses),
      net_profit: payload.net_profit === '' ? null : Number(payload.net_profit),
      existing_monthly_debt:
        payload.existing_monthly_debt === '' ? 0 : Number(payload.existing_monthly_debt),
      source_type: payload.source_type,
      notes: payload.notes.trim() || null,
    };

    try {
      if (editingRecordId) {
        await updateFinancialRecord(editingRecordId, mutableFields);
        setSavedBanner('Financial record updated.');
        setEditingRecordId(null);
      } else {
        await addFinancialRecord({
          business_id: payload.business_id,
          period_start: payload.period_start,
          period_end: payload.period_end,
          period_type: payload.period_type,
          currency: 'INR',
          ...mutableFields,
        });
        setSavedBanner('Financial record saved to backend.');
      }

      setFormData((prev) => ({
        ...prev,
        period_start: '',
        period_end: '',
        revenue: '',
        expenses: '',
        net_profit: '',
        existing_monthly_debt: '',
        notes: '',
      }));
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save financial record.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Financial Records</h1>
        <p className="mt-1 text-sm text-slate-600">
          Record your business sales, operating expenses, and existing monthly EMIs in Indian
          Rupees (₹). CreditSetu never guesses or invents eligibility scores in the browser.
        </p>
      </div>

      <ErrorBanner title="Financial record error" message={submitError} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Card
            title={editingRecordId ? 'Update Financial Record' : 'Add Financial Record'}
            subtitle="All amounts in INR (₹)"
          >
            {savedBanner && (
              <div
                role="status"
                className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {savedBanner}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Select
                id="fin-business"
                label="Business"
                required
                options={businesses.map((b) => ({ value: b.id, label: b.business_name }))}
                value={selectedBusinessId}
                onChange={(e) => updateField('business_id', e.target.value)}
                error={errors.business_id}
                disabled={Boolean(editingRecordId)}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  id="fin-period-type"
                  label="Period Type"
                  required
                  options={PERIOD_TYPES}
                  value={formData.period_type}
                  onChange={(e) => updateField('period_type', e.target.value)}
                  error={errors.period_type}
                  disabled={Boolean(editingRecordId)}
                />
                <Select
                  id="fin-source-type"
                  label="Source Type"
                  required
                  options={SOURCE_TYPES}
                  value={formData.source_type}
                  onChange={(e) => updateField('source_type', e.target.value)}
                  error={errors.source_type}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="fin-period-start"
                  type="date"
                  label="Period Start"
                  required
                  value={formData.period_start}
                  onChange={(e) => updateField('period_start', e.target.value)}
                  error={errors.period_start}
                  disabled={Boolean(editingRecordId)}
                />
                <Input
                  id="fin-period-end"
                  type="date"
                  label="Period End"
                  required
                  value={formData.period_end}
                  onChange={(e) => updateField('period_end', e.target.value)}
                  error={errors.period_end}
                  disabled={Boolean(editingRecordId)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="fin-revenue"
                  type="number"
                  min="0"
                  prefix="₹"
                  label="Total Revenue (Sales)"
                  required
                  placeholder="85000"
                  helperText="Total cash + UPI + bank sales"
                  value={formData.revenue}
                  onChange={(e) => updateField('revenue', e.target.value)}
                  error={errors.revenue}
                />
                <Input
                  id="fin-expenses"
                  type="number"
                  min="0"
                  prefix="₹"
                  label="Operating Expenses"
                  required
                  placeholder="52000"
                  helperText="Raw material, rent, wages, power"
                  value={formData.expenses}
                  onChange={(e) => updateField('expenses', e.target.value)}
                  error={errors.expenses}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="fin-net-profit"
                  type="number"
                  prefix="₹"
                  label="Net Profit (Optional)"
                  placeholder="33000"
                  helperText="Leave blank if unsure"
                  value={formData.net_profit}
                  onChange={(e) => updateField('net_profit', e.target.value)}
                  error={errors.net_profit}
                />
                <Input
                  id="fin-debt"
                  type="number"
                  min="0"
                  prefix="₹"
                  label="Existing Monthly Debt (EMI)"
                  placeholder="0"
                  helperText="Total monthly loan EMIs (0 if none)"
                  value={formData.existing_monthly_debt}
                  onChange={(e) => updateField('existing_monthly_debt', e.target.value)}
                  error={errors.existing_monthly_debt}
                />
              </div>

              <Textarea
                id="fin-notes"
                label="Notes"
                rows={2}
                maxLength={500}
                placeholder="e.g., Festive season orders, raw material bulk purchase..."
                value={formData.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                error={errors.notes}
              />

              <div className="flex gap-2">
                {editingRecordId && (
                  <Button variant="outline" onClick={cancelEdit} disabled={submitting}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" loading={submitting} disabled={submitting} className="flex-1">
                  {editingRecordId ? 'Update Financial Record' : 'Save Financial Record'}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <Card title="Cash-Flow Visual Comparison" subtitle="Reported revenue, expenses, and monthly debt">
            <RevenueExpenseChart records={visibleRecords} />
          </Card>

          <Card title="Recorded Entries" subtitle={`${visibleRecords.length} record(s) for selected business`}>
            {visibleRecords.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="pb-2 pr-3">Period</th>
                      <th className="pb-2 pr-3 text-right">Revenue</th>
                      <th className="pb-2 pr-3 text-right">Expenses</th>
                      <th className="pb-2 pr-3 text-right">Monthly Debt</th>
                      <th className="pb-2 pr-3">Source</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRecords.map((rec) => {
                      const isVerified = rec.verification_status === 'verified';
                      return (
                        <tr key={rec.id} className="text-xs">
                          <td className="py-3 pr-3">
                            <p className="font-medium text-slate-900">
                              {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                            </p>
                            <p className="text-slate-500">{capitalizeLabel(rec.period_type)}</p>
                          </td>
                          <td className="py-3 pr-3 text-right font-medium tabular-nums text-slate-900">
                            {formatINR(rec.revenue)}
                          </td>
                          <td className="py-3 pr-3 text-right tabular-nums text-slate-700">
                            {formatINR(rec.expenses)}
                          </td>
                          <td className="py-3 pr-3 text-right tabular-nums text-slate-700">
                            {formatINR(rec.existing_monthly_debt)}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-slate-600">
                                {capitalizeLabel(rec.source_type)}
                              </span>
                              {isVerified && <Badge variant="success">Verified</Badge>}
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            {isVerified ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                                title="Verified records are locked"
                              >
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Locked
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditRecord(rec)}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                              >
                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                                Edit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={IndianRupee}
                title="No financial records yet"
                description="Use the form on the left to add your first monthly or quarterly financial record."
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
