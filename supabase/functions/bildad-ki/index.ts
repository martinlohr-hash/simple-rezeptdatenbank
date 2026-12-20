// Bildad · KI-Auslesen von Rechnungen und Rezepten
// Standard: läuft über den Bildad-Schlüssel (Secret ANTHROPIC_API_KEY) mit Kontingent je Betrieb (Tarif, siehe _shared/ki.ts).
// Wer einen eigenen Anthropic-Schlüssel mitschickt (eigenerKey), nutzt den, ohne Kontingent; er wird nicht gespeichert.
// Modell: Secret KI_MODEL, sonst Haiku 4.5. Rechnungen per Mail zählen über bildad-rechnung-mail in dasselbe Kontingent.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { artikelListe, kiAuslesen, KiFehler, LIMIT_DEMO, monatsBeginn, monatsLimit, PROMPTS } from '../_shared/ki.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const MAX_BASE64 = 7_000_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const task = String(body.task || '');
    const mediaType = String(body.mediaType || '');
    const data = String(body.data || '');
    const liste = task === 'rechnung' ? artikelListe(body.artikel) : [];
    if (!PROMPTS[task]) return json({ error: 'Unbekannte Aufgabe.' }, 400);
    if (!/^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(mediaType)) return json({ error: 'Bitte ein PDF oder Foto (JPG, PNG) hochladen.' }, 400);
    if (!data || data.length > MAX_BASE64) return json({ error: 'Die Datei ist zu groß (höchstens etwa 5 MB).' }, 413);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'Bitte melde dich erneut an.' }, 401);
    const { data: m } = await admin.from('mitglied').select('betrieb_id, betrieb(demo_slug, plan, standorte)').eq('user_id', user.id)
      .order('aktiv', { ascending: false }).order('created_at').limit(1).maybeSingle();
    if (!m) return json({ error: 'Kein Betrieb zugeordnet.' }, 403);
    const betrieb = (m.betrieb as any) || {};

    const eigener = typeof body.eigenerKey === 'string' && body.eigenerKey.startsWith('sk-') ? body.eigenerKey : null;
    const demo = !!betrieb.demo_slug;
    // öffentliche Probe-Demo (Slug probe-…): KI gesperrt, auch mit eigenem Schlüssel
    if (/^probe-/.test(betrieb.demo_slug || '')) return json({ error: 'Das Einlesen mit KI gibt es in der Demo nicht. Mit eigenem Konto geht es.' }, 403);
    let rest: number | null = null;
    if (!eigener) {
      if (!Deno.env.get('ANTHROPIC_API_KEY')) return json({ error: 'Die KI ist noch nicht eingerichtet.' }, 503);
      const seit = demo ? '1970-01-01' : monatsBeginn();
      const { count } = await admin.from('ki_nutzung').select('id', { count: 'exact', head: true }).eq('betrieb_id', m.betrieb_id).gte('created_at', seit);
      const limit = demo ? LIMIT_DEMO : monatsLimit(betrieb.plan, betrieb.standorte);
      if ((count ?? 0) >= limit) {
        return json({ error: demo ? `Das Kontingent der Demo (${limit} Dokumente) ist aufgebraucht. Mit eigenem Konto geht es weiter.` : `Das Monatskontingent (${limit} Dokumente) ist aufgebraucht. In den Einstellungen kannst du einen eigenen Anthropic-Schlüssel eintragen.`, kontingent: true }, 429);
      }
      rest = limit - (count ?? 0) - 1;
    }

    const ergebnis = await kiAuslesen({ task, mediaType, data, liste, key: eigener || Deno.env.get('ANTHROPIC_API_KEY')!, eigener: !!eigener });
    if (!eigener) await admin.from('ki_nutzung').insert({ betrieb_id: m.betrieb_id, task });
    return json({ ok: true, ergebnis, rest });
  } catch (e) {
    if (e instanceof KiFehler) return json({ error: e.message }, e.status);
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
