import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://nouuxmyguxacbovetdwf.supabase.co';

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vdXV4bXlndXhhY2JvdmV0ZHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0ODQ2NjAsImV4cCI6MjExMDA2MDY2MH0.XF-qUNf8OUcz5IzK5YR_P80Y89JD_mU4xEaQdSHhYGs';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
