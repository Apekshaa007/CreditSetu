const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PINCODE_REGEX = /^[1-9]\d{5}$/;
const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/;
const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const YEARS_DECIMAL_REGEX = /^\d+(\.\d)?$/;
const MONEY_DECIMAL_REGEX = /^-?\d{1,13}(\.\d{1,2})?$/;

function isValidOptionalDecimal(rawValue, { allowNegative = false } = {}) {
  const str = String(rawValue).trim();
  if (!MONEY_DECIMAL_REGEX.test(str)) return false;
  const num = Number(str);
  if (Number.isNaN(num) || !Number.isFinite(num)) return false;
  if (!allowNegative && num < 0) return false;
  return true;
}

export function validateAuthForm({ mode, fullName, email, password }) {
  const errors = {};

  if (mode === 'signup') {
    if (!fullName || fullName.trim().length < 2) {
      errors.fullName = 'Enter your full name (at least 2 characters).';
    }
  }

  if (!email || !EMAIL_REGEX.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (!password || password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  return errors;
}

export function validateOnboardingStep(step, data) {
  const errors = {};

  if (step === 1) {
    const name = (data.business_name || '').trim();
    if (name.length < 2) {
      errors.business_name = 'Business name is required (at least 2 characters).';
    } else if (name.length > 150) {
      errors.business_name = 'Business name must be 150 characters or fewer.';
    }

    if (!data.business_type || data.business_type.trim().length < 2) {
      errors.business_type = 'Select your legal business structure.';
    }

    const sector = (data.industry_sector || '').trim();
    if (sector && (sector.length < 2 || sector.length > 100)) {
      errors.industry_sector = 'Industry or sector must be between 2 and 100 characters.';
    }

    const yearsRaw =
      data.years_in_operation === null || data.years_in_operation === undefined
        ? ''
        : String(data.years_in_operation).trim();
    if (yearsRaw !== '') {
      const years = Number(yearsRaw);
      if (
        Number.isNaN(years) ||
        years < 0 ||
        years > 200 ||
        !YEARS_DECIMAL_REGEX.test(yearsRaw)
      ) {
        errors.years_in_operation = 'Enter valid years in operation (0 to 200, up to 1 decimal).';
      }
    }

    if (data.description && data.description.length > 1000) {
      errors.description = 'Description must be 1,000 characters or fewer.';
    }
  }

  if (step === 2) {
    if (!data.state || data.state.trim().length < 2) {
      errors.state = 'Select your state or union territory.';
    }
    const district = (data.district || '').trim();
    if (district.length < 2) {
      errors.district = 'Enter your district name (at least 2 characters).';
    } else if (district.length > 80) {
      errors.district = 'District name must be 80 characters or fewer.';
    }
    const pincode = (data.pincode || '').trim();
    if (pincode && !PINCODE_REGEX.test(pincode)) {
      errors.pincode = 'Enter a valid 6-digit Indian pincode.';
    }
  }

  if (step === 3) {
    const udyam = (data.udyam_registration_number || '').trim();
    if (udyam && !UDYAM_REGEX.test(udyam.toUpperCase())) {
      errors.udyam_registration_number =
        'Format should match UDYAM-XX-00-0000000 (e.g., UDYAM-MP-23-0012345).';
    }
    const gstin = (data.gstin || '').trim();
    if (gstin && !GSTIN_REGEX.test(gstin.toUpperCase())) {
      errors.gstin = 'Enter a valid 15-character GSTIN (e.g., 23ABCDE1234F1Z5).';
    }
    const cleanPhone = (data.contact_phone || '').trim();
    if (cleanPhone && (cleanPhone.length < 7 || cleanPhone.length > 20)) {
      errors.contact_phone = 'Contact phone must be between 7 and 20 characters.';
    }
    const contactEmail = (data.contact_email || '').trim();
    if (contactEmail && (contactEmail.length > 254 || !EMAIL_REGEX.test(contactEmail))) {
      errors.contact_email = 'Enter a valid business contact email.';
    }
  }

  return errors;
}

export function validateBusinessProfile(data) {
  return {
    ...validateOnboardingStep(1, data),
    ...validateOnboardingStep(2, data),
    ...validateOnboardingStep(3, data),
  };
}

export function validateFinancialRecord(data, { isUpdate = false } = {}) {
  const errors = {};

  if (!isUpdate) {
    if (!data.business_id) {
      errors.business_id = 'Select a business profile.';
    }
    if (!data.period_type) {
      errors.period_type = 'Select a reporting period type.';
    }
    if (!data.period_start) {
      errors.period_start = 'Period start date is required.';
    }
    if (!data.period_end) {
      errors.period_end = 'Period end date is required.';
    } else if (data.period_start && data.period_end < data.period_start) {
      errors.period_end = 'Period end date must be on or after the start date.';
    }
  }

  if (
    data.revenue === '' ||
    data.revenue === null ||
    data.revenue === undefined ||
    !isValidOptionalDecimal(data.revenue)
  ) {
    errors.revenue = 'Enter a valid non-negative revenue amount in ₹ (up to 2 decimals).';
  }

  if (
    data.expenses === '' ||
    data.expenses === null ||
    data.expenses === undefined ||
    !isValidOptionalDecimal(data.expenses)
  ) {
    errors.expenses = 'Enter a valid non-negative expenses amount in ₹ (up to 2 decimals).';
  }

  if (data.net_profit !== '' && data.net_profit !== null && data.net_profit !== undefined) {
    if (!isValidOptionalDecimal(data.net_profit, { allowNegative: true })) {
      errors.net_profit = 'Net profit must be a valid number in ₹ (up to 2 decimals).';
    }
  }

  if (
    data.existing_monthly_debt !== '' &&
    data.existing_monthly_debt !== null &&
    data.existing_monthly_debt !== undefined
  ) {
    if (!isValidOptionalDecimal(data.existing_monthly_debt)) {
      errors.existing_monthly_debt =
        'Enter a valid non-negative monthly debt EMI in ₹ (use 0 if none).';
    }
  }

  if (!data.source_type) {
    errors.source_type = 'Select the data source type.';
  }

  if (data.notes && data.notes.length > 500) {
    errors.notes = 'Notes must be 500 characters or fewer.';
  }

  return errors;
}
