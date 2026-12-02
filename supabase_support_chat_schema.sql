-- ============================================================================
-- EPS Sri Lanka - Live Student Support Chat, Presence, Auto-Delete & Feedback SQL
-- Run this SQL script in your Supabase SQL Editor
-- ============================================================================

-- 1. Live Support Chat Sessions Table
CREATE TABLE IF NOT EXISTS public.support_chat_sessions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_username TEXT,
  student_email TEXT,
  student_whatsapp TEXT,
  student_package_tier TEXT NOT NULL DEFAULT 'silver',
  has_video_package BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by TEXT,
  student_is_online BOOLEAN NOT NULL DEFAULT false,
  student_last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  admin_is_online BOOLEAN NOT NULL DEFAULT false,
  admin_last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unread_for_admin INTEGER NOT NULL DEFAULT 0,
  unread_for_student INTEGER NOT NULL DEFAULT 0,
  last_message_text TEXT,
  last_message_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_support_chat_sessions_student_status
  ON public.support_chat_sessions (student_id, status);

CREATE INDEX IF NOT EXISTS idx_support_chat_sessions_started_at
  ON public.support_chat_sessions (started_at DESC);

-- 2. Live Support Chat Messages Table (Cascade + Auto-Deleted on Session End)
CREATE TABLE IF NOT EXISTS public.support_chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.support_chat_sessions(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'admin')),
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  attachment_name TEXT,
  attachment_type TEXT,
  attachment_data TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'delivered', 'read')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ
);

ALTER TABLE public.support_chat_messages
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS attachment_type TEXT,
  ADD COLUMN IF NOT EXISTS attachment_data TEXT;

CREATE INDEX IF NOT EXISTS idx_support_chat_messages_session_created
  ON public.support_chat_messages (session_id, created_at ASC);

-- 3. Post-Session Student Ratings & Feedback Table (Preserved for Admin after chat deletion)
CREATE TABLE IF NOT EXISTS public.support_chat_feedback (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_username TEXT,
  student_package_tier TEXT NOT NULL DEFAULT 'silver',
  rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  feedback_text TEXT,
  skipped BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_chat_feedback_created_at
  ON public.support_chat_feedback (created_at DESC);

-- 4. Track Student Online & Last-Seen Timestamp directly on public.students
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS is_online BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT NOW();

-- 5. Automatic Chat History Deletion Trigger When Admin Ends a Session
CREATE OR REPLACE FUNCTION public.auto_delete_chat_history_on_end()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.status = 'ended' AND (OLD.status IS DISTINCT FROM 'ended') THEN
    DELETE FROM public.support_chat_messages WHERE session_id = NEW.id;
    NEW.ended_at := COALESCE(NEW.ended_at, NOW());
    NEW.last_message_text := NULL;
    NEW.unread_for_admin := 0;
    NEW.unread_for_student := 0;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_delete_chat_history_on_session_end ON public.support_chat_sessions;
CREATE TRIGGER trg_delete_chat_history_on_session_end
  BEFORE UPDATE OF status ON public.support_chat_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_delete_chat_history_on_end();

-- 6. Row Level Security & Policies (Matches existing app table access pattern)
ALTER TABLE public.support_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_chat_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on support_chat_sessions" ON public.support_chat_sessions;
CREATE POLICY "Allow all on support_chat_sessions"
  ON public.support_chat_sessions
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on support_chat_messages" ON public.support_chat_messages;
CREATE POLICY "Allow all on support_chat_messages"
  ON public.support_chat_messages
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on support_chat_feedback" ON public.support_chat_feedback;
CREATE POLICY "Allow all on support_chat_feedback"
  ON public.support_chat_feedback
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- 7. Enable Realtime Replication for Live Updates
ALTER TABLE public.support_chat_sessions REPLICA IDENTITY FULL;
ALTER TABLE public.support_chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.support_chat_feedback REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.support_chat_sessions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.support_chat_messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.support_chat_feedback;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
