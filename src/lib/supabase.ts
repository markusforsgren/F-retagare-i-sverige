import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const harSupabase = Boolean(url && key);

export const supabase: SupabaseClient | null = harSupabase
  ? createClient(url!, key!, { auth: { persistSession: typeof window !== 'undefined' } })
  : null;
