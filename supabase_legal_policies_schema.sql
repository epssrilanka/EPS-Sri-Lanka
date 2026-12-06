-- ============================================================================
-- EPS Sri Lanka (EPSSL) - Live Legal Policies Table & Realtime Migration
-- Run this SQL inside your Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Create dedicated legal_policies table storing English & Sinhala documents
CREATE TABLE IF NOT EXISTS public.legal_policies (
  id TEXT PRIMARY KEY CHECK (id IN ('terms', 'privacy', 'refund', 'publisher_terms', 'publisher_privacy')),
  path TEXT NOT NULL,
  en_doc JSONB NOT NULL,
  si_doc JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.legal_policies'::regclass
      AND contype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE public.legal_policies DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
  ALTER TABLE public.legal_policies
    ADD CONSTRAINT legal_policies_id_check
    CHECK (id IN ('terms', 'privacy', 'refund', 'publisher_terms', 'publisher_privacy'));
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- 2. Auto-update updated_at timestamp trigger on every Admin save
CREATE OR REPLACE FUNCTION public.set_legal_policies_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_legal_policies_updated_at ON public.legal_policies;
CREATE TRIGGER trg_legal_policies_updated_at
  BEFORE UPDATE ON public.legal_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_legal_policies_updated_at();

-- 3. Enable Row Level Security & Access Policy (matching site Supabase setup)
ALTER TABLE public.legal_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on legal_policies" ON public.legal_policies;
CREATE POLICY "Allow public read on legal_policies"
  ON public.legal_policies
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow write on legal_policies" ON public.legal_policies;
CREATE POLICY "Allow write on legal_policies"
  ON public.legal_policies
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4. Enable Supabase Realtime live broadcast so Admin edits reflect instantly
ALTER TABLE public.legal_policies REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'legal_policies'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.legal_policies;
  END IF;
END $$;

-- 5. Copy any Legal Policy edits already saved in notification_ads fallback store
INSERT INTO public.legal_policies (id, path, en_doc, si_doc, updated_at)
SELECT
  k.policy_id,
  '/' || k.policy_id,
  (store.message::jsonb -> k.policy_id -> 'en'),
  (store.message::jsonb -> k.policy_id -> 'si'),
  NOW()
FROM public.notification_ads AS store
CROSS JOIN (VALUES ('terms'), ('privacy'), ('refund')) AS k(policy_id)
WHERE store.id = 'eps_legal_policies_store'
  AND (store.message::jsonb -> k.policy_id -> 'en') IS NOT NULL
  AND (store.message::jsonb -> k.policy_id -> 'si') IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  en_doc = EXCLUDED.en_doc,
  si_doc = EXCLUDED.si_doc,
  updated_at = NOW();
