// Bildad · Demo öffnen (Knopf auf getbildad.com/for/<slug>)
// Erzeugt beim Klick einen frischen Anmelde-Link für das Demo-Konto. Der Link steht nie in der Mail:
// Mail-Scanner rufen Links vorab auf und würden einen Einmal-Link verbrauchen.
// Der slug (mit Zufallsanteil) ist das Geheimnis; übernommene Demos (eigene E-Mail) werden abgewiesen.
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
    const { slug } = await req.json().catch(() => ({}));
    if (!/^[a-z0-9-]{8,80}$/.test(String(slug || ''))) return json({ error: 'Ungültiger Link.' }, 400);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: b } = await admin.from('betrieb').select('id').eq('demo_slug', slug).maybeSingle();
    if (!b) return json({ error: 'Diese Demo gibt es nicht (mehr).' }, 404);
    const { data: m } = await admin.from('mitglied').select('email').eq('betrieb_id', b.id).limit(1).maybeSingle();
    if (!m?.email || !/^demo-.+@getbildad\.com$/i.test(m.email)) return json({ error: 'Diese Demo ist schon übernommen. Bitte melde dich in der App mit deinem Konto an.', login: true }, 410);
    const l = await admin.auth.admin.generateLink({ type: 'magiclink', email: m.email, options: { redirectTo: 'https://app.getbildad.com/' } });
    if (l.error) return json({ error: l.error.message }, 500);
    return json({ url: l.data.properties.action_link });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
