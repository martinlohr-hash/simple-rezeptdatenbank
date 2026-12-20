// Bildad · gemeinsame KI-Helfer für bildad-ki (Hochladen in der App) und bildad-rechnung-mail (Rechnungen per Mail)
// Prompts, Anthropic-Aufruf und Scan-Kontingent je Tarif an einer Stelle, damit beide Wege gleich auslesen und zählen.

export const LIMIT_DEMO = 15;   // Dokumente insgesamt in einer Demo
// Scan-Kontingent pro Kalendermonat laut Preisliste: Basic 50, Pro 300, Multistore 300 je Standort
export const monatsLimit = (plan?: string | null, standorte?: number | null) =>
  plan === 'multistore' ? 300 * Math.max(1, Number(standorte) || 1) : plan === 'pro' ? 300 : 50;
export const monatsBeginn = (jetzt = new Date()) => new Date(jetzt.getFullYear(), jetzt.getMonth(), 1).toISOString();

export const PROMPTS: Record<string, string> = {
  rechnung: `Du bist ein Rechnungsanalyse-Assistent für eine Gastronomie-Küche.
Extrahiere den Rechnungssteller und alle Artikelpositionen aus dem Dokument. Ignoriere Summen-, Steuer-, Versand- und Rabattzeilen.

WICHTIG für preisProEinheit – gib immer den Preis pro BASISEINHEIT an (pro KG, pro Liter, pro Stück):
- Enthält der Artikelname ein Gewicht oder Volumen (z.B. "1 kg", "11,5 KG", "500g", "1L", "0,5L"): teile den Einzelpreis durch dieses Gewicht/Volumen.
  Beispiel: "Ketchup 11,5 KG Eimer" zu 22,39 € → preisProEinheit: 1.95 (=22.39÷11.5), einheit: "KG"
  Beispiel: "Mozzarella 1 kg Beutel" zu 6,49 € → preisProEinheit: 6.49, einheit: "KG"
  Beispiel: "Balsamico 0,5L Flasche" zu 3,50 € → preisProEinheit: 7.00 (=3.50÷0.5), einheit: "L"
- Gebinde mit mehreren Stück (z.B. "20x440g", "24 x 0,33L", "10er", "Karton 6 Stück"): preisProEinheit ist der Preis pro STÜCK, einheit: "Stk".
  Beispiel: "Baguette-Stange 20x440g", 1 Ka zu 21,79 € → preisProEinheit: 1.09 (=21.79÷20), einheit: "Stk"
- Kein Gewicht/Volumen erkennbar: Einzelpreis pro Stück/Packung verwenden, einheit: "Stk".
preisNetto = Gesamtpreis der Zeile. Preise in Euro als Dezimalzahl. einheit ist genau eines von "KG", "L", "Stk".
Zusätzlich je Position, genau wie auf der Rechnung:
- rechnungsEinheit: die Einheit der Liefermenge auf der Rechnung, z.B. "Ka", "Btl", "Pck", "Stk", "Fl", "kg", "l".
- menge: die Liefermenge in dieser rechnungsEinheit (2 Beutel → 2, nicht 2 kg).
- einzelpreis: der Einzelpreis je rechnungsEinheit, wie er auf der Rechnung steht (nicht die Zeilensumme).
- packung: die Packungsangabe aus dem Artikeltext, z.B. "20x440g", "1 kg", "500g", oder null.
  Beispiel: "Mozzarella gerieben, 1 kg Beutel", 2 Btl, Einzelpreis 5,19, Betrag 10,38 → menge: 2, rechnungsEinheit: "Btl", einzelpreis: 5.19, packung: "1 kg", preisNetto: 10.38, preisProEinheit: 5.19, einheit: "KG"
lieferant ist der Name der Firma, die die Rechnung ausgestellt hat (nicht der Empfänger). datum im Format YYYY-MM-DD oder null.
Antworte NUR mit gültigem JSON:
{"lieferant":"Firma","datum":"2026-12-01","positionen":[{"name":"Artikel","menge":2,"rechnungsEinheit":"Btl","einzelpreis":6.49,"packung":"1 kg","einheit":"KG","preisNetto":12.98,"preisProEinheit":6.49}]}`,
  rezept: `Du bist ein Assistent für eine Gastronomie-Küche und liest Rezepte aus Fotos, Scans oder PDFs.
Extrahiere jedes Rezept im Dokument für GENAU EINE Portion. Ist das Rezept für mehrere Portionen angegeben, teile alle Mengen durch die Portionszahl.
Mengen als Zahl in g, ml oder Stk (kg→g, l→ml; ein Esslöffel ≈ 15 ml bzw. 15 g, ein Teelöffel ≈ 5). Zutaten ohne Menge ("nach Geschmack", "Salz") weglassen.
kategorie ist "Vorspeisen", "Hauptspeisen", "Beilagen", "Dessert", "Heißgetränke" oder "Kaltgetränke". vkBrutto ist der Verkaufspreis, wenn er im Dokument steht, sonst null.
Antworte NUR mit gültigem JSON:
{"rezepte":[{"name":"Gericht","kategorie":"Hauptspeisen","vkBrutto":null,"zutaten":[{"name":"Zutat","menge":110,"einheit":"g"}]}]}`,
};

