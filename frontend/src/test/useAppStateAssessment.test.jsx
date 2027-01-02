import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as useAuthModule from '../hooks/useAuth.jsx';
import { AuthProvider } from '../hooks/useAuth.jsx';
import {
  AppStateProvider,
  buildAssessmentPayload,
  stableStringify,
  useAppState,
} from '../hooks/useAppState.jsx';
import { financialApi, financialIntelligenceApi } from '../services/api.js';

const BIZ_A = '11111111-1111-4111-8111-111111111111';
const BIZ_B = '22222222-2222-4222-8222-222222222222';
const USER_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeAuth(userId = USER_1, token = 'jwt-user-1') {
  if (!userId || !token) {
    return { isConfigured: true, session: null, backendUser: null };
  }
  return {
    isConfigured: true,
    session: { access_token: token, user: { id: userId, email: `${userId}@test.in` } },
    backendUser: {
      authenticated: true,
      user: { user_id: userId, email: `${userId}@test.in`, role: 'authenticated' },
    },
  };
}

function mockWorkspaceFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const u = String(url);
    if (u.includes('/businesses')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            { id: BIZ_A, business_name: 'Unit A' },
            { id: BIZ_B, business_name: 'Unit B' },
          ],
          count: 2,
        }),
      };
    }
    if (u.includes('/financial-records')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [{ id: 'rec-1', business_id: BIZ_A }],
          count: 1,
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ items: [], count: 0 }) };
  });
}

function makeWrapper(auth) {
  return function Wrapper({ children }) {
    return (
      <AuthProvider initialAuth={auth}>
        <AppStateProvider>{children}</AppStateProvider>
      </AuthProvider>
    );
  };
}

describe('buildAssessmentPayload', () => {
  it('preserves decimal strings, sets defaults for non-nullable fields, omits empty enums, and keeps null vs 0.00', () => {
    const payload = buildAssessmentPayload(
      {
        income_basis: '',
        cads_basis: null,
        other_fixed_monthly_obligations: '',
        explicit_monthly_income: '60000.50',
        explicit_existing_monthly_debt: '0.00',
        period_start: '',
        period_end: null,
        proposed_loan: {
          principal: '100000.00',
          annual_interest_rate_percent: '12.2500',
          tenure_months: '12',
          include_schedule: true,
        },
        cads_adjustments: {
          base_net_profit: '',
          depreciation_amortization: '2000.00',
          interest_expense: '0',
          taxes: null,
          capex: '0.00',
          working_capital_change: '-500.25',
          owner_drawings: undefined,
        },
        external_observations: [
          {
            source_type: 'gst_return',
            period_start: '2026-04-01',
            period_end: '2026-04-30',
            period_type: 'monthly',
            currency: 'INR',
            revenue: '95000.00',
            expenses: '',
            verification_status: 'verified',
            existing_monthly_debt: '500.00',
          },
        ],
      },
      BIZ_A
    );

    expect(payload.business_id).toBe(BIZ_A);
    expect(payload.other_fixed_monthly_obligations).toBe('0.00');
    expect(payload.allow_indicative_proxy).toBe(false);
    expect(payload.dscr_period_basis).toBe('monthly');
    expect(payload.include_unverified).toBe(true);
    expect('income_basis' in payload).toBe(false);
    expect('cads_basis' in payload).toBe(false);
    expect('period_start' in payload).toBe(false);
    expect('period_end' in payload).toBe(false);
    expect(payload.explicit_monthly_income).toBe('60000.50');
    expect(payload.explicit_existing_monthly_debt).toBe('0.00');
    expect(payload.proposed_loan).toEqual({
      principal: '100000.00',
      annual_interest_rate_percent: '12.2500',
      tenure_months: 12,
      include_schedule: true,
    });
    expect(payload.cads_adjustments).toEqual({
      base_net_profit: null,
      depreciation_amortization: '2000.00',
      interest_expense: '0.00',
      taxes: null,
      capex: '0.00',
      working_capital_change: '-500.25',
      owner_drawings: null,
    });
    expect(payload.external_observations).toEqual([
      {
        source_type: 'gst_return',
        period_start: '2026-04-01',
        period_end: '2026-04-30',
        period_type: 'monthly',
        currency: 'INR',
        revenue: '95000.00',
      },
    ]);
  });
});

