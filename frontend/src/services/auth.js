import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

export { isSupabaseConfigured };

function ensureSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your frontend environment.'
    );
  }
  return client;
}

export async function signInWithEmail({ email, password }) {
  const supabase = ensureSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(error.message || 'Sign-in failed.');
  }
  return data.session;
}

export async function signUpWithEmail({ email, password, fullName }) {
  const supabase = ensureSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: fullName ? { data: { full_name: fullName } } : undefined,
  });
  if (error) {
    throw new Error(error.message || 'Account creation failed.');
  }
  return data;
}

export async function signOut() {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Sign-out failed.');
  }
}

export async function getCurrentSession() {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) {
    throw new Error(error.message || 'Unable to retrieve session.');
  }
  return data.session;
}

export async function refreshCurrentSession() {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.refreshSession();
  if (error) {
    throw new Error(error.message || 'Session refresh failed.');
  }
  return data.session;
}
