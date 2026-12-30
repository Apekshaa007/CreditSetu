-- ============================================================================
-- CreditSetu — Phase 2 Migration: Audit Logs Table & RLS Policies
-- Local migration file only. Do NOT apply to remote Supabase without review.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    action text NOT NULL CHECK (char_length(btrim(action)) BETWEEN 2 AND 100),
    entity_type text NOT NULL CHECK (char_length(btrim(entity_type)) BETWEEN 2 AND 80),
    entity_id uuid,
    outcome text NOT NULL DEFAULT 'success' CHECK (outcome IN ('success', 'denied', 'failure')),
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created_at
    ON public.audit_logs (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON public.audit_logs (entity_type, entity_id);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- Ordinary users may only read their own audit records.
-- No INSERT, UPDATE, or DELETE policies exist for authenticated/anon roles;
-- audit records are written strictly via controlled server-side logic.
DROP POLICY IF EXISTS audit_logs_select_own ON public.audit_logs;
CREATE POLICY audit_logs_select_own
    ON public.audit_logs
    FOR SELECT
    TO authenticated
    USING (auth.uid() = actor_id);
