// Medlemmen raderar sitt eget konto. Företag och profil försvinner via ON DELETE CASCADE.
import { krav } from '../lib/auth.mjs';

export default async (req) => {
  const a = await krav(req);
  if (a instanceof Response) return a;
  const { sb, user, roll } = a;
  if (roll === 'admin') return new Response('Admin-konton raderas manuellt i Supabase.', { status: 400 });

  const { data: c } = await sb.from('companies').select('status').eq('owner', user.id).maybeSingle();
  const { error } = await sb.auth.admin.deleteUser(user.id);
  if (error) return new Response(error.message, { status: 500 });

  // Var profilen publik måste sajten byggas om så att sidan försvinner
  if (c?.status === 'approved' && process.env.NETLIFY_BUILD_HOOK) {
    await fetch(process.env.NETLIFY_BUILD_HOOK, { method: 'POST' }).catch(() => {});
  }
  return Response.json({ ok: true });
};
