// Bildad · Hilfen für Rechnungen per Mail (ohne Deno-APIs, damit scripts/test-rechnung-mail.mjs sie mit Node testen kann)

export const MAIL_DOMAIN = 'rechnungen.getbildad.com';
export const MAX_ANHAENGE = 5;                 // je Mail ausgelesen
export const MAX_PDF = 10 * 1024 * 1024;       // Anthropic nimmt PDFs bis 32 MB je Anfrage; 10 MB reichen für Rechnungen
export const MAX_BILD = 5 * 1024 * 1024;       // Anthropic nimmt Bilder bis 5 MB
export const MAX_PRO_TAG = 40;                 // Dokumente je Betrieb und Tag (Schutz, falls die Adresse in Spam-Listen landet)

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Mailgun signiert jede Weiterleitung: HMAC-SHA256(Signing Key, timestamp + token) als Hex in signature
export async function signaturOk(key: string, timestamp: string, token: string, signature: string, jetztSek = Date.now() / 1000) {
  if (!key || !timestamp || !token || !signature) return false;
  const ts = Number(timestamp);
  // Mailgun wiederholt fehlgeschlagene Zustellungen bis zu 8 Stunden; ältere Signaturen gelten nicht
  if (!Number.isFinite(ts) || Math.abs(jetztSek - ts) > 12 * 3600) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const soll = hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(timestamp + token)));
  if (soll.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < soll.length; i++) diff |= soll.charCodeAt(i) ^ signature.toLowerCase().charCodeAt(i);
  return diff === 0;
}

// Teil vor dem @ der ersten Empfängeradresse auf unserer Domain; „+zusatz“ fällt weg
export function lokalAusEmpfaenger(recipient: string, domain = MAIL_DOMAIN): string | null {
  for (const roh of String(recipient || '').split(',')) {
    const m = roh.trim().toLowerCase().match(/<?([^<>\s@]+)@([^<>\s@]+)>?$/);
    if (m && m[2] === domain) return m[1].split('+')[0];
  }
  return null;
}

// Wert eines Mail-Kopfs aus Mailguns message-headers (JSON-Liste von [name, wert])
export function kopfWert(messageHeaders: string, name: string): string {
  try {
    const liste = JSON.parse(messageHeaders || '[]');
    const treffer = Array.isArray(liste) ? liste.find((h: unknown) => Array.isArray(h) && String(h[0]).toLowerCase() === name.toLowerCase()) : null;
    return treffer ? String(treffer[1]) : '';
  } catch { return ''; }
}

const TYP_NACH_ENDUNG: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

// Ist der Anhang eine lesbare Rechnung? Liefert den Medientyp für die KI oder einen Grund für die Ablehnung.
export function anhangPruefen(name: string, typ: string, groesse: number): { mediaType: string } | { fehler: string; still?: boolean } {
  const endung = (String(name).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  let mediaType = String(typ || '').toLowerCase().split(';')[0].trim();
  if (mediaType === 'image/jpg') mediaType = 'image/jpeg';
  if (!TYP_NACH_ENDUNG[endung] && !Object.values(TYP_NACH_ENDUNG).includes(mediaType)) {
    // Signaturbilder, Kalendereinträge, Office-Dateien: nicht auslesbar
    if (/^image\//.test(mediaType) || ['heic', 'heif'].includes(endung)) return { fehler: 'Dieses Bildformat kann Bildad nicht lesen. Bitte als PDF, JPG oder PNG schicken.' };
    return { fehler: 'Kein PDF und kein Foto.', still: true };
  }
  if (!Object.values(TYP_NACH_ENDUNG).includes(mediaType)) mediaType = TYP_NACH_ENDUNG[endung];
  const max = mediaType === 'application/pdf' ? MAX_PDF : MAX_BILD;
  if (groesse > max) return { fehler: `Die Datei ist zu groß (höchstens ${Math.round(max / 1024 / 1024)} MB).` };
  // winzige Bilder sind Logos aus der Signatur, keine Rechnungen
  if (mediaType !== 'application/pdf' && groesse < 15_000) return { fehler: 'Bild zu klein für eine Rechnung.', still: true };
  return { mediaType };
}

// Sicherer Dateiname für den Speicher
export function dateiName(name: string, i: number): string {
  const n = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').replace(/_+/g, '_').replace(/^[_.]+/, '').slice(-80);
  return n || `anhang-${i}`;
}

// Bestätigungsmail einer Weiterleitung (Gmail/Google Workspace). Link nur von Googles eigener Adresse.
export function bestaetigungErkennen(absender: string, betreff: string, text: string): { anbieter: string; code: string | null; link: string | null } | null {
  const von = String(absender || '').toLowerCase();
  const b = String(betreff || ''), t = String(text || '');
  if (von.includes('forwarding-noreply@google.com')) {
    const code = (b.match(/\(#(\d{5,12})\)/) || t.match(/(?:code|bestätigungscode)\D{0,20}(\d{5,12})/i) || [])[1] || null;
    const link = (t.match(/https:\/\/(?:mail-settings|mail)\.google\.com\/[^\s<>"')\]]+/) || [])[0] || null;
    return { anbieter: 'gmail', code, link };
  }
  return null;
}

export const textAuszug = (text: string) => String(text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);
