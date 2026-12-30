-- ============================================================================
-- CreditSetu — Phase 2 Migration: Immutable Consent Ledger & RLS Policies
-- Local migration file only. Do NOT apply to remote Supabase without review.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.consents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
    consent_type text NOT NULL CHECK (
        consent_type IN (
            'data_processing',
            'credit_dossier_sharing',
            'voice_transcription',
            'bank_appraisal_sharing'
        )
    ),
    purpose text NOT NULL CHECK (char_length(btrim(purpose)) BETWEEN 5 AND 500),
    policy_version text NOT NULL CHECK (char_length(btrim(policy_version)) BETWEEN 1 AND 50),
    status text NOT NULL CHECK (status IN ('granted', 'withdrawn')),
    parent_consent_id uuid REFERENCES public.consents(id) ON DELETE RESTRICT,
    recorded_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
    created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_consents_user_id_recorded_at
    ON public.consents (user_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_consents_parent_consent_id
    ON public.consents (parent_consent_id)
    WHERE parent_consent_id IS NOT NULL;

ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents FORCE ROW LEVEL SECURITY;

-- Append-only consent ledger: SELECT and INSERT only; no UPDATE or DELETE policies.
DROP POLICY IF EXISTS consents_select_own ON public.consents;
CREATE POLICY consents_select_own
    ON public.consents
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS consents_insert_own ON public.consents;
CREATE POLICY consents_insert_own
    ON public.consents
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id
        AND (
            business_id IS NULL
            OR EXISTS (
                SELECT 1
                FROM public.businesses b
                WHERE b.id = business_id
                  AND b.user_id = auth.uid()
            )
        )
    );
