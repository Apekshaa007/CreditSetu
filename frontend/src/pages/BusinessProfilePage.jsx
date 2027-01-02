import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, Edit3, MapPin, Phone, Shield } from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { BUSINESS_TYPES, INDIAN_STATES } from '../utils/constants.js';
import { validateBusinessProfile } from '../utils/validators.js';
import { capitalizeLabel } from '../utils/formatters.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/States.jsx';

import shopkeeperImg from '../assets/illustrations/shopkeeper.jpg';

export default function BusinessProfilePage() {
  const navigate = useNavigate();
  const { activeBusiness, loading, updateBusinessProfile } = useAppState();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  if (loading && !activeBusiness) {
    return <LoadingState message="Loading business profile..." />;
  }

  if (!activeBusiness) {
    return (
      <EmptyState
        illustration={shopkeeperImg}
        illustrationAlt="Indian small shopkeeper standing behind a tidy counter"
        icon={Building2}
        title="No business profile selected"
        description="Complete Business Onboarding to create and manage your MSME profile."
        action={
          <Button onClick={() => navigate('/app/onboarding')}>Start Business Onboarding</Button>
        }
      />
    );
  }

  function startEditing() {
    setDraft({
      business_name: activeBusiness.business_name || '',
      business_type: activeBusiness.business_type || '',
      industry_sector: activeBusiness.industry_sector || '',
      years_in_operation: activeBusiness.years_in_operation ?? '',
      state: activeBusiness.state || '',
      district: activeBusiness.district || '',
      pincode: activeBusiness.pincode || '',
      udyam_registration_number: activeBusiness.udyam_registration_number || '',
      gstin: activeBusiness.gstin || '',
      contact_phone: activeBusiness.contact_phone || '',
      contact_email: activeBusiness.contact_email || '',
      description: activeBusiness.description || '',
    });
    setErrors({});
    setSaveError('');
    setSavedNotice(false);
    setIsEditing(true);
  }

  function cancelEditing() {
    setDraft(null);
    setErrors({});
    setSaveError('');
    setIsEditing(false);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (saving) return;

    const validationErrors = validateBusinessProfile(draft);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    setSaveError('');

    try {
      await updateBusinessProfile(activeBusiness.id, {
        business_name: draft.business_name.trim(),
        business_type: draft.business_type,
        industry_sector: draft.industry_sector.trim() || null,
        years_in_operation:
          String(draft.years_in_operation).trim() === ''
            ? null
            : Number(draft.years_in_operation),
        state: draft.state,
        district: draft.district.trim(),
        pincode: draft.pincode.trim() || null,
        udyam_registration_number: draft.udyam_registration_number.trim().toUpperCase() || null,
        gstin: draft.gstin.trim().toUpperCase() || null,
        contact_phone: draft.contact_phone.trim() || null,
        contact_email: draft.contact_email.trim() || null,
        description: draft.description.trim() || null,
      });
      setIsEditing(false);
      setDraft(null);
      setSavedNotice(true);
    } catch (err) {
      setSaveError(err?.message || 'Failed to update business profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7DF] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#28785B]">
            Business Identity
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-3xl font-medium tracking-tight text-[#173F35]">
              {activeBusiness.business_name}
            </h1>
            <Badge variant="success">Active Profile</Badge>
          </div>
          <p className="mt-1.5 text-sm text-[#68736B]">
            {capitalizeLabel(activeBusiness.business_type)} •{' '}
            {activeBusiness.industry_sector || 'General'}
          </p>
        </div>
        {!isEditing && (
          <Button variant="outline" onClick={startEditing}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Profile
          </Button>
        )}
      </div>

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[#C5DBC9] bg-[#E6F0E8] px-3.5 py-2.5 text-xs font-medium text-[#173F35]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#28785B]" aria-hidden="true" />
          Business profile updated successfully.
        </div>
      )}

      <ErrorBanner title="Update failed" message={saveError} />

      {isEditing && draft ? (
        <Card
          title="Edit Business Profile"
          subtitle="Update your business, location, and registration details"
        >
          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="edit-business_name"
                label="Business Name"
                required
                value={draft.business_name}
                onChange={(e) => setDraft({ ...draft, business_name: e.target.value })}
                error={errors.business_name}
              />
              <Select
                id="edit-business_type"
                label="Business Type"
                required
                options={BUSINESS_TYPES}
                value={draft.business_type}
                onChange={(e) => setDraft({ ...draft, business_type: e.target.value })}
                error={errors.business_type}
              />
              <Input
                id="edit-industry_sector"
                label="Industry / Sector"
                value={draft.industry_sector}
                onChange={(e) => setDraft({ ...draft, industry_sector: e.target.value })}
                error={errors.industry_sector}
              />
              <Input
                id="edit-years_in_operation"
                type="number"
                min="0"
                max="200"
                step="0.1"
                label="Years in Operation"
                value={draft.years_in_operation}
                onChange={(e) => setDraft({ ...draft, years_in_operation: e.target.value })}
                error={errors.years_in_operation}
              />
              <Select
                id="edit-state"
                label="State"
                required
                options={INDIAN_STATES}
                value={draft.state}
                onChange={(e) => setDraft({ ...draft, state: e.target.value })}
                error={errors.state}
              />
              <Input
                id="edit-district"
                label="District"
                required
                value={draft.district}
                onChange={(e) => setDraft({ ...draft, district: e.target.value })}
                error={errors.district}
              />
              <Input
                id="edit-pincode"
                label="Pincode"
                maxLength={6}
                value={draft.pincode}
                onChange={(e) => setDraft({ ...draft, pincode: e.target.value })}
                error={errors.pincode}
              />
              <Input
                id="edit-udyam"
                label="Udyam Registration Number"
                value={draft.udyam_registration_number}
                onChange={(e) => setDraft({ ...draft, udyam_registration_number: e.target.value })}
                error={errors.udyam_registration_number}
              />
              <Input
                id="edit-gstin"
                label="GSTIN"
                value={draft.gstin}
                onChange={(e) => setDraft({ ...draft, gstin: e.target.value })}
                error={errors.gstin}
              />
              <Input
                id="edit-phone"
                label="Contact Phone"
                maxLength={20}
                value={draft.contact_phone}
                onChange={(e) => setDraft({ ...draft, contact_phone: e.target.value })}
                error={errors.contact_phone}
              />
              <Input
                id="edit-email"
                type="email"
                label="Contact Email"
                value={draft.contact_email}
                onChange={(e) => setDraft({ ...draft, contact_email: e.target.value })}
                error={errors.contact_email}
              />
            </div>
            <Textarea
              id="edit-description"
              label="Business Description"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              error={errors.description}
            />
            <div className="flex justify-end gap-2 border-t border-[#E5E7DF] pt-4">
              <Button variant="outline" onClick={cancelEditing} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} disabled={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Card
            title="Business Overview"
            action={<Building2 className="h-4 w-4 text-[#28785B]" aria-hidden="true" />}
          >
            <dl className="space-y-3.5 text-sm">
              <div>
                <dt className="text-xs text-[#68736B]">Legal Structure</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {capitalizeLabel(activeBusiness.business_type)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">Years in Operation</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {activeBusiness.years_in_operation ?? '—'} years
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">Description</dt>
                <dd className="mt-0.5 leading-relaxed text-[#4E5951]">
                  {activeBusiness.description || 'Not provided'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Registration Details"
            action={<Shield className="h-4 w-4 text-[#5552A6]" aria-hidden="true" />}
          >
            <dl className="space-y-3.5 text-sm">
              <div>
                <dt className="text-xs text-[#68736B]">Udyam Registration Number</dt>
                <dd className="mt-0.5 font-mono text-xs text-[#242923]">
                  {activeBusiness.udyam_registration_number || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">GSTIN</dt>
                <dd className="mt-0.5 font-mono text-xs text-[#242923]">
                  {activeBusiness.gstin || 'Not provided'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Location Details"
            action={<MapPin className="h-4 w-4 text-[#C76D4B]" aria-hidden="true" />}
          >
            <dl className="grid grid-cols-2 gap-3.5 text-sm">
              <div>
                <dt className="text-xs text-[#68736B]">State</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">{activeBusiness.state}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">District</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">{activeBusiness.district}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">Pincode</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {activeBusiness.pincode || '—'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Contact Information"
            action={<Phone className="h-4 w-4 text-[#28785B]" aria-hidden="true" />}
          >
            <dl className="space-y-3.5 text-sm">
              <div>
                <dt className="text-xs text-[#68736B]">Phone</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {activeBusiness.contact_phone || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68736B]">Email</dt>
                <dd className="mt-0.5 font-medium text-[#242923]">
                  {activeBusiness.contact_email || 'Not provided'}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      )}
    </div>
  );
}
