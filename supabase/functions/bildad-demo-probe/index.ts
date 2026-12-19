// Bildad · Probe-Demo für Besucher von getbildad.com
// Knopf „Jetzt ausprobieren“ → eigene Demo (3 Tage, ohne E-Mail) über bildad-demo-seed, Antwort = Anmelde-Link in die App.
// KI und Rechnungen sind für Slugs „probe-…“ gesperrt (App + bildad-ki). Aufräumen: Cron demo-probe-aufraeumen.
// Schutz: Honeypot, höchstens 3 Starts je IP und Stunde, 300 pro Tag. shortcut: kein Captcha, bei Missbrauch Turnstile ergänzen.
import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const ALLOWED = new Set(['https://getbildad.com', 'https://www.getbildad.com', 'http://localhost:8765']);
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });
const DATEN = {"name":"Beispielbetrieb","tage":3,"lieferanten":["Hafenfrisch Fisch GmbH","Grünhof Gemüse","Elbbäcker","Olivenkontor Nord"],"artikel":[{"id":"D01","name":"Aubergine","e":"KG","ek":3.2,"lief":"Grünhof Gemüse","kat":"Food"},{"id":"D02","name":"Rote Trauben","e":"KG","ek":5.5,"lief":"Grünhof Gemüse"},{"id":"D03","name":"Ziegenfrischkäse","e":"KG","ek":16,"lief":"Olivenkontor Nord","allergene":["G"]},{"id":"D04","name":"Walnüsse","e":"KG","ek":17,"lief":"Olivenkontor Nord","allergene":["H"]},{"id":"D05","name":"Olivenöl nativ extra","e":"L","ek":12,"lief":"Olivenkontor Nord"},{"id":"D06","name":"Tomaten","e":"KG","ek":3.6,"lief":"Grünhof Gemüse"},{"id":"D07","name":"Thunfisch in Öl","e":"KG","ek":28,"lief":"Hafenfrisch Fisch GmbH","allergene":["D"]},{"id":"D08","name":"Kapern","e":"KG","ek":12.0,"lief":"Olivenkontor Nord"},{"id":"D09","name":"Sauerteigbrot","e":"KG","ek":5.2,"lief":"Elbbäcker","allergene":["A"]},{"id":"D10","name":"Sardinen in Olivenöl","e":"KG","ek":24,"lief":"Hafenfrisch Fisch GmbH","allergene":["D"]},{"id":"D11","name":"Brioche-Bun","e":"KG","ek":8.5,"lief":"Elbbäcker","allergene":["A","C","G"]},{"id":"D12","name":"Butter","e":"KG","ek":8.9,"lief":"Elbbäcker","allergene":["G"]},{"id":"D13","name":"Zitrone","e":"KG","ek":3.1,"lief":"Grünhof Gemüse"},{"id":"D14","name":"Petersilie","e":"KG","ek":14.0,"lief":"Grünhof Gemüse"}],"gerichte":[{"id":"R001","name":"Aubergine & Grapes","kategorie":"Hauptspeisen","vkBrutto":13.5,"mwst":7,"anzahl":20,"zutaten":[["D01",200],["D02",80],["D03",70],["D04",25],["D05",25],["D09",100]]},{"id":"R002","name":"Tomato Tonnato","kategorie":"Hauptspeisen","vkBrutto":14.5,"mwst":7,"anzahl":20,"zutaten":[["D06",200],["D07",90],["D08",12],["D05",20],["D09",100],["D14",5]]},{"id":"R003","name":"Sardinen Brioche","kategorie":"Hauptspeisen","vkBrutto":12.5,"mwst":7,"anzahl":20,"zutaten":[["D10",110],["D11",100],["D12",15],["D13",15],["D14",5]]}]};

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const cors = {
    'Access-Control-Allow-Origin': origin && ALLOWED.has(origin) ? origin : 'https://getbildad.com',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.website) return json({ error: 'Bitte noch einmal versuchen.' }, 400); // Honeypot-Feld, Menschen lassen es leer
    const ip = (req.headers.get('x-forwarded-for') || 'unbekannt').split(',')[0].trim();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)))).map((b) => b.toString(16).padStart(2, '0')).join('');
    const [z] = await sql`select
      count(*) filter (where ip_hash = ${hash} and created_at > now() - interval '1 hour')::int as ip,
      count(*) filter (where created_at > now() - interval '1 day')::int as tag
      from bildad.demo_probe_start`;
    if (z.ip >= 3) return json({ error: 'Du hast gerade schon mehrere Demos gestartet. Bitte versuch es in einer Stunde noch einmal.' }, 429);
    if (z.tag >= 300) return json({ error: 'Heute sind alle Demo-Plätze vergeben. Bitte morgen wieder.' }, 429);
    await sql`insert into bildad.demo_probe_start (ip_hash) values (${hash})`;

    const slug = 'probe-' + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
    const seed = await fetch(Deno.env.get('SUPABASE_URL')! + '/functions/v1/bildad-demo-seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seed-token': Deno.env.get('DEMO_SEED_TOKEN') || '' },
      body: JSON.stringify({ ...DATEN, slug }),
    });
    const s = await seed.json().catch(() => ({}));
    if (!seed.ok || !s.email) return json({ error: 'Die Demo konnte nicht angelegt werden. Bitte versuch es gleich noch einmal.' }, 502);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const l = await admin.auth.admin.generateLink({ type: 'magiclink', email: s.email, options: { redirectTo: 'https://app.getbildad.com/' } });
    if (l.error) return json({ error: 'Die Demo konnte nicht geöffnet werden. Bitte versuch es gleich noch einmal.' }, 502);
    return json({ url: l.data.properties.action_link });
  } catch (e) {
    console.error(e);
    return json({ error: 'Die Demo konnte nicht angelegt werden. Bitte versuch es gleich noch einmal.' }, 500);
  }
});
