const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a numeric value as Indian Rupees (e.g., ₹1,25,000).
 * Returns '—' for null, undefined, or non-numeric values.
 */
export function formatINR(value, { decimals = false } = {}) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const num = Number(value);
  if (Number.isNaN(num)) {
    return '—';
  }
  return decimals ? inrDecimalFormatter.format(num) : inrFormatter.format(num);
}

/**
 * Format an ISO date string (YYYY-MM-DD or timestamp) into a readable Indian date.
 */
export function formatDate(dateString) {
  if (!dateString) return '—';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateString) {
  if (!dateString) return '—';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DECIMAL_DISPLAY_REGEX = /^-?\d+(\.\d+)?$/;

/**
 * Format a numeric value or exact decimal string in the given ISO 4217 currency.
 * Uses Indian digit grouping for INR and falls back safely for unknown currency codes.
 * Returns '—' for null, undefined, empty, or invalid values.
 */
export function formatMoney(value, currency = 'INR', { decimals = false } = {}) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return '—';
  }
  const str = String(value).trim();
  if (!DECIMAL_DISPLAY_REGEX.test(str)) {
    return '—';
  }
  const code = (currency || 'INR').trim().toUpperCase();
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  const options = {
    style: 'currency',
    currency: code,
    ...(decimals
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumFractionDigits: 0 }),
  };

  try {
    return new Intl.NumberFormat(locale, options).format(str);
  } catch {
    const num = Number(str);
    if (!Number.isFinite(num)) return '—';
    const fallback = decimals ? num.toFixed(2) : Math.round(num).toString();
    return `${code} ${fallback}`;
  }
}

/**
 * Display a backend ratio string with an 'x' suffix without floating-point conversion.
 */
export function formatRatio(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return '—';
  }
  const str = String(value).trim();
  if (!DECIMAL_DISPLAY_REGEX.test(str)) {
    return '—';
  }
  return `${str}x`;
}

/**
 * Display a backend percentage string with a '%' suffix without floating-point conversion.
 */
export function formatPercent(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return '—';
  }
  const str = String(value).trim();
  if (!DECIMAL_DISPLAY_REGEX.test(str)) {
    return '—';
  }
  return `${str}%`;
}

export function capitalizeLabel(value) {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
