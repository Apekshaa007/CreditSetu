-- ============================================================================
-- CreditSetu — Phase 1 Row Level Security (RLS) & Database Foundation
-- ============================================================================
-- NOTE: Local migration file only. Do NOT apply to remote Supabase without review.
--
-- 1. Identity Mapping (Supabase Auth -> PostgreSQL)
--    - Supabase Auth issues a signed JWT whose `sub` claim is the user's UUID
--      in `auth.users(id)` and whose `role` claim is `'authenticated'` (or `'anon'`).
--    - When FastAPI forwards the caller's verified JWT to Supabase PostgREST
--      using the anon key + `Authorization: Bearer <jwt>`, PostgreSQL sets
--      `request.jwt.claims`, making `auth.uid()` return the caller's UUID and
--      `auth.role()` return `'authenticated'`.
--
-- 2. Ownership-Based Access Model (Planned for Phase 2 Tables)
--    - Phase 2 tables (`business_profiles`, `financial_records`,
--      `consent_records`, `audit_logs`) will reference `auth.users(id)` via
--      a `user_id uuid NOT NULL DEFAULT auth.uid()` column.
--    - Every Phase 2 table will execute:
--        ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
--        ALTER TABLE public.<table_name> FORCE ROW LEVEL SECURITY;
--    - Policies will enforce strict ownership:
--        * SELECT: USING (auth.uid() = user_id)
--        * INSERT: WITH CHECK (auth.uid() = user_id)
--        * UPDATE: USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)
--        * DELETE: USING (auth.uid() = user_id)
--    - Audit logs (`audit_logs`) will be append-only for authenticated owners
--      (INSERT + SELECT only; no UPDATE/DELETE policies).
--    - Request bodies must NEVER be trusted for `user_id`; FastAPI will derive
--      `user_id` exclusively from the verified JWT (`AuthenticatedUser.user_id`)
--      and database defaults/policies will enforce `auth.uid() = user_id`.
--    - The `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS and is reserved strictly
--      for server-side administrative operations, never for user-scoped queries.
-- ============================================================================

-- Shared trigger function for Phase 2 tables to maintain `updated_at` timestamps.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$;
