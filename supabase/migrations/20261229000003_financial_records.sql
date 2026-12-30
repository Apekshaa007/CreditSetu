-- ============================================================================
-- CreditSetu — Phase 2 Migration: Financial Records Table & RLS Policies
-- Local migration file only. Do NOT apply to remote Supabase without review.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.financial_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    period_start date NOT NULL,
    period_end date NOT NULL,
    period_type text NOT NULL CHECK (period_type IN ('monthly', 'quarterly', 'annual', 'custom')),
    currency text NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
    revenue numeric(15, 2) NOT NULL CHECK (revenue >= 0),
    expenses numeric(15, 2) NOT NULL CHECK (expenses >= 0),
    net_profit numeric(15, 2),
    existing_monthly_debt numeric(15, 2) NOT NULL DEFAULT 0 CHECK (existing_monthly_debt >= 0),
    source_type text NOT NULL DEFAULT 'self_declared' CHECK (
        source_type IN (
            'self_declared',
            'bank_statement',
            'gst_return',
            'upi_ledger',
            'bhashini_voice'
        )
    ),
    verification_status text NOT NULL DEFAULT 'unverified' CHECK (
        verification_status IN ('unverified', 'pending_review', 'verified', 'rejected')
    ),
    notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
    updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT chk_financial_records_period_order CHECK (period_end >= period_start),
    CONSTRAINT uq_financial_records_business_period UNIQUE (
        business_id,
        period_start,
        period_end,
        period_type
    )
);

CREATE INDEX IF NOT EXISTS idx_financial_records_business_id
    ON public.financial_records (business_id);

CREATE INDEX IF NOT EXISTS idx_financial_records_user_id
    ON public.financial_records (user_id);

DROP TRIGGER IF EXISTS trg_financial_records_updated_at ON public.financial_records;
CREATE TRIGGER trg_financial_records_updated_at
    BEFORE UPDATE ON public.financial_records
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS financial_records_select_own ON public.financial_records;
CREATE POLICY financial_records_select_own
    ON public.financial_records
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS financial_records_insert_own ON public.financial_records;
CREATE POLICY financial_records_insert_own
    ON public.financial_records
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1
            FROM public.businesses b
            WHERE b.id = business_id
              AND b.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS financial_records_update_own ON public.financial_records;
CREATE POLICY financial_records_update_own
    ON public.financial_records
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1
            FROM public.businesses b
            WHERE b.id = business_id
              AND b.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS financial_records_delete_own ON public.financial_records;
CREATE POLICY financial_records_delete_own
    ON public.financial_records
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
