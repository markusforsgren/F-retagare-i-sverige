// Startar en ny build (via Netlify build hook) så att godkända/ändrade profiler blir publika.
// Får anropas av admin, eller av en medlem vars företag är publicerat (efter att hen sparat ändringar).
import { krav } from '../lib/auth.mjs';

let senast = 0; // enkel spärr per funktionsinstans

export default async (req) => {
  const a = await krav(req);
  if (a instanceof Response) return a;
  const { sb, user, roll } = a;

  if (roll !== 'admin') {
    const { data } = await sb.from('companies').select('status').eq('owner', user.id).maybeSingle();
    if (data?.status !== 'approved') return new Response('Forbidden', { status: 403 });
    if (Date.now() - senast < 60_000) return Response.json({ ok: true, koad: true });
  }

  const hook = process.env.NETLIFY_BUILD_HOOK;
  if (!hook) return new Response('NETLIFY_BUILD_HOOK saknas', { status: 500 });
  const r = await fetch(hook, { method: 'POST' });
  senast = Date.now();
  return r.ok ? Response.json({ ok: true }) : new Response('Build hook misslyckades', { status: 502 });
};
