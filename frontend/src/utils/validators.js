const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const PINCODE_REGEX = /^[1-9]\d{5}$/;
const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/;
const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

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
    if (!data.business_name || data.business_name.trim().length < 2) {
      errors.business_name = 'Business name is required (at least 2 characters).';
    }
    if (!data.business_type) {
      errors.business_type = 'Select your legal business structure.';
    }
    if (!data.industry_sector || data.industry_sector.trim().length < 2) {
      errors.industry_sector = 'Industry or sector is required.';
    }
    const years = Number(data.years_in_operation);
    if (data.years_in_operation === '' || Number.isNaN(years) || years < 0 || years > 100) {
      errors.years_in_operation = 'Enter valid years in operation (0 to 100).';
    }
    if (!data.description || data.description.trim().length < 10) {
      errors.description = 'Provide a short description (at least 10 characters).';
    }
  }

  if (step === 2) {
    if (!data.state) {
      errors.state = 'Select your state or union territory.';
    }
    if (!data.district || data.district.trim().length < 2) {
      errors.district = 'Enter your district name.';
    }
    if (!data.pincode || !PINCODE_REGEX.test(data.pincode.trim())) {
      errors.pincode = 'Enter a valid 6-digit Indian pincode.';
    }
  }

  if (step === 3) {
    if (
      data.udyam_registration_number &&
      !UDYAM_REGEX.test(data.udyam_registration_number.trim().toUpperCase())
    ) {
      errors.udyam_registration_number =
        'Format should match UDYAM-XX-00-0000000 (e.g., UDYAM-MP-23-0012345).';
    }
    if (data.gstin && !GSTIN_REGEX.test(data.gstin.trim().toUpperCase())) {
      errors.gstin = 'Enter a valid 15-character GSTIN (e.g., 23ABCDE1234F1Z5).';
    }
    const cleanPhone = (data.contact_phone || '').replace(/\s+/g, '');
    if (!cleanPhone || !PHONE_REGEX.test(cleanPhone)) {
      errors.contact_phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!data.contact_email || !EMAIL_REGEX.test(data.contact_email.trim())) {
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

export function validateFinancialRecord(data) {
  const errors = {};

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

  const revenue = Number(data.revenue);
  if (data.revenue === '' || data.revenue === null || Number.isNaN(revenue) || revenue < 0) {
    errors.revenue = 'Enter a valid non-negative revenue amount in ₹.';
  }

  const expenses = Number(data.expenses);
  if (data.expenses === '' || data.expenses === null || Number.isNaN(expenses) || expenses < 0) {
    errors.expenses = 'Enter a valid non-negative expenses amount in ₹.';
  }

  if (data.net_profit !== '' && data.net_profit !== null && data.net_profit !== undefined) {
    const netProfit = Number(data.net_profit);
    if (Number.isNaN(netProfit)) {
      errors.net_profit = 'Net profit must be a valid number in ₹.';
    }
  }

  const debt = Number(data.existing_monthly_debt);
  if (
    data.existing_monthly_debt === '' ||
    data.existing_monthly_debt === null ||
    Number.isNaN(debt) ||
    debt < 0
  ) {
    errors.existing_monthly_debt = 'Enter existing monthly debt EMI in ₹ (use 0 if none).';
  }

  if (!data.source_type) {
    errors.source_type = 'Select the data source type.';
  }

  return errors;
}
