// Bildad · Mail an das Team, sobald ein Betrieb Feedback schickt (Trigger auf app_feedback)
// Keine Anmeldung nötig: Die Function bekommt nur die ID, liest die Zeile selbst und mailt höchstens einmal je Zeile
// (mail_gesendet_at). Wer sie von außen aufruft, kann also keinen eigenen Text verschicken.
// Secrets: SMTP_USER + SMTP_APP_PASSWORD (Google-App-Passwort), optional FEEDBACK_MAIL_TO und FEEDBACK_MAIL_FROM.
// Port 465: Supabase sperrt ausgehend 25 und 587.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const ART: Record<string, string> = { wunsch: 'Funktionswunsch', fehler: 'Fehler gemeldet', sonstiges: 'Sonstiges', '7-tage': 'Feedback nach 7 Tagen', allgemein: 'Feedback' };

Deno.serve(async (req) => {
  try {
    const { id } = await req.json().catch(() => ({}));
    if (!Number.isInteger(id)) return json({ error: 'id fehlt' }, 400);
    const user = Deno.env.get('SMTP_USER'), pass = Deno.env.get('SMTP_APP_PASSWORD');
    if (!user || !pass) return json({ error: 'SMTP nicht eingerichtet' }, 503);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // Zeile beanspruchen: nur der erste Aufruf bekommt sie
    const { data: f } = await admin.from('app_feedback').update({ mail_gesendet_at: new Date().toISOString() })
      .eq('id', id).is('mail_gesendet_at', null).select('id, betrieb_id, user_id, art, bewertung, text, created_at').maybeSingle();
    if (!f) return json({ ok: true, hinweis: 'schon verschickt oder unbekannt' });

    const [{ data: b }, { data: m }] = await Promise.all([
      admin.from('betrieb').select('name').eq('id', f.betrieb_id).maybeSingle(),
      admin.from('mitglied').select('email').eq('user_id', f.user_id).eq('betrieb_id', f.betrieb_id).maybeSingle(),
    ]);
    const art = ART[f.art] || ART.allgemein;
    const body = [
      `Betrieb: ${b?.name || f.betrieb_id}`,
      `Von: ${m?.email || '—'}`,
      `Art: ${art}`,
      ...(f.bewertung ? [`Gesamteindruck: ${f.bewertung} von 5`] : []),
      `Zeit: ${new Date(f.created_at).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
      '', f.text || '(kein Text)',
    ].join('\n');

    const client = new SMTPClient({ connection: { hostname: 'smtp.gmail.com', port: 465, tls: true, auth: { username: user, password: pass } } });
    try {
      await client.send({
        from: `Bildad <${Deno.env.get('FEEDBACK_MAIL_FROM') || user}>`,
        to: Deno.env.get('FEEDBACK_MAIL_TO') || user,
        ...(m?.email && !/@getbildad\.com$/i.test(m.email) ? { replyTo: m.email } : {}),
        subject: `Bildad-Feedback: ${b?.name || 'Betrieb'} · ${art}`,
        content: body,
      });
    } catch (e) {
      await admin.from('app_feedback').update({ mail_gesendet_at: null }).eq('id', id);   // beim nächsten Aufruf erneut versuchen
      return json({ error: `Mail nicht gesendet: ${(e as Error).message}` }, 502);
    } finally { await client.close().catch(() => {}); }
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
