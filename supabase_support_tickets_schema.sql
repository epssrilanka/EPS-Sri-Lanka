-- ============================================================================
-- EPS Sri Lanka (EPSSL) - Free Plan Support / Complaints Table & Realtime SQL
-- Run this SQL script inside Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  full_name TEXT NOT NULL,
  nic TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  attachment_name TEXT,
  attachment_type TEXT,
  attachment_data TEXT,
  package_tier TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'ended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at
  ON public.support_tickets (created_at DESC);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on support_tickets" ON public.support_tickets;
CREATE POLICY "Allow all on support_tickets"
  ON public.support_tickets
  FOR ALL
  USING (true)
  WITH CHECK (true);

ALTER TABLE public.support_tickets REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.support_tickets;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
