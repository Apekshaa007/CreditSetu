-- ============================================================================
-- CreditSetu — Phase 2 Migration: Businesses Table & RLS Policies
-- Local migration file only. Do NOT apply to remote Supabase without review.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.businesses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    business_name text NOT NULL CHECK (char_length(btrim(business_name)) BETWEEN 2 AND 150),
    business_type text NOT NULL CHECK (char_length(btrim(business_type)) BETWEEN 2 AND 80),
    industry_sector text CHECK (industry_sector IS NULL OR char_length(btrim(industry_sector)) BETWEEN 2 AND 100),
    udyam_registration_number text CHECK (
        udyam_registration_number IS NULL
        OR udyam_registration_number ~ '^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$'
    ),
    gstin text CHECK (
        gstin IS NULL
        OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'
    ),
    state text NOT NULL CHECK (char_length(btrim(state)) BETWEEN 2 AND 80),
    district text NOT NULL CHECK (char_length(btrim(district)) BETWEEN 2 AND 80),
    pincode text CHECK (pincode IS NULL OR pincode ~ '^[1-9][0-9]{5}$'),
    contact_phone text CHECK (
        contact_phone IS NULL
        OR char_length(btrim(contact_phone)) BETWEEN 7 AND 20
    ),
    contact_email text CHECK (
        contact_email IS NULL
        OR char_length(btrim(contact_email)) <= 254
    ),
    description text CHECK (description IS NULL OR char_length(description) <= 1000),
    years_in_operation numeric(4, 1) CHECK (
        years_in_operation IS NULL
        OR (years_in_operation >= 0 AND years_in_operation <= 200)
    ),
    created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
    updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_businesses_user_id
    ON public.businesses (user_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_businesses_user_name
    ON public.businesses (user_id, lower(btrim(business_name)));

CREATE UNIQUE INDEX IF NOT EXISTS uq_businesses_udyam_number
    ON public.businesses (udyam_registration_number)
    WHERE udyam_registration_number IS NOT NULL;

DROP TRIGGER IF EXISTS trg_businesses_updated_at ON public.businesses;
CREATE TRIGGER trg_businesses_updated_at
    BEFORE UPDATE ON public.businesses
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS businesses_select_own ON public.businesses;
CREATE POLICY businesses_select_own
    ON public.businesses
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS businesses_insert_own ON public.businesses;
CREATE POLICY businesses_insert_own
    ON public.businesses
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS businesses_update_own ON public.businesses;
CREATE POLICY businesses_update_own
    ON public.businesses
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS businesses_delete_own ON public.businesses;
CREATE POLICY businesses_delete_own
    ON public.businesses
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
