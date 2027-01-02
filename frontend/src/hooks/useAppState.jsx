import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  auditApi,
  businessApi,
  consentApi,
  financialApi,
  financialIntelligenceApi,
} from '../services/api.js';
import { toDecimalStringOrNull } from '../utils/validators.js';
import { useAuth } from './useAuth.jsx';

const AppStateContext = createContext(null);

const EMPTY_ASSESSMENT_ENTRY = Object.freeze({
  status: 'idle',
  data: null,
  error: null,
  isStale: false,
  requestKey: null,
  updatedAt: null,
});

const CADS_ADJUSTMENT_FIELDS = [
  'base_net_profit',
  'depreciation_amortization',
  'interest_expense',
  'taxes',
  'capex',
  'working_capital_change',
  'owner_drawings',
];

function normalizeList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

/**
 * Normalize an optional monetary/decimal string without JS Number conversion.
 * Confirmed zero ("0", "0.0") serializes as "0.00"; blank/null/undefined -> null.
 */
function normalizeAdjustmentDecimal(rawValue) {
  const str = toDecimalStringOrNull(rawValue);
  if (str === null) return null;
  if (str === '0' || str === '0.0' || str === '-0' || str === '-0.0') {
    return '0.00';
  }
  return str;
}

function normalizeOptionalString(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const str = String(rawValue).trim();
  return str === '' ? null : str;
}

function buildExternalObservationPayload(obs) {
  const payload = {
    source_type: obs.source_type,
    period_start: obs.period_start,
    period_end: obs.period_end,
    period_type: obs.period_type,
    currency: typeof obs.currency === 'string' ? obs.currency : 'INR',
    revenue: toDecimalStringOrNull(obs.revenue),
  };

  if (obs.source_reference !== undefined && obs.source_reference !== null && obs.source_reference !== '') {
    payload.source_reference = String(obs.source_reference);
  }

  const expenses = toDecimalStringOrNull(obs.expenses);
  if (expenses !== null) {
    payload.expenses = expenses;
  }

  const netProfit = toDecimalStringOrNull(obs.net_profit);
  if (netProfit !== null) {
    payload.net_profit = netProfit;
  }

  return payload;
}

/**
 * Build a strict FinancialAssessmentRequest payload matching Phase 5 schemas:
 * - Preserves decimal strings without JS Number conversion.
 * - Never emits null for non-nullable backend fields.
 * - Omits empty optional enums (income_basis, cads_basis) and dates.
 * - Preserves null (unprovided) vs "0.00" (confirmed zero) on cads_adjustments.
 */
