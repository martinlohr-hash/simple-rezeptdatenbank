// Bildad · Demo-Zugang in ein eigenes Konto verwandeln
// Eingeloggter Demo-Nutzer (demo-…@getbildad.com) setzt eigene E-Mail + Passwort; Betrieb und Daten bleiben.
// shortcut: die neue Adresse gilt ohne Bestätigungsmail (Supabase-Mail läuft noch nicht über eigenes SMTP), mit SMTP nachrüsten.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import postgres from 'npm:postgres@3.4.5';
import nodemailer from 'npm:nodemailer@6.9.16';

// Optionale Einwilligung für Nachfass-Mails (kein Newsletter) (Haken in der App, nicht vorausgewählt): Eintrag in die Warteliste mit Double-Opt-in.
// Die Bestätigung läuft über bildad-waitlist (?confirm=…); utm_source 'demo' leitet dort auf die passende Dankesseite.
const CONSENT_VERSION = 'demo-2026-12-19-v2';
const CONSENT_TEXT = 'Ich bin damit einverstanden, dass Bildad mich per E-Mail zu meiner Demo und zum weiteren Vorgehen kontaktiert. Ich kann meine Einwilligung jederzeit widerrufen.';
async function werbungEintragen(email: string, betriebId: string, userId: string): Promise<boolean> {
  const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });
  try {
    const [row] = await sql`
      insert into bildad.waitlist (email, consent_version, consent_text, utm_source, utm_medium, invited_at, invited_betrieb_id, invited_user_id)
      values (${email}, ${CONSENT_VERSION}, ${CONSENT_TEXT}, 'demo', 'app', now(), ${betriebId}, ${userId})
      on conflict (email) do update set invited_at = coalesce(bildad.waitlist.invited_at, now()),
        invited_betrieb_id = coalesce(bildad.waitlist.invited_betrieb_id, excluded.invited_betrieb_id),
        invited_user_id = coalesce(bildad.waitlist.invited_user_id, excluded.invited_user_id)
      returning confirm_token, confirmed_at, unsubscribed_at`;
    if (row.confirmed_at || row.unsubscribed_at) return true;
    const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: Deno.env.get('GMAIL_USER') ?? 'martin@asimple.world', pass: Deno.env.get('GMAIL_APP_PASSWORD')! } });
    const link = Deno.env.get('SUPABASE_URL') + '/functions/v1/bildad-waitlist?confirm=' + row.confirm_token;
    await t.sendMail({
      from: '"Bildad" <hello@getbildad.com>', to: email,
      subject: 'Bitte bestätige deine E-Mail-Adresse bei Bildad',
      text: `Hallo,\n\ndu hast beim Anlegen deines Bildad-Kontos angegeben, dass wir dich per E-Mail zu deiner Demo und zum weiteren Vorgehen kontaktieren dürfen.\n` +
        `Bitte bestätige deine E-Mail-Adresse mit diesem Link:\n\n${link}\n\n` +
        `Wenn du das nicht warst, ignoriere diese Mail einfach. Du kannst deine Einwilligung jederzeit widerrufen: Antworte auf eine unserer Mails oder schreib an hello@getbildad.com.\n\n` +
        `Viele Grüße\nBildad\n\nBildad ist eine Marke der Simple Sandwich Hamburg GmbH · Weidenallee 24a · 20357 Hamburg\nhttps://getbildad.com/impressum · https://getbildad.com/datenschutz`,
    });
    return true;
  } catch (e) { console.error('werbung', e); return false; }
  finally { await sql.end({ timeout: 2 }); }
}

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
    // Konto ist angelegt; ein Fehler bei der Werbe-Einwilligung darf das nie rückgängig machen
    const werbung = body.werbung === true ? await werbungEintragen(email, m.betrieb_id, user.id) : null;
    return json({ ok: true, werbung });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