describe('useAppState financial assessment integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('never calls runAssessment during refreshAll and supports explicit invocation + cache reuse', async () => {
    mockWorkspaceFetch();
    const assessmentResp = {
      business_id: BIZ_A,
      foir: { status: 'insufficient_data' },
      dscr: { status: 'not_applicable' },
      triangulation: { status: 'insufficient_data' },
    };
    const runSpy = vi
      .spyOn(financialIntelligenceApi, 'runAssessment')
      .mockResolvedValue(assessmentResp);

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });

    await waitFor(() => {
      expect(result.current.businesses).toHaveLength(2);
    });
    expect(runSpy).not.toHaveBeenCalled();
    expect(result.current.activeAssessmentStatus).toBe('idle');

    // Explicit call fetches once and preserves insufficient_data / not_applicable as valid results
    let first;
    await act(async () => {
      first = await result.current.runFinancialAssessment({ explicit_monthly_income: '50000.00' });
    });
    expect(runSpy).toHaveBeenCalledTimes(1);
    expect(first).toEqual(assessmentResp);
    expect(result.current.activeAssessmentStatus).toBe('ready');
    expect(result.current.activeAssessment.foir.status).toBe('insufficient_data');
    expect(result.current.activeAssessment.dscr.status).toBe('not_applicable');

    // Repeat identical call hits cache
    let second;
    await act(async () => {
      second = await result.current.runFinancialAssessment({ explicit_monthly_income: '50000.00' });
    });
    expect(runSpy).toHaveBeenCalledTimes(1);
    expect(second).toEqual(assessmentResp);

    // Different payload or force=true triggers a new network request
    await act(async () => {
      await result.current.runFinancialAssessment(
        { explicit_monthly_income: '50000.00' },
        { force: true }
      );
    });
    expect(runSpy).toHaveBeenCalledTimes(2);
  });

  it('keeps separate cache entries per business and isolates stale tracking', async () => {
    mockWorkspaceFetch();
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockImplementation(async (payload) => ({
      business_id: payload.business_id,
      marker: `result-for-${payload.business_id}`,
    }));
    vi.spyOn(financialApi, 'create').mockResolvedValueOnce({
      id: 'rec-new',
      business_id: BIZ_A,
    });

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    await act(async () => {
      await result.current.runFinancialAssessment({ business_id: BIZ_A });
      await result.current.runFinancialAssessment({ business_id: BIZ_B });
    });

    expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('ready');
    expect(result.current.assessmentsByBusiness[BIZ_B].status).toBe('ready');

    // Mutate BIZ_A -> only BIZ_A becomes stale
    await act(async () => {
      await result.current.addFinancialRecord({ business_id: BIZ_A, revenue: '100.00' });
    });
    expect(result.current.assessmentsByBusiness[BIZ_A].isStale).toBe(true);
    expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('stale');
    expect(result.current.assessmentsByBusiness[BIZ_B].isStale).toBe(false);
    expect(result.current.assessmentsByBusiness[BIZ_B].status).toBe('ready');

    // Switch to BIZ_B -> sees BIZ_B's fresh cached result
    act(() => {
      result.current.setActiveBusinessId(BIZ_B);
    });
    expect(result.current.activeAssessment.marker).toBe(`result-for-${BIZ_B}`);
    expect(result.current.activeAssessmentStatus).toBe('ready');
  });

  it('marks stale after successful updateFinancialRecord and not after failed mutations', async () => {
    mockWorkspaceFetch();
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockResolvedValue({
      business_id: BIZ_A,
      marker: 'fresh',
    });
    vi.spyOn(financialApi, 'create').mockRejectedValueOnce(new Error('Create failed'));
    vi.spyOn(financialApi, 'update').mockRejectedValueOnce(new Error('Update failed'));

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    await act(async () => {
      await result.current.runFinancialAssessment({ business_id: BIZ_A });
    });
    expect(result.current.activeAssessmentIsStale).toBe(false);

    // Failed create & failed update must NOT mark stale
    await act(async () => {
      await expect(
        result.current.addFinancialRecord({ business_id: BIZ_A })
      ).rejects.toThrow('Create failed');
    });
    await act(async () => {
      await expect(
        result.current.updateFinancialRecord('rec-1', { revenue: '100.00' })
      ).rejects.toThrow('Update failed');
    });
    expect(result.current.activeAssessmentIsStale).toBe(false);
    expect(result.current.activeAssessmentStatus).toBe('ready');

    // Successful update DOES mark stale
    vi.spyOn(financialApi, 'update').mockResolvedValueOnce({
      id: 'rec-1',
      business_id: BIZ_A,
    });
    await act(async () => {
      await result.current.updateFinancialRecord('rec-1', { revenue: '200.00' });
    });
    expect(result.current.activeAssessmentIsStale).toBe(true);
    expect(result.current.activeAssessmentStatus).toBe('stale');
  });

  it('prevents outdated concurrent response and post-mutation response from overwriting newer state', async () => {
    mockWorkspaceFetch();
    const resolvers = [];
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        })
    );

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    let p1;
    let p2;
    await act(async () => {
      p1 = result.current.runFinancialAssessment({ explicit_monthly_income: '10000.00' });
      p2 = result.current.runFinancialAssessment({ explicit_monthly_income: '20000.00' });
    });

    // Resolve newer request first, then older request -> older must NOT overwrite
    await act(async () => {
      resolvers[1]({ business_id: BIZ_A, marker: 'newer' });
      await p2;
      resolvers[0]({ business_id: BIZ_A, marker: 'older' });
      await p1;
    });
    expect(result.current.activeAssessment.marker).toBe('newer');

    // Mutation occurring while assessment is in flight invalidates response
    let p3;
    vi.spyOn(financialApi, 'create').mockResolvedValueOnce({ id: 'rec-2', business_id: BIZ_A });
    await act(async () => {
      p3 = result.current.runFinancialAssessment({ explicit_monthly_income: '30000.00' });
      await result.current.addFinancialRecord({ business_id: BIZ_A });
      resolvers[2]({ business_id: BIZ_A, marker: 'pre-mutation-stale' });
      await p3;
    });
    expect(result.current.activeAssessment.marker).toBe('newer');
    expect(result.current.activeAssessmentStatus).toBe('stale');
    expect(result.current.activeAssessmentIsStale).toBe(true);
  });

  it('clears cached assessment and discards in-flight responses on sign-out and user change without remounting', async () => {
    mockWorkspaceFetch();
    const apiErr = Object.assign(new Error('Validation failed'), {
      statusCode: 422,
      details: [{ loc: ['body', 'business_id'], msg: 'bad uuid' }],
    });
    let resolveInFlight;
    vi.spyOn(financialIntelligenceApi, 'runAssessment')
      .mockResolvedValueOnce({ business_id: BIZ_A, marker: 'user-1-result' })
      .mockRejectedValueOnce(apiErr)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInFlight = resolve;
          })
      );

    let currentAuth = {
      accessToken: 'jwt-1',
      isAuthenticated: true,
      user: { id: USER_1, email: `${USER_1}@test.in` },
      backendUser: {
        authenticated: true,
        user: { user_id: USER_1, email: `${USER_1}@test.in`, role: 'authenticated' },
      },
    };
    const authSpy = vi.spyOn(useAuthModule, 'useAuth').mockImplementation(() => currentAuth);

    function DirectWrapper({ children }) {
      return <AppStateProvider>{children}</AppStateProvider>;
    }

    const { result, rerender } = renderHook(() => useAppState(), { wrapper: DirectWrapper });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    await act(async () => {
      await result.current.runFinancialAssessment({ business_id: BIZ_A });
    });
    expect(result.current.activeAssessment.marker).toBe('user-1-result');

    // Error state preserves full ApiError & details
    await act(async () => {
      await expect(
        result.current.runFinancialAssessment({ business_id: BIZ_A }, { force: true })
      ).rejects.toMatchObject({ statusCode: 422 });
    });
    expect(result.current.activeAssessmentStatus).toBe('error');
    expect(result.current.activeAssessmentError.details).toEqual([
      { loc: ['body', 'business_id'], msg: 'bad uuid' },
    ]);

    // Switching user clears state inside the same mounted AppStateProvider
    currentAuth = {
      accessToken: 'jwt-2',
      isAuthenticated: true,
      user: { id: USER_2, email: `${USER_2}@test.in` },
      backendUser: {
        authenticated: true,
        user: { user_id: USER_2, email: `${USER_2}@test.in`, role: 'authenticated' },
      },
    };
    rerender();
    await waitFor(() => expect(result.current.assessmentsByBusiness).toEqual({}));
    expect(result.current.activeAssessmentStatus).toBe('idle');

    // Start in-flight request then sign out -> response must be discarded
    let inFlightPromise;
    await act(async () => {
      inFlightPromise = result.current.runFinancialAssessment({ business_id: BIZ_A });
    });
    currentAuth = {
      accessToken: null,
      isAuthenticated: false,
      user: null,
      backendUser: null,
    };
    rerender();
    await act(async () => {
      resolveInFlight({ business_id: BIZ_A, marker: 'should-be-discarded' });
      await inFlightPromise;
    });
    expect(result.current.assessmentsByBusiness).toEqual({});
    expect(result.current.activeAssessment).toBeNull();
    authSpy.mockRestore();
  });

  it('preserves cached assessment and valid in-flight request across same-user token refresh', async () => {
    mockWorkspaceFetch();
    let resolveSecond;
    let capturedSignal;
    vi.spyOn(financialIntelligenceApi, 'runAssessment')
      .mockResolvedValueOnce({ business_id: BIZ_A, marker: 'cached-before-refresh' })
      .mockImplementationOnce((_payload, _token, signal) => {
        capturedSignal = signal;
        return new Promise((resolve) => {
          resolveSecond = resolve;
        });
      });

    let currentAuth = {
      accessToken: 'jwt-token-v1',
      isAuthenticated: true,
      user: { id: USER_1, email: `${USER_1}@test.in` },
      backendUser: {
        authenticated: true,
        user: { user_id: USER_1, email: `${USER_1}@test.in`, role: 'authenticated' },
      },
    };
    const authSpy = vi.spyOn(useAuthModule, 'useAuth').mockImplementation(() => currentAuth);

    function DirectWrapper({ children }) {
      return <AppStateProvider>{children}</AppStateProvider>;
    }

    const { result, rerender } = renderHook(() => useAppState(), { wrapper: DirectWrapper });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    // Populate BIZ_A cache
    await act(async () => {
      await result.current.runFinancialAssessment({ business_id: BIZ_A });
    });
    expect(result.current.assessmentsByBusiness[BIZ_A].data.marker).toBe('cached-before-refresh');

    // Start in-flight request for BIZ_B
    let bizBPromise;
    await act(async () => {
      bizBPromise = result.current.runFinancialAssessment({ business_id: BIZ_B });
    });

    // Refresh token for the SAME user -> BIZ_A cache must persist, BIZ_B request must NOT abort
    currentAuth = { ...currentAuth, accessToken: 'jwt-token-v2' };
    rerender();
    await waitFor(() => expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('ready'));
    expect(capturedSignal.aborted).toBe(false);

    await act(async () => {
      resolveSecond({ business_id: BIZ_B, marker: 'completed-after-refresh' });
      await bizBPromise;
    });
    expect(result.current.assessmentsByBusiness[BIZ_A].data.marker).toBe('cached-before-refresh');
    expect(result.current.assessmentsByBusiness[BIZ_B].data.marker).toBe('completed-after-refresh');
    authSpy.mockRestore();
  });

  it('falls back to activeBusiness.id when create response and payload lack business_id, and prefers created.business_id', async () => {
    mockWorkspaceFetch();
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockImplementation(async (payload) => ({
      business_id: payload.business_id,
      marker: `fresh-${payload.business_id}`,
    }));

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    await act(async () => {
      await result.current.runFinancialAssessment({ business_id: BIZ_A });
      await result.current.runFinancialAssessment({ business_id: BIZ_B });
    });

    // Case 1: created.business_id (BIZ_B) wins over payload.business_id (BIZ_A)
    vi.spyOn(financialApi, 'create').mockResolvedValueOnce({ id: 'rec-b', business_id: BIZ_B });
    await act(async () => {
      await result.current.addFinancialRecord({ business_id: BIZ_A, revenue: '100.00' });
    });
    expect(result.current.assessmentsByBusiness[BIZ_B].status).toBe('stale');
    expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('ready');

    // Case 2: both created.business_id and payload.business_id absent -> falls back to activeBusiness.id (BIZ_A)
    vi.spyOn(financialApi, 'create').mockResolvedValueOnce({ id: 'rec-fallback' });
    await act(async () => {
      await result.current.addFinancialRecord({ revenue: '200.00' });
    });
    expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('stale');
    expect(result.current.assessmentsByBusiness[BIZ_A].isStale).toBe(true);
  });

  it('invalidates assessment and discards outdated response when updateFinancialRecord completes mid-flight', async () => {
    mockWorkspaceFetch();
    const resolvers = [];
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        })
    );

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));

    // Seed initial ready assessment
    let initialPromise;
    await act(async () => {
      initialPromise = result.current.runFinancialAssessment({ explicit_monthly_income: '40000.00' });
    });
    await act(async () => {
      resolvers[0]({ business_id: BIZ_A, marker: 'initial' });
      await initialPromise;
    });
    expect(result.current.activeAssessment.marker).toBe('initial');

    // Start new assessment, then succeed on updateFinancialRecord while it is in flight
    let inFlight;
    vi.spyOn(financialApi, 'update').mockResolvedValueOnce({ id: 'rec-1', business_id: BIZ_A });
    await act(async () => {
      inFlight = result.current.runFinancialAssessment({ explicit_monthly_income: '50000.00' });
      await result.current.updateFinancialRecord('rec-1', { revenue: '99000.00' });
      resolvers[1]({ business_id: BIZ_A, marker: 'outdated-after-update' });
      await inFlight;
    });

    expect(result.current.activeAssessment.marker).toBe('initial');
    expect(result.current.activeAssessmentStatus).toBe('stale');
    expect(result.current.activeAssessmentIsStale).toBe(true);
  });

  it('keeps in-flight assessment isolated to its original business after switching active business', async () => {
    mockWorkspaceFetch();
    let resolveBizA;
    vi.spyOn(financialIntelligenceApi, 'runAssessment').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBizA = resolve;
        })
    );

    const { result } = renderHook(() => useAppState(), { wrapper: makeWrapper(makeAuth()) });
    await waitFor(() => expect(result.current.businesses).toHaveLength(2));
    expect(result.current.activeBusiness.id).toBe(BIZ_A);

    let promiseA;
    await act(async () => {
      promiseA = result.current.runFinancialAssessment({ explicit_monthly_income: '50000.00' });
    });

    // Switch to BIZ_B before BIZ_A finishes
    act(() => {
      result.current.setActiveBusinessId(BIZ_B);
    });
    expect(result.current.activeAssessmentStatus).toBe('idle');
    expect(result.current.activeAssessment).toBeNull();

    // Resolve BIZ_A -> must populate BIZ_A only; BIZ_B stays idle
    await act(async () => {
      resolveBizA({ business_id: BIZ_A, marker: 'biz-a-only' });
      await promiseA;
    });
    expect(result.current.activeBusiness.id).toBe(BIZ_B);
    expect(result.current.activeAssessmentStatus).toBe('idle');
    expect(result.current.activeAssessment).toBeNull();
    expect(result.current.assessmentsByBusiness[BIZ_A].status).toBe('ready');
    expect(result.current.assessmentsByBusiness[BIZ_A].data.marker).toBe('biz-a-only');
  });
});

describe('stableStringify', () => {
  it('produces identical keys regardless of nested object property insertion order', () => {
    const a = { z: 1, nested: { b: '2', a: '1' }, arr: [{ y: 2, x: 1 }] };
    const b = { arr: [{ x: 1, y: 2 }], nested: { a: '1', b: '2' }, z: 1 };
    expect(stableStringify(a)).toBe(stableStringify(b));
  });

  it('treats array element order as significant', () => {
    expect(stableStringify([{ id: '1' }, { id: '2' }])).not.toBe(
      stableStringify([{ id: '2' }, { id: '1' }])
    );
  });

  it('keeps omitted properties distinct from explicit null', () => {
    expect(stableStringify({})).not.toBe(stableStringify({ taxes: null }));
  });

  it('keeps "100.00" and "100" distinct as decimal strings', () => {
    expect(stableStringify({ amount: '100.00' })).not.toBe(stableStringify({ amount: '100' }));
  });
});
