import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setUnauthorizedHandler } from '../services/api.js';
import {
  getCurrentSession,
  isSupabaseConfigured,
  refreshCurrentSession,
  signInWithEmail,
  signOut as supabaseSignOut,
  signUpWithEmail,
} from '../services/auth.js';
import { getSupabaseClient } from '../services/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children, initialAuth = null }) {
  const [session, setSession] = useState(initialAuth?.session ?? null);
  const [backendUser, setBackendUser] = useState(initialAuth?.backendUser ?? null);
  const [loading, setLoading] = useState(initialAuth ? false : isSupabaseConfigured());
  const [authError, setAuthError] = useState(initialAuth?.authError ?? '');

  const configured = initialAuth?.isConfigured ?? isSupabaseConfigured();

  const verifyBackendSession = useCallback(async (activeSession) => {
    if (!activeSession?.access_token) {
      setBackendUser(null);
      return null;
    }
    try {
      const me = await authApi.me(activeSession.access_token);
      setBackendUser(me);
      setAuthError('');
      return me;
    } catch (error) {
      if (error?.statusCode === 401) {
        setSession(null);
        setBackendUser(null);
        setAuthError('Your session has expired. Please sign in again.');
      } else {
        setAuthError(error?.message || 'Unable to verify session with backend.');
      }
      return null;
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setSession(null);
      setBackendUser(null);
      setAuthError('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (initialAuth || !configured) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    async function init() {
      try {
        const current = await getCurrentSession();
        if (!mounted) return;
        setSession(current);
        if (current?.access_token) {
          await verifyBackendSession(current);
        }
      } catch (error) {
        if (mounted) {
          setAuthError(error?.message || 'Failed to restore authentication session.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    init();

    const supabase = getSupabaseClient();
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.access_token) {
        verifyBackendSession(nextSession);
      } else {
        setBackendUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, [configured, initialAuth, verifyBackendSession]);

  async function signIn({ email, password }) {
    setAuthError('');
    const nextSession = await signInWithEmail({ email, password });
    setSession(nextSession);
    if (nextSession?.access_token) {
      await verifyBackendSession(nextSession);
    }
    return nextSession;
  }

  async function signUp({ email, password, fullName }) {
    setAuthError('');
    const result = await signUpWithEmail({ email, password, fullName });
    if (result?.session) {
      setSession(result.session);
      await verifyBackendSession(result.session);
    }
    return result;
  }

  async function signOut() {
    await supabaseSignOut();
    setSession(null);
    setBackendUser(null);
    setAuthError('');
  }

  async function refreshSession() {
    const nextSession = await refreshCurrentSession();
    setSession(nextSession);
    if (nextSession?.access_token) {
      await verifyBackendSession(nextSession);
    }
    return nextSession;
  }

  const value = {
    session,
    user: session?.user ?? null,
    backendUser,
    accessToken: session?.access_token ?? null,
    isAuthenticated: Boolean(session?.access_token),
    isConfigured: configured,
    loading,
    authError,
    clearAuthError: () => setAuthError(''),
    signIn,
    signUp,
    signOut,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