// Nur wenn die Artikelliste des Betriebs mitkommt: Zuordnung jeder Position zu einem vorhandenen Artikel.
const ZUORDNUNG = `

ZUORDNUNG: Du bekommst zusätzlich die Artikelliste des Betriebs (je Zeile: id, Tab, Name). Ordne jede Rechnungsposition dem Artikel zu, der dieselbe Zutat ist.
Marke, Verpackung und Packungsgröße spielen keine Rolle: "Goldsteig Mozzarella 125 g" und "Bergland Mozzarella" gehören beide zum Artikel "Mozzarella".
Andere Sorte oder Zubereitung ist ein anderer Artikel: "Mozzarella gerieben", "Mozzarella Kugel" und "Mozzarella di Bufala" sind verschieden.
Passt kein Artikel sicher, ist artikelId null. Rate nicht. Ergänze in jeder Position das Feld "artikelId" (die id aus der Liste oder null).`;

export type Artikel = { id: string; name: string };
export const artikelListe = (roh: unknown): Artikel[] =>
  Array.isArray(roh)
    ? roh.filter((a: any) => a && typeof a.id === 'string' && typeof a.name === 'string').slice(0, 800)
        .map((a: any) => ({ id: a.id.slice(0, 40), name: a.name.replace(/\s+/g, ' ').slice(0, 80) }))
    : [];

export class KiFehler extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

// Ein Dokument auslesen. Wirft KiFehler mit Text für die Nutzer.
export async function kiAuslesen(opt: { task: string; mediaType: string; data: string; liste?: Artikel[]; key: string; eigener?: boolean }) {
  const { task, mediaType, data, key } = opt;
  const liste = task === 'rechnung' ? opt.liste || [] : [];
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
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
  const out = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new KiFehler(opt.eigener ? `Anthropic: ${out.error?.message || resp.status}` : 'Die KI ist gerade nicht erreichbar. Bitte später noch einmal versuchen.', 502);
  const text = out.content?.[0]?.text || '';
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new KiFehler('Im Dokument wurde nichts Lesbares gefunden.', 422);
  let ergebnis;
  try { ergebnis = JSON.parse(match[0]); } catch { throw new KiFehler('Die Antwort der KI war nicht lesbar. Bitte noch einmal versuchen.', 422); }
  // nur ids, die es in der mitgeschickten Liste wirklich gibt (die KI darf nichts erfinden)
  if (liste.length && Array.isArray(ergebnis?.positionen)) {
    const ids = new Set(liste.map((a) => a.id));
    for (const pos of ergebnis.positionen) pos.artikelId = typeof pos?.artikelId === 'string' && ids.has(pos.artikelId) ? pos.artikelId : null;
  }
  return ergebnis;
}
