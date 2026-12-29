import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  auditApi,
  businessApi,
  consentApi,
  financialApi,
} from '../services/api.js';
import { useAuth } from './useAuth.jsx';

const AppStateContext = createContext(null);

function normalizeList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

export function AppStateProvider({ children }) {
  const { accessToken, isAuthenticated } = useAuth();

  const [businesses, setBusinesses] = useState([]);
  const [activeBusinessId, setActiveBusinessId] = useState(null);
  const [financialRecords, setFinancialRecords] = useState([]);
  const [consents, setConsents] = useState([]);
  const [consentHistory, setConsentHistory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    await refreshAll();
    return created;
  }

  async function updateFinancialRecord(recordId, payload) {
    const updated = await financialApi.update(recordId, payload, accessToken);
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
