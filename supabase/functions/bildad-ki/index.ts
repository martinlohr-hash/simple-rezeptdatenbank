// Bildad · KI-Auslesen von Rechnungen und Rezepten
// Standard: läuft über den Bildad-Schlüssel (Secret ANTHROPIC_API_KEY) mit Kontingent je Betrieb.
// Wer einen eigenen Anthropic-Schlüssel mitschickt (eigenerKey), nutzt den, ohne Kontingent; er wird nicht gespeichert.
// Modell: Secret KI_MODEL, sonst Haiku 4.5.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const LIMIT_DEMO = 15;      // Dokumente insgesamt in einer Demo
const LIMIT_MONAT = 200;    // Dokumente pro Kalendermonat für zahlende Betriebe
const MAX_BASE64 = 7_000_000;

const PROMPTS: Record<string, string> = {
  rechnung: `Du bist ein Rechnungsanalyse-Assistent für eine Gastronomie-Küche.
Extrahiere den Rechnungssteller und alle Artikelpositionen aus dem Dokument. Ignoriere Summen-, Steuer-, Versand- und Rabattzeilen.

WICHTIG für preisProEinheit – gib immer den Preis pro BASISEINHEIT an (pro KG, pro Liter, pro Stück):
- Enthält der Artikelname ein Gewicht oder Volumen (z.B. "1 kg", "11,5 KG", "500g", "1L", "0,5L"): teile den Einzelpreis durch dieses Gewicht/Volumen.
  Beispiel: "Ketchup 11,5 KG Eimer" zu 22,39 € → preisProEinheit: 1.95 (=22.39÷11.5), einheit: "KG"
  Beispiel: "Mozzarella 1 kg Beutel" zu 6,49 € → preisProEinheit: 6.49, einheit: "KG"
  Beispiel: "Balsamico 0,5L Flasche" zu 3,50 € → preisProEinheit: 7.00 (=3.50÷0.5), einheit: "L"
- Kein Gewicht/Volumen erkennbar: Einzelpreis pro Stück/Packung verwenden, einheit: "Stk".
preisNetto = Gesamtpreis der Zeile. Preise in Euro als Dezimalzahl. einheit ist genau eines von "KG", "L", "Stk".
lieferant ist der Name der Firma, die die Rechnung ausgestellt hat (nicht der Empfänger). datum im Format YYYY-MM-DD oder null.
Antworte NUR mit gültigem JSON:
{"lieferant":"Firma","datum":"2026-12-01","positionen":[{"name":"Artikel","menge":2,"einheit":"KG","preisNetto":12.98,"preisProEinheit":6.49}]}`,
  rezept: `Du bist ein Assistent für eine Gastronomie-Küche und liest Rezepte aus Fotos, Scans oder PDFs.
Extrahiere jedes Rezept im Dokument für GENAU EINE Portion. Ist das Rezept für mehrere Portionen angegeben, teile alle Mengen durch die Portionszahl.
Mengen als Zahl in g, ml oder Stk (kg→g, l→ml; ein Esslöffel ≈ 15 ml bzw. 15 g, ein Teelöffel ≈ 5). Zutaten ohne Menge ("nach Geschmack", "Salz") weglassen.
kategorie ist "Vorspeisen", "Hauptspeisen", "Beilagen", "Dessert", "Heißgetränke" oder "Kaltgetränke". vkBrutto ist der Verkaufspreis, wenn er im Dokument steht, sonst null.
Antworte NUR mit gültigem JSON:
{"rezepte":[{"name":"Gericht","kategorie":"Hauptspeisen","vkBrutto":null,"zutaten":[{"name":"Zutat","menge":110,"einheit":"g"}]}]}`,
};

