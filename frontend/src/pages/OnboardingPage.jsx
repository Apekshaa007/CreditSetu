import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { BUSINESS_TYPES, INDIAN_STATES, PERSONAS } from '../utils/constants.js';
import { validateOnboardingStep } from '../utils/validators.js';
import { capitalizeLabel } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Button from '../components/ui/Button.jsx';
import { ErrorBanner } from '../components/ui/States.jsx';

const STEPS = [
  { id: 1, title: 'Business Basics' },
  { id: 2, title: 'Location' },
  { id: 3, title: 'Registration & Contact' },
  { id: 4, title: 'Review & Submit' },
];

const INITIAL_FORM = {
  persona_hint: '',
  business_name: '',
  business_type: '',
  industry_sector: '',
  years_in_operation: '',
  description: '',
  state: '',
  district: '',
  pincode: '',
  udyam_registration_number: '',
  gstin: '',
  contact_phone: '',
  contact_email: '',
};

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { addBusinessProfile } = useAppState();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handlePersonaSelect(personaObj) {
    setFormData((prev) => ({
      ...prev,
      persona_hint: personaObj.id,
      industry_sector: prev.industry_sector || personaObj.sector,
    }));
  }

  function handleNext() {
    const stepErrors = validateOnboardingStep(step, formData);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) return;
    setStep((prev) => Math.min(prev + 1, 4));
  }

  function handleBack() {
    setErrors({});
    setSubmitError('');
    setStep((prev) => Math.max(prev - 1, 1));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setSubmitError('');

    try {
      await addBusinessProfile({
        business_name: formData.business_name.trim(),
        business_type: formData.business_type,
        industry_sector: formData.industry_sector.trim() || null,
        udyam_registration_number: formData.udyam_registration_number.trim().toUpperCase() || null,
        gstin: formData.gstin.trim().toUpperCase() || null,
        state: formData.state,
        district: formData.district.trim(),
        pincode: formData.pincode.trim() || null,
        contact_phone: formData.contact_phone.trim() || null,
        contact_email: formData.contact_email.trim() || null,
        description: formData.description.trim() || null,
        years_in_operation:
          String(formData.years_in_operation).trim() === ''
            ? null
            : Number(formData.years_in_operation),
      });
      navigate('/app/profile');
    } catch (err) {
      setSubmitError(err?.message || 'Failed to save business profile.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Onboarding</h1>
        <p className="mt-1 text-sm text-slate-600">
          Set up your MSME profile in 4 steps. Ownership is automatically linked to your signed-in account.
        </p>
      </div>

      <nav aria-label="Onboarding progress" className="rounded-xl border border-slate-200 bg-white p-4">
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STEPS.map((s) => {
            const isActive = step === s.id;
            const isDone = step > s.id;
            return (
              <li
                key={s.id}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : isDone
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-500'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : s.id}
                </span>
                <span className="truncate">{s.title}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      <ErrorBanner title="Could not save business profile" message={submitError} />

      <Card>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {step === 1 && (
            <>
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">
                  Quick Sector Preset (Optional)
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {PERSONAS.map((p) => {
                    const selected = formData.persona_hint === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePersonaSelect(p)}
                        className={`rounded-xl border p-3.5 text-left transition ${
                          selected
                            ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900">{p.label}</p>
                        <p className="mt-1 text-xs text-slate-500">{p.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="business_name"
                  label="Business Name"
                  required
                  placeholder="e.g., Sharma Tailoring House"
                  value={formData.business_name}
                  onChange={(e) => updateField('business_name', e.target.value)}
                  error={errors.business_name}
                />

                <Select
                  id="business_type"
                  label="Business Type"
                  required
                  options={BUSINESS_TYPES}
                  value={formData.business_type}
                  onChange={(e) => updateField('business_type', e.target.value)}
                  error={errors.business_type}
                />

                <Input
                  id="industry_sector"
                  label="Industry / Sector"
                  placeholder="e.g., Textiles & Apparel"
                  value={formData.industry_sector}
                  onChange={(e) => updateField('industry_sector', e.target.value)}
                  error={errors.industry_sector}
                />

                <Input
                  id="years_in_operation"
                  type="number"
                  min="0"
                  max="200"
                  step="0.1"
                  label="Years in Operation"
                  placeholder="e.g., 5"
                  value={formData.years_in_operation}
                  onChange={(e) => updateField('years_in_operation', e.target.value)}
                  error={errors.years_in_operation}
                />
              </div>

              <Textarea
                id="description"
                label="Business Description"
                placeholder="Describe your products, services, and primary customers..."
                value={formData.description}
                onChange={(e) => updateField('description', e.target.value)}
                error={errors.description}
              />
            </>
          )}

          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                id="state"
                label="State / Union Territory"
                required
                options={INDIAN_STATES}
                value={formData.state}
                onChange={(e) => updateField('state', e.target.value)}
                error={errors.state}
              />
              <Input
                id="district"
                label="District"
                required
                placeholder="e.g., Gwalior"
                value={formData.district}
                onChange={(e) => updateField('district', e.target.value)}
                error={errors.district}
              />
              <Input
                id="pincode"
                label="Pincode"
                maxLength={6}
                placeholder="e.g., 474001"
                value={formData.pincode}
                onChange={(e) => updateField('pincode', e.target.value)}
                error={errors.pincode}
              />
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="udyam_registration_number"
                label="Udyam Registration Number"
                placeholder="UDYAM-MP-23-0012345"
                helperText="Optional if not yet registered"
                value={formData.udyam_registration_number}
                onChange={(e) => updateField('udyam_registration_number', e.target.value)}
                error={errors.udyam_registration_number}
              />
              <Input
                id="gstin"
                label="GSTIN"
                placeholder="23ABCDE1234F1Z5"
                helperText="Optional (15-character GST number)"
                value={formData.gstin}
                onChange={(e) => updateField('gstin', e.target.value)}
                error={errors.gstin}
              />
              <Input
                id="contact_phone"
                label="Contact Phone"
                maxLength={20}
                placeholder="+91 98260 12345"
                value={formData.contact_phone}
                onChange={(e) => updateField('contact_phone', e.target.value)}
                error={errors.contact_phone}
              />
              <Input
                id="contact_email"
                type="email"
                label="Contact Email"
                placeholder="owner@business.in"
                value={formData.contact_email}
                onChange={(e) => updateField('contact_email', e.target.value)}
                error={errors.contact_email}
              />
            </div>
          )}

          {step === 4 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-900">Review Your Details</h3>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Business Name</dt>
                  <dd className="font-medium text-slate-900">{formData.business_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Structure & Sector</dt>
                  <dd className="font-medium text-slate-900">
                    {capitalizeLabel(formData.business_type)}
                    {formData.industry_sector ? ` • ${formData.industry_sector}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Location</dt>
                  <dd className="font-medium text-slate-900">
                    {formData.district}, {formData.state}
                    {formData.pincode ? ` — ${formData.pincode}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Contact</dt>
                  <dd className="font-medium text-slate-900">
                    {[formData.contact_phone, formData.contact_email].filter(Boolean).join(' • ') ||
                      'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Udyam / GSTIN</dt>
                  <dd className="font-mono text-xs text-slate-800">
                    {formData.udyam_registration_number || 'Not provided'} /{' '}
                    {formData.gstin || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <Button variant="outline" onClick={handleBack} disabled={step === 1 || submitting}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>

            {step < 4 ? (
              <Button onClick={handleNext}>
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button type="submit" loading={submitting} disabled={submitting}>
                Submit Business Profile
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
