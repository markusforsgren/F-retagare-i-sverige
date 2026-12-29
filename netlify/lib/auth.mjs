import { createClient } from '@supabase/supabase-js';

export function adminClient() {
  const url = process.env.PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Saknar PUBLIC_SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Verifierar Bearer-token och returnerar { sb, user, roll } eller en Response vid fel. */
export async function krav(req) {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return new Response('Unauthorized', { status: 401 });
  const sb = adminClient();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return new Response('Unauthorized', { status: 401 });
  const { data: p } = await sb.from('profiles').select('roll').eq('id', data.user.id).maybeSingle();
  return { sb, user: data.user, roll: p?.roll ?? 'medlem' };
}