export function buildAssessmentPayload(input = {}, fallbackBusinessId = null) {
  const businessId = input.business_id || fallbackBusinessId;
  const payload = {
    business_id: businessId,
    other_fixed_monthly_obligations:
      toDecimalStringOrNull(input.other_fixed_monthly_obligations) ?? '0.00',
    allow_indicative_proxy:
      typeof input.allow_indicative_proxy === 'boolean' ? input.allow_indicative_proxy : false,
    dscr_period_basis:
      input.dscr_period_basis !== undefined &&
      input.dscr_period_basis !== null &&
      input.dscr_period_basis !== ''
        ? input.dscr_period_basis
        : 'monthly',
    include_unverified:
      typeof input.include_unverified === 'boolean' ? input.include_unverified : true,
    external_observations: Array.isArray(input.external_observations)
      ? input.external_observations.map(buildExternalObservationPayload)
      : [],
  };

  if (input.proposed_loan && typeof input.proposed_loan === 'object') {
    const loan = input.proposed_loan;
    const tenureRaw = toDecimalStringOrNull(loan.tenure_months);
    const tenureValue =
      tenureRaw !== null && /^\d+$/.test(tenureRaw) ? parseInt(tenureRaw, 10) : loan.tenure_months;
    payload.proposed_loan = {
      principal: toDecimalStringOrNull(loan.principal),
      annual_interest_rate_percent: toDecimalStringOrNull(loan.annual_interest_rate_percent),
      tenure_months: tenureValue,
      include_schedule: Boolean(loan.include_schedule),
    };
  }

  const explicitIncome = toDecimalStringOrNull(input.explicit_monthly_income);
  if (explicitIncome !== null) payload.explicit_monthly_income = explicitIncome;

  const explicitDebt = toDecimalStringOrNull(input.explicit_existing_monthly_debt);
  if (explicitDebt !== null) payload.explicit_existing_monthly_debt = explicitDebt;

  const explicitCads = toDecimalStringOrNull(input.explicit_cads);
  if (explicitCads !== null) payload.explicit_cads = explicitCads;

  const maxVariance = toDecimalStringOrNull(input.max_variance_percent);
  if (maxVariance !== null) payload.max_variance_percent = maxVariance;

  const incomeBasis = normalizeOptionalString(input.income_basis);
  if (incomeBasis !== null) payload.income_basis = incomeBasis;

  const cadsBasis = normalizeOptionalString(input.cads_basis);
  if (cadsBasis !== null) payload.cads_basis = cadsBasis;

  const periodStart = normalizeOptionalString(input.period_start);
  if (periodStart !== null) payload.period_start = periodStart;

  const periodEnd = normalizeOptionalString(input.period_end);
  if (periodEnd !== null) payload.period_end = periodEnd;

  if (
    input.cads_adjustments &&
    typeof input.cads_adjustments === 'object' &&
    !Array.isArray(input.cads_adjustments)
  ) {
    const adj = {};
    for (const field of CADS_ADJUSTMENT_FIELDS) {
      adj[field] = normalizeAdjustmentDecimal(input.cads_adjustments[field]);
    }
    payload.cads_adjustments = adj;
  }

  return payload;
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function AppStateProvider({ children }) {
  const { accessToken, isAuthenticated, user, backendUser } = useAuth();
  const currentUserId = backendUser?.user?.user_id || user?.id || null;

  const [businesses, setBusinesses] = useState([]);
  const [activeBusinessId, setActiveBusinessId] = useState(null);
  const [financialRecords, setFinancialRecords] = useState([]);
  const [consents, setConsents] = useState([]);
  const [consentHistory, setConsentHistory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // In-memory assessment cache keyed by business_id (never persisted to storage).
  const [assessmentsByBusiness, setAssessmentsByBusiness] = useState({});
  const assessmentsRef = useRef({});
  const authGenerationRef = useRef(0);
  const prevUserIdRef = useRef(currentUserId);
  const mutationVersionByBusinessRef = useRef({});
  const requestSeqByBusinessRef = useRef({});
  const inFlightControllersRef = useRef({});

  const updateAssessmentsMap = useCallback((updater) => {
    setAssessmentsByBusiness((prev) => {
      const next = updater(prev);
      assessmentsRef.current = next;
      return next;
    });
  }, []);

  const abortAllAssessmentRequests = useCallback(() => {
    const controllers = inFlightControllersRef.current;
    Object.values(controllers).forEach((controller) => {
      try {
        controller.abort();
      } catch {
        // Ignore abort errors on already-settled controllers
      }
    });
    inFlightControllersRef.current = {};
  }, []);

  const resetAllAssessments = useCallback(() => {
    authGenerationRef.current += 1;
    abortAllAssessmentRequests();
    mutationVersionByBusinessRef.current = {};
    requestSeqByBusinessRef.current = {};
    assessmentsRef.current = {};
    setAssessmentsByBusiness({});
  }, [abortAllAssessmentRequests]);

  const markAssessmentStale = useCallback(
    (businessId) => {
      if (!businessId) return;
      mutationVersionByBusinessRef.current[businessId] =
        (mutationVersionByBusinessRef.current[businessId] || 0) + 1;

      const controller = inFlightControllersRef.current[businessId];
      if (controller) {
        try {
          controller.abort();
        } catch {
          // Ignore abort errors
        }
        delete inFlightControllersRef.current[businessId];
      }

      updateAssessmentsMap((prev) => {
        const existing = prev[businessId];
        if (!existing || existing.status === 'idle') {
          return prev;
        }
        if (existing.data) {
          return {
            ...prev,
            [businessId]: {
              ...existing,
              status: 'stale',
              isStale: true,
              error: null,
            },
          };
        }
        return {
          ...prev,
          [businessId]: { ...EMPTY_ASSESSMENT_ENTRY },
        };
      });
    },
    [updateAssessmentsMap]
  );

  const clearAssessment = useCallback(
    (businessId) => {
      if (!businessId) return;
      requestSeqByBusinessRef.current[businessId] =
        (requestSeqByBusinessRef.current[businessId] || 0) + 1;
      const controller = inFlightControllersRef.current[businessId];
      if (controller) {
        try {
          controller.abort();
        } catch {
          // Ignore abort errors
        }
        delete inFlightControllersRef.current[businessId];
      }
      updateAssessmentsMap((prev) => {
        if (!(businessId in prev)) return prev;
        const next = { ...prev };
        delete next[businessId];
        return next;
      });
    },
    [updateAssessmentsMap]
  );

  const refreshAll = useCallback(
    async (signal) => {
      if (!accessToken) {
        setBusinesses([]);
        setActiveBusinessId(null);
        setFinancialRecords([]);
        setConsents([]);
        setConsentHistory([]);
        setAuditLogs([]);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [bizRes, finRes, consentRes, historyRes, auditRes] = await Promise.all([
          businessApi.list(accessToken, signal),
          financialApi.list(accessToken, undefined, signal),
          consentApi.list(accessToken, signal),
          consentApi.history(accessToken, signal),
          auditApi.list(accessToken, signal).catch(() => []),
        ]);

        const bizList = normalizeList(bizRes);
        setBusinesses(bizList);
        setActiveBusinessId((prev) => {
          if (prev && bizList.some((b) => b.id === prev)) return prev;
          return bizList[0]?.id ?? null;
        });

        setFinancialRecords(normalizeList(finRes));
        setConsents(normalizeList(consentRes));
        setConsentHistory(normalizeList(historyRes));
        setAuditLogs(normalizeList(auditRes));
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setError(err?.message || 'Failed to load workspace data.');
        }
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  // Clear cached assessments on sign-out or authenticated user switch.
  useEffect(() => {
    const userChanged = prevUserIdRef.current !== currentUserId;
    prevUserIdRef.current = currentUserId;

    if (!isAuthenticated || !accessToken || userChanged) {
      resetAllAssessments();
    }
  }, [isAuthenticated, accessToken, currentUserId, resetAllAssessments]);

  // Abort any in-flight assessment requests when provider unmounts.
  useEffect(() => () => abortAllAssessmentRequests(), [abortAllAssessmentRequests]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setBusinesses([]);
      setActiveBusinessId(null);
      setFinancialRecords([]);
      setConsents([]);
      setConsentHistory([]);
      setAuditLogs([]);
      return undefined;
    }

    const controller = new AbortController();
    refreshAll(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, accessToken, refreshAll]);

  const activeBusiness = useMemo(
    () => businesses.find((b) => b.id === activeBusinessId) || businesses[0] || null,
    [businesses, activeBusinessId]
  );

  const activeBusinessRecords = useMemo(
    () =>
      activeBusiness
        ? financialRecords.filter((rec) => rec.business_id === activeBusiness.id)
        : [],
    [financialRecords, activeBusiness]
  );

  const activeAssessmentState = useMemo(() => {
    if (!activeBusiness?.id) return EMPTY_ASSESSMENT_ENTRY;
    return assessmentsByBusiness[activeBusiness.id] || EMPTY_ASSESSMENT_ENTRY;
  }, [assessmentsByBusiness, activeBusiness]);

  const runFinancialAssessment = useCallback(
    async (input = {}, { force = false, signal: externalSignal } = {}) => {
      const targetBusinessId = input.business_id || activeBusiness?.id || null;
      if (!targetBusinessId) {
        return null;
      }

      const payload = buildAssessmentPayload(input, targetBusinessId);
      const requestKey = stableStringify(payload);
      const existing = assessmentsRef.current[targetBusinessId];

      // Reuse fresh in-memory cache when payload matches and business data is not stale.
      if (
        !force &&
        existing &&
        existing.status === 'ready' &&
        !existing.isStale &&
        existing.data &&
        existing.requestKey === requestKey
      ) {
        return existing.data;
      }

      // Abort any prior in-flight assessment request for this same business.
      const prevController = inFlightControllersRef.current[targetBusinessId];
      if (prevController) {
        try {
          prevController.abort();
        } catch {
          // Ignore abort errors
        }
      }

      const controller = new AbortController();
      inFlightControllersRef.current[targetBusinessId] = controller;

      const onExternalAbort = () => controller.abort();
      if (externalSignal) {
        if (externalSignal.aborted) {
          controller.abort();
        } else {
          externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }
      }

      const reqAuthGen = authGenerationRef.current;
      const reqSeq = (requestSeqByBusinessRef.current[targetBusinessId] || 0) + 1;
      requestSeqByBusinessRef.current[targetBusinessId] = reqSeq;
      const reqMutationVersion = mutationVersionByBusinessRef.current[targetBusinessId] || 0;

      updateAssessmentsMap((prev) => ({
        ...prev,
        [targetBusinessId]: {
          ...(prev[targetBusinessId] || EMPTY_ASSESSMENT_ENTRY),
          status: 'loading',
          error: null,
        },
      }));

      try {
        const result = await financialIntelligenceApi.runAssessment(
          payload,
          accessToken,
          controller.signal
        );

        const isOutdated =
          authGenerationRef.current !== reqAuthGen ||
          requestSeqByBusinessRef.current[targetBusinessId] !== reqSeq ||
          (mutationVersionByBusinessRef.current[targetBusinessId] || 0) !== reqMutationVersion;

        if (isOutdated) {
          return null;
        }

        updateAssessmentsMap((prev) => ({
          ...prev,
          [targetBusinessId]: {
            status: 'ready',
            data: result,
            error: null,
            isStale: false,
            requestKey,
            updatedAt: new Date().toISOString(),
          },
        }));

        return result;
      } catch (err) {
        if (err?.name === 'AbortError') {
          return null;
        }

        const isOutdated =
          authGenerationRef.current !== reqAuthGen ||
          requestSeqByBusinessRef.current[targetBusinessId] !== reqSeq ||
          (mutationVersionByBusinessRef.current[targetBusinessId] || 0) !== reqMutationVersion;

        if (isOutdated) {
          return null;
        }

        updateAssessmentsMap((prev) => ({
          ...prev,
          [targetBusinessId]: {
            ...(prev[targetBusinessId] || EMPTY_ASSESSMENT_ENTRY),
            status: 'error',
            error: err,
          },
        }));

        throw err;
      } finally {
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExternalAbort);
        }
        if (inFlightControllersRef.current[targetBusinessId] === controller) {
          delete inFlightControllersRef.current[targetBusinessId];
        }
      }
    },
    [accessToken, activeBusiness?.id, updateAssessmentsMap]
  );

  async function addBusinessProfile(payload) {
    const created = await businessApi.create(payload, accessToken);
    await refreshAll();
    if (created?.id) {
      setActiveBusinessId(created.id);
    }
    return created;
  }

  async function updateBusinessProfile(businessId, payload) {
    const updated = await businessApi.update(businessId, payload, accessToken);
    await refreshAll();
    return updated;
  }

  async function addFinancialRecord(payload) {
    const created = await financialApi.create(payload, accessToken);
    markAssessmentStale(created?.business_id || payload?.business_id || activeBusiness?.id);
    await refreshAll();
    return created;
  }

  async function updateFinancialRecord(recordId, payload) {
    const updated = await financialApi.update(recordId, payload, accessToken);
    const affectedBusinessId =
      updated?.business_id ||
      financialRecords.find((rec) => rec.id === recordId)?.business_id ||
      null;
    markAssessmentStale(affectedBusinessId);
    await refreshAll();
    return updated;
  }

  async function grantConsent(payload) {
    const created = await consentApi.create(payload, accessToken);
    await refreshAll();
    return created;
  }

  async function withdrawConsent(consentId, reason) {
    const result = await consentApi.withdraw(
      consentId,
      reason ? { reason } : {},
      accessToken
    );
    await refreshAll();
    return result;
  }

  const value = {
    businesses,
    activeBusiness,
    activeBusinessId,
    setActiveBusinessId,
    financialRecords,
    activeBusinessRecords,
    consents,
    consentHistory,
    auditLogs,
    loading,
    error,
    refreshAll,
    addBusinessProfile,
    updateBusinessProfile,
    addFinancialRecord,
    updateFinancialRecord,
    grantConsent,
    withdrawConsent,
    assessmentsByBusiness,
    activeAssessment: activeAssessmentState.data,
    activeAssessmentState,
    activeAssessmentStatus: activeAssessmentState.status,
    activeAssessmentError: activeAssessmentState.error,
    activeAssessmentIsStale: activeAssessmentState.isStale,
    activeAssessmentLoading: activeAssessmentState.status === 'loading',
    runFinancialAssessment,
    markAssessmentStale,
    clearAssessment,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return ctx;
}
