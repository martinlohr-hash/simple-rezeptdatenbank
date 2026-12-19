// Bildad · Demo-Betrieb für Outreach anlegen
// Nur für die Outreach-Pipeline (Header x-seed-token = Secret DEMO_SEED_TOKEN). Legt Betrieb, Konto und
// ein paar Beispiel-Rezepte mit erfundenen Händlern an und gibt die Zugangsdaten zurück.
// Erneuter Aufruf mit gleichem slug ersetzt die Demo-Daten und setzt ein neues Passwort (die Antwort enthält immer das gültige).
// shortcut: kein Aufräumen abgelaufener Demos (demo_bis), per SQL löschen, wenn es mehr als ein paar Dutzend werden.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const DATEN = ['articles', 'recipes', 'suppliers']; // Tabellen, die wir pro Demo füllen

Deno.serve(async (req) => {
  try {
    if (req.headers.get('x-seed-token') !== Deno.env.get('DEMO_SEED_TOKEN') || !Deno.env.get('DEMO_SEED_TOKEN')) return json({ error: 'Kein Zugriff.' }, 401);
    const d = await req.json();
    if (!/^[a-z0-9-]{3,60}$/.test(d.slug) || !d.name || !d.gerichte?.length) return json({ error: 'slug, name, gerichte fehlen oder sind ungültig.' }, 400);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // Betrieb: unverwechselbarer slug mit Zufallsanteil, damit die Angebotsseite nicht erratbar ist
    const bis = new Date(Date.now() + (d.tage || 14) * 864e5).toISOString();
    let { data: b } = await admin.from('betrieb').select('id, demo_slug').like('demo_slug', `${d.slug}-%`).maybeSingle();
    const demoSlug = b?.demo_slug ?? `${d.slug}-${crypto.randomUUID().slice(0, 6)}`;
    if (!b) {
      // plan 'pro' + abo_status null → App öffnet direkt, ohne Tarifwahl
      const r = await admin.from('betrieb').insert({ name: d.name, plan: 'pro', abo_status: null, preisliste: 'regulaer', demo_slug: demoSlug, demo_bis: bis }).select('id, demo_slug').single();
      if (r.error) return json({ error: r.error.message }, 500);
      b = r.data;
    } else await admin.from('betrieb').update({ demo_bis: bis }).eq('id', b.id);

    // Konto: Passwort bei jedem Aufruf neu (die Angebotsseite bekommt das aktuelle)
    const email = `demo-${demoSlug}@getbildad.com`;
    const password = crypto.randomUUID().replace(/-/g, '').slice(0, 14);
    const { data: m } = await admin.from('mitglied').select('user_id').eq('betrieb_id', b.id).maybeSingle();
    if (!m) {
      const u = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (u.error) return json({ error: u.error.message }, 500);
      const r = await admin.from('mitglied').insert({ betrieb_id: b.id, user_id: u.data.user.id, rolle: 'inhaber', email });
      if (r.error) return json({ error: r.error.message }, 500);
    } else {
      const u = await admin.auth.admin.updateUserById(m.user_id, { password });
      if (u.error) return json({ error: u.error.message }, 500);
    }

    // Daten schreibt das Demo-Konto selbst: service_role hat auf den Datentabellen keine Rechte, die
    // Zugriffsregel betrieb_zugriff lässt nur den eigenen Betrieb zu (kein Schreiben in fremde Betriebe möglich).
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
    const si = await db.auth.signInWithPassword({ email, password });
    if (si.error) return json({ error: si.error.message }, 500);
    for (const t of DATEN) {
      const r = await db.from(t).delete().eq('betrieb_id', b.id);
      if (r.error) return json({ error: `${t}: ${r.error.message}` }, 500);
    }
    const heute = new Date().toISOString().slice(0, 10);
    const art = new Map<string, any>(d.artikel.map((a: any) => [a.id, a]));
    const rows = {
      suppliers: d.lieferanten.map((n: string, i: number) => ({ betrieb_id: b.id, id: `D-S${i + 1}`, name: n })),
      articles: d.artikel.map((a: any) => ({ betrieb_id: b.id, g: 1, kat: 'Food', datum: heute, archiv: false, varianten: [], ...a })),
      recipes: d.gerichte.map((g: any) => {
        const zutaten = g.zutaten.map(([id, gramm]: [string, number]) => ({ art: id, name: art.get(id).name, menge: gramm, einheit: art.get(id).e === 'L' ? 'ml' : 'g' }));
        const weEuro = g.zutaten.reduce((s: number, [id, gramm]: [string, number]) => s + gramm / 1000 * art.get(id).ek, 0);
        const netto = g.vkBrutto / (1 + g.mwst / 100);
        return { betrieb_id: b.id, id: g.id, name: g.name, kategorie: g.kategorie, vkBrutto: g.vkBrutto, mwst: g.mwst, anzahl: g.anzahl,
          zutaten, weEuro: +weEuro.toFixed(2), wePct: +(weEuro / netto * 100).toFixed(1), dbNetto: +(netto - weEuro).toFixed(2) };
      }),
    };
    for (const t of DATEN) {
      const r = await db.from(t).insert((rows as any)[t]);
      if (r.error) return json({ error: `${t}: ${r.error.message}` }, 500);
    }
    return json({ ok: true, betrieb_id: b.id, demo_slug: demoSlug, email, password, gueltig_bis: bis });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
