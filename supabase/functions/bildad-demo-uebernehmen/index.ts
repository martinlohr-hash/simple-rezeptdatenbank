// Bildad · Demo-Zugang in ein eigenes Konto verwandeln
// Eingeloggter Demo-Nutzer (demo-…@getbildad.com) setzt eigene E-Mail + Passwort; Betrieb und Daten bleiben.
// shortcut: die neue Adresse gilt ohne Bestätigungsmail (Supabase-Mail läuft noch nicht über eigenes SMTP), mit SMTP nachrüsten.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Bitte eine gültige E-Mail-Adresse eingeben.' }, 400);
    if (/@getbildad\.com$/.test(email)) return json({ error: 'Bitte deine eigene E-Mail-Adresse eingeben.' }, 400);
    if (password.length < 8) return json({ error: 'Das Passwort braucht mindestens 8 Zeichen.' }, 400);

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'Bitte melde dich erneut an.' }, 401);
    // nur Demo-Zugänge: Betrieb mit demo_slug und die generierte Demo-Adresse
    const { data: m } = await admin.from('mitglied').select('betrieb_id, rolle, betrieb(demo_slug)').eq('user_id', user.id).limit(1).maybeSingle();
    const demo = (m?.betrieb as any)?.demo_slug;
    if (!m || m.rolle !== 'inhaber' || !demo || !/^demo-.+@getbildad\.com$/i.test(user.email || '')) return json({ error: 'Dieser Zugang ist keine Demo.' }, 403);

    const u = await admin.auth.admin.updateUserById(user.id, { email, password, email_confirm: true });
    if (u.error) return json({ error: /already|registered|exists/i.test(u.error.message) ? 'Zu dieser Adresse gibt es schon ein Konto. Bitte melde dich dort an.' : u.error.message }, 400);
    const r = await admin.from('mitglied').update({ email }).eq('betrieb_id', m.betrieb_id).eq('user_id', user.id);
    if (r.error) return json({ error: r.error.message }, 500);
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
