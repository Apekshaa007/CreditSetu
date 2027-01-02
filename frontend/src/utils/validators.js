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

const VALID_PERIOD_TYPES = new Set(['monthly', 'quarterly', 'annual', 'custom']);
const VALID_SOURCE_TYPES = new Set([
  'self_declared',
  'bank_statement',
  'gst_return',
  'upi_ledger',
  'bhashini_voice',
]);
const VALID_INCOME_BASES = new Set([
  'explicit_monthly_income',
  'reported_net_profit',
  'derived_operating_surplus',
]);
const VALID_CADS_BASES = new Set([
  'explicit_cads',
  'structured_adjustments',
  'reported_net_profit_proxy',
  'derived_operating_surplus_proxy',
]);
const VALID_DSCR_PERIOD_BASES = new Set(['monthly', 'annual']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const CURRENCY_CODE_REGEX = /^[A-Z]{3}$/;
const INTEGER_REGEX = /^\d+$/;
const RATE_DECIMAL_REGEX = /^\d{1,3}(\.\d{1,4})?$/;
const PERCENT_THRESHOLD_REGEX = /^\d{1,4}(\.\d{1,2})?$/;

/**
 * Validate a strict ISO calendar date string (YYYY-MM-DD), rejecting impossible
 * calendar dates such as 2026-02-30 or 2026-02-29 while accepting leap days like 2024-02-29.
 */
function isValidIsoDate(rawValue) {
  if (typeof rawValue !== 'string') return false;
  const match = ISO_DATE_REGEX.exec(rawValue);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Normalize an optional form input to a trimmed decimal string, or null when blank.
 * Never converts the value through JavaScript Number.
 */
export function toDecimalStringOrNull(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === 'boolean') {
    return null;
  }
  const str = String(rawValue).trim();
  return str === '' ? null : str;
}

/**
 * Parse a validated decimal string into an exact scaled BigInt for precision-safe
 * range comparisons (e.g., scale=2 for 2dp currency, scale=4 for 4dp rates).
 */
function parseScaledDecimal(str, scale) {
  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [intPart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = fracPart.padEnd(scale, '0').slice(0, scale);
  const scaled = BigInt(`${intPart}${paddedFrac}`);
  return negative ? -scaled : scaled;
}

function validateDecimalString(
  rawValue,
  {
    required = false,
    allowNegative = false,
    allowZero = true,
    regex = MONEY_DECIMAL_REGEX,
    scale = 2,
    maxScaled = null,
    label = 'Value',
  } = {}
) {
  const str = toDecimalStringOrNull(rawValue);
  if (str === null) {
    return required ? `${label} is required.` : null;
  }
  if (!regex.test(str)) {
    const dpLabel = scale === 1 ? '1 decimal place' : `${scale} decimal places`;
    return `${label} must be a valid decimal number (up to ${dpLabel}).`;
  }
  const scaled = parseScaledDecimal(str, scale);
  if (!allowNegative && scaled < 0n) {
    return `${label} cannot be negative.`;
  }
  if (!allowZero && scaled === 0n) {
    return `${label} must be greater than zero.`;
  }
  if (maxScaled !== null && scaled > maxScaled) {
    return `${label} exceeds the maximum allowed value.`;
  }
  return null;
}

/**
 * Validate EMICalculationRequest inputs matching backend Pydantic constraints:
 * principal > 0 (15 digits, 2dp), annual_interest_rate_percent 0..100 (7 digits, 4dp),
 * tenure_months integer 1..600.
 */
export function validateEmiForm(data = {}) {
  const errors = {};

  const principalErr = validateDecimalString(data.principal, {
    required: true,
    allowNegative: false,
    allowZero: false,
    regex: MONEY_DECIMAL_REGEX,
    scale: 2,
    label: 'Principal amount',
  });
  if (principalErr) errors.principal = principalErr;

  const rateErr = validateDecimalString(data.annual_interest_rate_percent, {
    required: true,
    allowNegative: false,
    allowZero: true,
    regex: RATE_DECIMAL_REGEX,
    scale: 4,
    maxScaled: 1000000n, // 100.0000
    label: 'Annual interest rate',
  });
  if (rateErr) errors.annual_interest_rate_percent = rateErr;

  const tenureRaw = toDecimalStringOrNull(data.tenure_months);
  if (tenureRaw === null) {
    errors.tenure_months = 'Tenure in months is required.';
  } else if (!INTEGER_REGEX.test(tenureRaw)) {
    errors.tenure_months = 'Tenure must be a whole number of months.';
  } else {
    const tenureNum = Number(tenureRaw);
    if (tenureNum < 1 || tenureNum > 600) {
      errors.tenure_months = 'Tenure must be between 1 and 600 months.';
    }
  }

  return errors;
}

/**
 * Validate a single ExternalFinancialObservationInput entry (no debt or
 * verification_status fields are permitted).
 */
export function validateExternalObservation(obs = {}) {
  const errors = {};

  if (!obs.source_type || !VALID_SOURCE_TYPES.has(obs.source_type)) {
    errors.source_type = 'Select a valid observation source type.';
  }
  if (obs.source_reference && String(obs.source_reference).length > 120) {
    errors.source_reference = 'Source reference must be 120 characters or fewer.';
  }
  if (!obs.period_type || !VALID_PERIOD_TYPES.has(obs.period_type)) {
    errors.period_type = 'Select a valid period type.';
  }
  const startValid = Boolean(obs.period_start) && isValidIsoDate(obs.period_start);
  const endValid = Boolean(obs.period_end) && isValidIsoDate(obs.period_end);
  if (!obs.period_start) {
    errors.period_start = 'Period start date is required.';
  } else if (!startValid) {
    errors.period_start = 'Enter a valid ISO calendar date (YYYY-MM-DD).';
  }
  if (!obs.period_end) {
    errors.period_end = 'Period end date is required.';
  } else if (!endValid) {
    errors.period_end = 'Enter a valid ISO calendar date (YYYY-MM-DD).';
  } else if (startValid && obs.period_end < obs.period_start) {
    errors.period_end = 'Period end date must be on or after the start date.';
  }

  if (typeof obs.currency !== 'string' || !CURRENCY_CODE_REGEX.test(obs.currency)) {
    errors.currency = 'Currency must be exactly 3 uppercase ISO letters (e.g., INR).';
  }

  const revErr = validateDecimalString(obs.revenue, {
    required: true,
    allowNegative: false,
    allowZero: true,
    label: 'Revenue',
  });
  if (revErr) errors.revenue = revErr;

  const expErr = validateDecimalString(obs.expenses, {
    required: false,
    allowNegative: false,
    allowZero: true,
    label: 'Expenses',
  });
  if (expErr) errors.expenses = expErr;

  const npErr = validateDecimalString(obs.net_profit, {
    required: false,
    allowNegative: true,
    allowZero: true,
    label: 'Net profit',
  });
  if (npErr) errors.net_profit = npErr;

  return errors;
}

/**
 * Validate FinancialAssessmentRequest inputs matching backend Phase 5 contracts.
 * Blank optional CADS adjustment fields represent null (unprovided), never zero.
 */
export function validateAssessmentForm(data = {}) {
  const errors = {};

  if (!data.business_id) {
    errors.business_id = 'Select a business profile.';
  } else if (typeof data.business_id !== 'string' || !UUID_REGEX.test(data.business_id.trim())) {
    errors.business_id = 'Business ID must be a valid UUID.';
  }

  const hasPeriodStart =
    data.period_start !== null && data.period_start !== undefined && data.period_start !== '';
  const hasPeriodEnd =
    data.period_end !== null && data.period_end !== undefined && data.period_end !== '';
  const startValid = hasPeriodStart && isValidIsoDate(data.period_start);
  const endValid = hasPeriodEnd && isValidIsoDate(data.period_end);

  if (hasPeriodStart && !startValid) {
    errors.period_start = 'Enter a valid ISO calendar date (YYYY-MM-DD).';
  }
  if (hasPeriodEnd && !endValid) {
    errors.period_end = 'Enter a valid ISO calendar date (YYYY-MM-DD).';
  } else if (startValid && endValid && data.period_end < data.period_start) {
    errors.period_end = 'Period end date must be on or after the start date.';
  }

  if (
    data.income_basis !== null &&
    data.income_basis !== undefined &&
    data.income_basis !== '' &&
    !VALID_INCOME_BASES.has(data.income_basis)
  ) {
    errors.income_basis = 'Select a valid income basis.';
  }

  if (
    data.cads_basis !== null &&
    data.cads_basis !== undefined &&
    data.cads_basis !== '' &&
    !VALID_CADS_BASES.has(data.cads_basis)
  ) {
    errors.cads_basis = 'Select a valid CADS basis.';
  }

  if (
    data.dscr_period_basis !== undefined &&
    !VALID_DSCR_PERIOD_BASES.has(data.dscr_period_basis)
  ) {
    errors.dscr_period_basis = 'DSCR period basis must be monthly or annual.';
  }

  if (data.proposed_loan) {
    const loanErrors = validateEmiForm(data.proposed_loan);
    for (const [k, v] of Object.entries(loanErrors)) {
      errors[`proposed_loan.${k}`] = v;
    }
  }

  const incomeErr = validateDecimalString(data.explicit_monthly_income, {
    allowNegative: true,
    label: 'Explicit monthly income',
  });
  if (incomeErr) errors.explicit_monthly_income = incomeErr;

  const debtErr = validateDecimalString(data.explicit_existing_monthly_debt, {
    allowNegative: false,
    label: 'Explicit existing monthly debt',
  });
  if (debtErr) errors.explicit_existing_monthly_debt = debtErr;

  const otherOblErr = validateDecimalString(data.other_fixed_monthly_obligations, {
    allowNegative: false,
    label: 'Other fixed monthly obligations',
  });
  if (otherOblErr) errors.other_fixed_monthly_obligations = otherOblErr;

  const cadsErr = validateDecimalString(data.explicit_cads, {
    allowNegative: true,
    label: 'Explicit CADS',
  });
  if (cadsErr) errors.explicit_cads = cadsErr;

  if (
    data.income_basis === 'explicit_monthly_income' &&
    toDecimalStringOrNull(data.explicit_monthly_income) === null
  ) {
    errors.explicit_monthly_income =
      'Explicit monthly income is required when explicit income basis is selected.';
  }

  if (
    data.cads_basis === 'explicit_cads' &&
    toDecimalStringOrNull(data.explicit_cads) === null
  ) {
    errors.explicit_cads = 'Explicit CADS is required when explicit CADS basis is selected.';
  }

  const hasCadsAdjustments =
    data.cads_adjustments !== null && data.cads_adjustments !== undefined;
  const isValidCadsAdjustmentsObj =
    hasCadsAdjustments &&
    typeof data.cads_adjustments === 'object' &&
    !Array.isArray(data.cads_adjustments);

  if (hasCadsAdjustments && !isValidCadsAdjustmentsObj) {
    errors.cads_adjustments = 'CADS adjustments must be an object.';
  }

  if (
    data.cads_basis === 'structured_adjustments' &&
    !isValidCadsAdjustmentsObj &&
    !errors.cads_adjustments
  ) {
    errors.cads_adjustments =
      'CADS adjustments are required when structured adjustments basis is selected.';
  }

  if (isValidCadsAdjustmentsObj) {
    const adjFields = [
      { key: 'base_net_profit', allowNegative: true, label: 'Base net profit' },
      {
        key: 'depreciation_amortization',
        allowNegative: false,
        label: 'Depreciation & amortization',
      },
      { key: 'interest_expense', allowNegative: false, label: 'Interest expense' },
      { key: 'taxes', allowNegative: false, label: 'Taxes' },
      { key: 'capex', allowNegative: false, label: 'Capex' },
      {
        key: 'working_capital_change',
        allowNegative: true,
        label: 'Working capital change',
      },
      { key: 'owner_drawings', allowNegative: false, label: 'Owner drawings' },
    ];
    for (const field of adjFields) {
      const err = validateDecimalString(data.cads_adjustments[field.key], {
        allowNegative: field.allowNegative,
        label: field.label,
      });
      if (err) errors[`cads_adjustments.${field.key}`] = err;
    }
  }

  const varianceErr = validateDecimalString(data.max_variance_percent, {
    allowNegative: false,
    regex: PERCENT_THRESHOLD_REGEX,
    scale: 2,
    maxScaled: 100000n, // 1000.00
    label: 'Max variance threshold',
  });
  if (varianceErr) errors.max_variance_percent = varianceErr;

  if (Array.isArray(data.external_observations)) {
    data.external_observations.forEach((obs, index) => {
      const obsErrors = validateExternalObservation(obs);
      for (const [k, v] of Object.entries(obsErrors)) {
        errors[`external_observations.${index}.${k}`] = v;
      }
    });
  }

  return errors;
}
