import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, financialIntelligenceApi, parseValidationErrors } from '../services/api.js';
import { formatINR, formatMoney, formatPercent, formatRatio } from '../utils/formatters.js';
import {
  toDecimalStringOrNull,
  validateAssessmentForm,
  validateEmiForm,
  validateExternalObservation,
} from '../utils/validators.js';

describe('financialIntelligenceApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('POSTs EMI payload with Bearer token and preserves exact decimal strings', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        status: 'computed',
        scheduled_monthly_emi: '8884.88',
        final_installment_amount: '8884.85',
        final_rounding_adjustment: '-0.03',
        ending_balance: '0.00',
        schedule_reconciled: true,
        schedule: null,
      }),
    });

    const payload = {
      principal: '100000.00',
      annual_interest_rate_percent: '12.2500',
      tenure_months: 12,
      include_schedule: false,
    };

    const res = await financialIntelligenceApi.calculateEmi(payload, 'jwt-abc');
    expect(res.scheduled_monthly_emi).toBe('8884.88');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/v1/financial-intelligence/emi');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer jwt-abc');
    const parsedBody = JSON.parse(options.body);
    expect(typeof parsedBody.principal).toBe('string');
    expect(typeof parsedBody.annual_interest_rate_percent).toBe('string');
    expect(parsedBody).toEqual(payload);
  });

  it('POSTs assessment payload preserving null adjustments vs confirmed "0.00"', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ business_id: 'biz-1', foir: { status: 'computed' } }),
    });

    const payload = {
      business_id: 'biz-1',
      explicit_monthly_income: '60000.00',
      cads_adjustments: {
        base_net_profit: null,
        depreciation_amortization: '2000.00',
        taxes: null,
        capex: '0.00',
      },
      allow_indicative_proxy: false,
      external_observations: [
        {
          source_type: 'self_declared',
          period_start: '2026-04-01',
          period_end: '2026-04-30',
          period_type: 'monthly',
          currency: 'INR',
          revenue: '95000.50',
        },
      ],
    };

    await financialIntelligenceApi.runAssessment(payload, 'jwt-xyz');

    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/v1/financial-intelligence/assessments');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer jwt-xyz');
    const sent = JSON.parse(options.body);
    expect(sent.explicit_monthly_income).toBe('60000.00');
    expect(sent.cads_adjustments.taxes).toBeNull();
    expect(sent.cads_adjustments.capex).toBe('0.00');
    expect(sent.external_observations[0].revenue).toBe('95000.50');
  });

  it('rejects missing auth token without making a network request', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(
      financialIntelligenceApi.calculateEmi({
        principal: '50000.00',
        annual_interest_rate_percent: '12',
        tenure_months: 12,
      })
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('parseValidationErrors', () => {
  it('maps FastAPI 422 error details to dot-separated field paths', () => {
    const err = new ApiError({
      message: 'Request validation failed.',
      statusCode: 422,
      error: 'validation_error',
      details: [
        { loc: ['body', 'proposed_loan', 'principal'], msg: 'Input should be greater than 0' },
        { loc: ['body', 'cads_adjustments', 'taxes'], msg: 'Input should be greater than or equal to 0' },
        { loc: ['body', 'external_observations', 0, 'verification_status'], msg: 'Extra inputs are not permitted' },
      ],
    });

    expect(parseValidationErrors(err)).toEqual({
      'proposed_loan.principal': 'Input should be greater than 0',
      'cads_adjustments.taxes': 'Input should be greater than or equal to 0',
      'external_observations.0.verification_status': 'Extra inputs are not permitted',
    });
  });

  it('returns empty object when details are absent or malformed', () => {
    expect(parseValidationErrors(new Error('network error'))).toEqual({});
    expect(parseValidationErrors(new ApiError({ message: 'fail', statusCode: 500 }))).toEqual({});
  });
});

describe('formatters', () => {
  it('formats INR and preserves existing formatINR behavior', () => {
    expect(formatINR('125000')).toBe('₹1,25,000');
    expect(formatMoney('125000', 'INR')).toBe('₹1,25,000');
    expect(formatMoney('125000.50', 'INR', { decimals: true })).toBe('₹1,25,000.50');
  });

  it('formats non-INR currencies safely and handles empty/invalid inputs', () => {
    expect(formatMoney('1234.50', 'USD', { decimals: true })).toBe('$1,234.50');
    expect(formatMoney(null, 'INR')).toBe('—');
    expect(formatMoney('', 'INR')).toBe('—');
    expect(formatMoney('not-a-number', 'INR')).toBe('—');
    expect(formatMoney('100.00', 'ZZZ', { decimals: true })).toContain('100.00');
  });

  it('formats backend ratio and percent strings without float drift', () => {
    expect(formatRatio('1.5000')).toBe('1.5000x');
    expect(formatRatio('-0.4500')).toBe('-0.4500x');
    expect(formatRatio(null)).toBe('—');
    expect(formatPercent('35.00')).toBe('35.00%');
    expect(formatPercent(undefined)).toBe('—');
  });
});

describe('Phase 6 validators', () => {
  it('normalizes decimal strings without converting to Number', () => {
    expect(toDecimalStringOrNull('  100000.00 ')).toBe('100000.00');
    expect(toDecimalStringOrNull('0.00')).toBe('0.00');
    expect(toDecimalStringOrNull('   ')).toBeNull();
    expect(toDecimalStringOrNull(null)).toBeNull();
    expect(toDecimalStringOrNull(false)).toBeNull();
  });

  it('validates EMI parameters accurately with exact decimal precision', () => {
    expect(
      validateEmiForm({
        principal: '9999999999999.99',
        annual_interest_rate_percent: '10.7525',
        tenure_months: '240',
      })
    ).toEqual({});

    expect(
      validateEmiForm({
        principal: '0.00',
        annual_interest_rate_percent: '100.0001',
        tenure_months: '601',
      })
    ).toMatchObject({
      principal: expect.any(String),
      annual_interest_rate_percent: expect.any(String),
      tenure_months: expect.any(String),
    });

    expect(
      validateEmiForm({
        principal: '10000.123',
        annual_interest_rate_percent: '-1',
        tenure_months: '12.5',
      })
    ).toMatchObject({
      principal: expect.any(String),
      annual_interest_rate_percent: expect.any(String),
      tenure_months: expect.any(String),
    });
  });

  it('validates external observations and assessment contracts', () => {
    expect(
      validateExternalObservation({
        source_type: 'gst_return',
        period_start: '2026-04-01',
        period_end: '2026-04-30',
        period_type: 'monthly',
        currency: 'INR',
        revenue: '120000.00',
        expenses: '',
        net_profit: '-5000.25',
      })
    ).toEqual({});

    expect(
      validateAssessmentForm({
        business_id: '11111111-1111-4111-8111-111111111111',
        explicit_monthly_income: '',
        income_basis: 'explicit_monthly_income',
        cads_adjustments: {
          base_net_profit: '25000.00',
          taxes: '-100.00',
          capex: '0.00',
          working_capital_change: '-500.00',
        },
        period_start: '2026-05-01',
        period_end: '2026-04-01',
        max_variance_percent: '1000.01',
        external_observations: [
          {
            source_type: 'invalid_source',
            period_start: '2026-04-01',
            period_end: '2026-04-30',
            period_type: 'monthly',
            currency: 'in',
            revenue: '-1',
          },
        ],
      })
    ).toMatchObject({
      explicit_monthly_income: expect.any(String),
      'cads_adjustments.taxes': expect.any(String),
      period_end: expect.any(String),
      max_variance_percent: expect.any(String),
      'external_observations.0.source_type': expect.any(String),
      'external_observations.0.currency': expect.any(String),
      'external_observations.0.revenue': expect.any(String),
    });
  });

  it('requires strictly uppercase 3-letter ISO currency without silent uppercasing', () => {
    const base = {
      source_type: 'bank_statement',
      period_start: '2026-04-01',
      period_end: '2026-04-30',
      period_type: 'monthly',
      revenue: '1000.00',
    };
    expect(validateExternalObservation({ ...base, currency: 'INR' })).toEqual({});
    expect(validateExternalObservation({ ...base, currency: 'USD' })).toEqual({});
    expect(validateExternalObservation({ ...base, currency: 'inr' }).currency).toBeTruthy();
    expect(validateExternalObservation({ ...base, currency: 'Inr' }).currency).toBeTruthy();
    expect(validateExternalObservation({ ...base, currency: ' INR ' }).currency).toBeTruthy();
    expect(validateExternalObservation({ ...base, currency: 'IN' }).currency).toBeTruthy();
    expect(validateExternalObservation({ ...base, currency: 'INRR' }).currency).toBeTruthy();
  });

  it('validates business_id as a UUID', () => {
    expect(
      validateAssessmentForm({ business_id: '11111111-1111-4111-8111-111111111111' })
    ).toEqual({});
    expect(validateAssessmentForm({ business_id: 'not-a-uuid' }).business_id).toBeTruthy();
    expect(validateAssessmentForm({ business_id: 'biz-1' }).business_id).toBeTruthy();
    expect(validateAssessmentForm({ business_id: '' }).business_id).toBeTruthy();
  });

  it('validates income_basis, cads_basis, and dscr_period_basis allow-sets and nullability', () => {
    const bizId = '11111111-1111-4111-8111-111111111111';

    // Valid income_basis values (with required companion field where needed)
    expect(
      validateAssessmentForm({
        business_id: bizId,
        income_basis: 'explicit_monthly_income',
        explicit_monthly_income: '50000.00',
      })
    ).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, income_basis: 'reported_net_profit' })
    ).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, income_basis: 'derived_operating_surplus' })
    ).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, income_basis: null })).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, income_basis: 'bogus' }).income_basis).toBeTruthy();

    // Valid cads_basis values
    expect(
      validateAssessmentForm({
        business_id: bizId,
        cads_basis: 'explicit_cads',
        explicit_cads: '30000.00',
      })
    ).toEqual({});
    expect(
      validateAssessmentForm({
        business_id: bizId,
        cads_basis: 'structured_adjustments',
        cads_adjustments: { capex: '0.00' },
      })
    ).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, cads_basis: 'reported_net_profit_proxy' })
    ).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, cads_basis: 'derived_operating_surplus_proxy' })
    ).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, cads_basis: null })).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, cads_basis: 'invalid' }).cads_basis).toBeTruthy();

    // Valid and rejected dscr_period_basis values (non-nullable; undefined allowed for backend default)
    expect(validateAssessmentForm({ business_id: bizId })).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, dscr_period_basis: 'monthly' })).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, dscr_period_basis: 'annual' })).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, dscr_period_basis: null }).dscr_period_basis
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, dscr_period_basis: 'quarterly' }).dscr_period_basis
    ).toBeTruthy();
  });

  it('validates real ISO calendar dates including leap years', () => {
    const bizId = '11111111-1111-4111-8111-111111111111';
    const baseObs = {
      source_type: 'gst_return',
      period_type: 'monthly',
      currency: 'INR',
      revenue: '1000.00',
    };

    // Valid leap days
    expect(
      validateExternalObservation({ ...baseObs, period_start: '2024-02-29', period_end: '2024-02-29' })
    ).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, period_start: '2000-02-29', period_end: '2000-03-01' })
    ).toEqual({});

    // Impossible dates
    expect(
      validateExternalObservation({ ...baseObs, period_start: '2026-02-30', period_end: '2026-03-01' }).period_start
    ).toBeTruthy();
    expect(
      validateExternalObservation({ ...baseObs, period_start: '2026-02-29', period_end: '2026-03-01' }).period_start
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, period_start: '1900-02-29' }).period_start
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, period_end: '2026-04-31' }).period_end
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, period_start: '01-04-2026' }).period_start
    ).toBeTruthy();
  });

  it('handles array, non-object, null, and valid object values for cads_adjustments', () => {
    const bizId = '11111111-1111-4111-8111-111111111111';

    expect(validateAssessmentForm({ business_id: bizId, cads_adjustments: null })).toEqual({});
    expect(validateAssessmentForm({ business_id: bizId, cads_adjustments: undefined })).toEqual({});
    expect(
      validateAssessmentForm({ business_id: bizId, cads_adjustments: [] }).cads_adjustments
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, cads_adjustments: 'invalid' }).cads_adjustments
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, cads_adjustments: 123 }).cads_adjustments
    ).toBeTruthy();
    expect(
      validateAssessmentForm({ business_id: bizId, cads_adjustments: true }).cads_adjustments
    ).toBeTruthy();
    expect(
      validateAssessmentForm({
        business_id: bizId,
        cads_basis: 'structured_adjustments',
        cads_adjustments: [],
      }).cads_adjustments
    ).toBeTruthy();

    // All 7 fields: mix of null (unprovided), "" (blank), "0" / "0.00" (confirmed zero), and negative working capital
    expect(
      validateAssessmentForm({
        business_id: bizId,
        cads_basis: 'structured_adjustments',
        cads_adjustments: {
          base_net_profit: '-1000.00',
          depreciation_amortization: '0',
          interest_expense: '0.00',
          taxes: null,
          capex: '',
          working_capital_change: '-250.50',
          owner_drawings: undefined,
        },
      })
    ).toEqual({});
  });
});