// Nur wenn die App die Artikelliste des Betriebs mitschickt: Zuordnung jeder Position zu einem vorhandenen Artikel.
const ZUORDNUNG = `

ZUORDNUNG: Du bekommst zusätzlich die Artikelliste des Betriebs (je Zeile: id, Tab, Name). Ordne jede Rechnungsposition dem Artikel zu, der dieselbe Zutat ist.
Marke, Verpackung und Packungsgröße spielen keine Rolle: "Goldsteig Mozzarella 125 g" und "Bergland Mozzarella" gehören beide zum Artikel "Mozzarella".
Andere Sorte oder Zubereitung ist ein anderer Artikel: "Mozzarella gerieben", "Mozzarella Kugel" und "Mozzarella di Bufala" sind verschieden.
Passt kein Artikel sicher, ist artikelId null. Rate nicht. Ergänze in jeder Position das Feld "artikelId" (die id aus der Liste oder null).`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const task = String(body.task || '');
    const mediaType = String(body.mediaType || '');
    const data = String(body.data || '');
    const liste: { id: string; name: string }[] = task === 'rechnung' && Array.isArray(body.artikel)
      ? body.artikel.filter((a: any) => a && typeof a.id === 'string' && typeof a.name === 'string').slice(0, 800)
          .map((a: any) => ({ id: a.id.slice(0, 40), name: a.name.replace(/\s+/g, ' ').slice(0, 80) }))
      : [];
    if (!PROMPTS[task]) return json({ error: 'Unbekannte Aufgabe.' }, 400);
    if (!/^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(mediaType)) return json({ error: 'Bitte ein PDF oder Foto (JPG, PNG) hochladen.' }, 400);
    if (!data || data.length > MAX_BASE64) return json({ error: 'Die Datei ist zu groß (höchstens etwa 5 MB).' }, 413);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'Bitte melde dich erneut an.' }, 401);
    const { data: m } = await admin.from('mitglied').select('betrieb_id, betrieb(demo_slug)').eq('user_id', user.id)
      .order('aktiv', { ascending: false }).order('created_at').limit(1).maybeSingle();
    if (!m) return json({ error: 'Kein Betrieb zugeordnet.' }, 403);

    const eigener = typeof body.eigenerKey === 'string' && body.eigenerKey.startsWith('sk-') ? body.eigenerKey : null;
    const demo = !!(m.betrieb as any)?.demo_slug;
    // öffentliche Probe-Demo (Slug probe-…): KI gesperrt, auch mit eigenem Schlüssel
    if (/^probe-/.test((m.betrieb as any)?.demo_slug || '')) return json({ error: 'Das Einlesen mit KI gibt es in der Demo nicht. Mit eigenem Konto geht es.' }, 403);
    let rest: number | null = null;
    if (!eigener) {
      const key = Deno.env.get('ANTHROPIC_API_KEY');
      if (!key) return json({ error: 'Die KI ist noch nicht eingerichtet.' }, 503);
      const seit = demo ? '1970-01-01' : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      const { count } = await admin.from('ki_nutzung').select('id', { count: 'exact', head: true }).eq('betrieb_id', m.betrieb_id).gte('created_at', seit);
      const limit = demo ? LIMIT_DEMO : LIMIT_MONAT;
      if ((count ?? 0) >= limit) {
        return json({ error: demo ? `Das Kontingent der Demo (${limit} Dokumente) ist aufgebraucht. Mit eigenem Konto geht es weiter.` : `Das Monatskontingent (${limit} Dokumente) ist aufgebraucht. In den Einstellungen kannst du einen eigenen Anthropic-Schlüssel eintragen.`, kontingent: true }, 429);
      }
      rest = limit - (count ?? 0) - 1;
    }

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': eigener || Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('KI_MODEL') || 'claude-haiku-4-5-20251001',
        max_tokens: 4096,
        system: PROMPTS[task] + (liste.length ? ZUORDNUNG : ''),
        messages: [{ role: 'user', content: [
          { type: mediaType === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: mediaType, data } },
          { type: 'text', text: (task === 'rechnung' ? 'Extrahiere alle Artikel mit Preisen aus diesem Dokument.' : 'Extrahiere die Rezepte aus diesem Dokument.') + (liste.length ? '\n\nArtikelliste des Betriebs:\n' + liste.map((a) => `${a.id}\t${a.name}`).join('\n') : '') },
        ] }],
      }),
    });
    const out = await resp.json();
    if (!resp.ok) return json({ error: eigener ? `Anthropic: ${out.error?.message || resp.status}` : 'Die KI ist gerade nicht erreichbar. Bitte später noch einmal versuchen.' }, 502);
    const text = out.content?.[0]?.text || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json({ error: 'Im Dokument wurde nichts Lesbares gefunden.' }, 422);
    let ergebnis;
    try { ergebnis = JSON.parse(match[0]); } catch { return json({ error: 'Die Antwort der KI war nicht lesbar. Bitte noch einmal versuchen.' }, 422); }
    // nur ids, die es in der mitgeschickten Liste wirklich gibt (die KI darf nichts erfinden)
    if (liste.length && Array.isArray(ergebnis?.positionen)) {
      const ids = new Set(liste.map((a) => a.id));
      for (const pos of ergebnis.positionen) pos.artikelId = typeof pos?.artikelId === 'string' && ids.has(pos.artikelId) ? pos.artikelId : null;
    }
    if (!eigener) await admin.from('ki_nutzung').insert({ betrieb_id: m.betrieb_id, task });
    return json({ ok: true, ergebnis, rest });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
