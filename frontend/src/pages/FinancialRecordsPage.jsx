import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  IndianRupee,
  Lock,
  Search,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { PERIOD_TYPES, SOURCE_TYPES } from '../utils/constants.js';
import { validateFinancialRecord } from '../utils/validators.js';
import { capitalizeLabel, formatDate, formatINR } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { EmptyState, ErrorBanner } from '../components/ui/States.jsx';
import RevenueExpenseChart from '../components/charts/RevenueExpenseChart.jsx';

import documentsImg from '../assets/illustrations/documents.jpg';

export default function FinancialRecordsPage() {
  const navigate = useNavigate();
  const {
    businesses,
    activeBusiness,
    financialRecords,
    addFinancialRecord,
    updateFinancialRecord,
    activeAssessment,
    activeAssessmentIsStale,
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

  // Client-side table view filters (display-only; never changes API queries or CRUD).
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const selectedBusinessId = formData.business_id || activeBusiness?.id || '';
  const visibleRecords = useMemo(
    () => financialRecords.filter((r) => r.business_id === selectedBusinessId),
    [financialRecords, selectedBusinessId]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleRecords.filter((rec) => {
      if (sourceFilter && rec.source_type !== sourceFilter) return false;
      if (statusFilter === 'verified' && rec.verification_status !== 'verified') return false;
      if (statusFilter === 'unverified' && rec.verification_status === 'verified') return false;
      if (!q) return true;
      const haystack = [
        rec.period_start,
        rec.period_end,
        rec.period_type,
        rec.source_type,
        rec.notes || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [visibleRecords, searchQuery, sourceFilter, statusFilter]);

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
      net_profit:
        rec.net_profit === null || rec.net_profit === undefined ? '' : String(rec.net_profit),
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
      const affectsActiveBusiness =
        Boolean(activeBusiness?.id) &&
        selectedBusinessId === activeBusiness.id &&
        Boolean(activeAssessment);
      if (editingRecordId) {
        await updateFinancialRecord(editingRecordId, mutableFields);
        setSavedBanner(
          affectsActiveBusiness
            ? 'Financial record updated. Your previous Credit Readiness assessment is now marked outdated.'
            : 'Financial record updated.'
        );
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
        setSavedBanner(
          affectsActiveBusiness
            ? 'Financial record saved to backend. Your previous Credit Readiness assessment is now marked outdated.'
            : 'Financial record saved to backend.'
        );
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7DF] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#28785B]">
            Cash-Flow Ledger
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#173F35]">
            Financial Records
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#68736B]">
            Record your business sales, operating expenses, and existing monthly EMIs in Indian
            Rupees (₹). Adding or editing records can mark a previous assessment outdated —
            assessments never rerun automatically.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/app/readiness')}>
          Credit Readiness
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      {activeAssessmentIsStale && activeAssessment && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8C5B6] bg-[#F8ECE6] px-4 py-3 text-xs text-[#7A371E]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C76D4B]" aria-hidden="true" />
            <p>
              <strong>Assessment outdated:</strong> Your financial records changed since the last
              assessment for <strong>{activeBusiness?.business_name}</strong>. Rerun it on Credit
              Readiness when you are ready.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/app/readiness')}>
            Open Credit Readiness
          </Button>
        </div>
      )}

      <ErrorBanner title="Financial record error" message={submitError} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Panel */}
        <div className="lg:col-span-5">
          <Card
            title={editingRecordId ? 'Update Financial Record' : 'Add Financial Record'}
            subtitle="All amounts in INR (₹)"
          >
            {savedBanner && (
              <div
                role="status"
                className="mb-4 flex items-center gap-2 rounded-lg border border-[#C5DBC9] bg-[#E6F0E8] px-3 py-2 text-xs font-medium text-[#173F35]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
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

              <div className="flex gap-2 border-t border-[#E5E7DF] pt-4">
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

        {/* Visualization + Records Ledger */}
        <div className="space-y-6 lg:col-span-7">
          <Card
            title="Cash-Flow Visual Comparison"
            subtitle="Reported revenue, expenses, and monthly debt"
          >
            <RevenueExpenseChart records={visibleRecords} />
          </Card>

          <Card
            title="Recorded Entries"
            subtitle={`${filteredRecords.length} of ${visibleRecords.length} record(s) shown`}
          >
            {visibleRecords.length > 0 && (
              <div className="mb-4 grid gap-2.5 border-b border-[#E5E7DF] pb-4 sm:grid-cols-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#68736B]"
                    aria-hidden="true"
                  />
                  <label htmlFor="fin-filter-search" className="sr-only">
                    Search financial records
                  </label>
                  <input
                    id="fin-filter-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter date or note..."
                    className="w-full rounded-lg border border-[#D1D5C9] bg-white py-2 pl-8 pr-3 text-xs text-[#242923] placeholder:text-[#8A948C] focus:border-[#28785B] focus:outline-none focus:ring-2 focus:ring-[#28785B]/15"
                  />
                </div>
                <div>
                  <label htmlFor="fin-filter-source" className="sr-only">
                    Filter by source type
                  </label>
                  <select
                    id="fin-filter-source"
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    className="w-full rounded-lg border border-[#D1D5C9] bg-white px-3 py-2 text-xs text-[#242923] focus:border-[#28785B] focus:outline-none focus:ring-2 focus:ring-[#28785B]/15"
                  >
                    <option value="">All sources</option>
                    {SOURCE_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fin-filter-status" className="sr-only">
                    Filter by verification status
                  </label>
                  <select
                    id="fin-filter-status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full rounded-lg border border-[#D1D5C9] bg-white px-3 py-2 text-xs text-[#242923] focus:border-[#28785B] focus:outline-none focus:ring-2 focus:ring-[#28785B]/15"
                  >
                    <option value="">All statuses</option>
                    <option value="verified">Verified</option>
                    <option value="unverified">Unverified</option>
                  </select>
                </div>
              </div>
            )}

            {visibleRecords.length === 0 ? (
              <EmptyState
                illustration={documentsImg}
                illustrationAlt="Organized ledger book and statement sheets"
                icon={IndianRupee}
                title="No financial records yet"
                description="Use the form on the left to add your first monthly or quarterly financial record."
              />
            ) : filteredRecords.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-4 py-8 text-center text-xs text-[#68736B]">
                No financial records match the current filters.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSourceFilter('');
                    setStatusFilter('');
                  }}
                  className="font-medium text-[#173F35] underline underline-offset-2"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Financial records table"
                className="table-wrapper rounded-lg border border-[#E5E7DF]"
              >
                <table className="w-full min-w-[640px] text-left text-xs">
                  <caption className="sr-only">
                    Recorded financial cash-flow entries for selected business
                  </caption>
                  <thead className="bg-[#F1EFE6] text-[11px] font-semibold uppercase tracking-wide text-[#68736B]">
                    <tr>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                        Period
                      </th>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5 text-right">
                        Revenue
                      </th>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5 text-right">
                        Expenses
                      </th>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5 text-right">
                        Monthly Debt
                      </th>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5">
                        Source &amp; Status
                      </th>
                      <th scope="col" className="border-b border-[#E5E7DF] px-3 py-2.5 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7DF] bg-white">
                    {filteredRecords.map((rec) => {
                      const isVerified = rec.verification_status === 'verified';
                      return (
                        <tr key={rec.id} className="hover:bg-[#F8F7F1]">
                          <th scope="row" className="px-3 py-3 text-left font-normal">
                            <p className="font-medium text-[#242923]">
                              {formatDate(rec.period_start)} – {formatDate(rec.period_end)}
                            </p>
                            <p className="text-[11px] text-[#68736B]">
                              {capitalizeLabel(rec.period_type)}
                            </p>
                          </th>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#173F35]">
                            {formatINR(rec.revenue)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-[#4E5951]">
                            {formatINR(rec.expenses)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-[#4E5951]">
                            {formatINR(rec.existing_monthly_debt)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[#4E5951]">
                                {capitalizeLabel(rec.source_type)}
                              </span>
                              {isVerified ? (
                                <Badge variant="success">Verified</Badge>
                              ) : (
                                <Badge variant="neutral">Unverified</Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            {isVerified ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#68736B]"
                                title="Verified records are locked"
                              >
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Locked
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditRecord(rec)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#D1D5C9] bg-white px-2.5 py-1 text-xs font-medium text-[#173F35] transition hover:border-[#28785B] hover:bg-[#EDF3ED]"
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
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
