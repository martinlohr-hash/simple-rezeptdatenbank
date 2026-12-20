// Bildad · Rechnungen per Mail
// Mailgun (EU) nimmt Mails an <name>-<zufall>@rechnungen.getbildad.com an und leitet sie per Route (forward) als
// multipart-POST hierher. verify_jwt ist aus: Echtheit prüft die Mailgun-Signatur (Secret MAILGUN_SIGNING_KEY).
// Ablauf: Betrieb über die Adresse finden → Anhänge (PDF/Foto) im Bucket „rechnungseingang“ ablegen → sofort 200 an
// Mailgun → im Hintergrund mit der KI auslesen (zählt gegen das Scan-Kontingent wie das Hochladen in der App).
// Ergebnis je Anhang in public.rechnung_eingang; geprüft und übernommen wird in der App (Reiter „Rechnungen“).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { artikelListe, kiAuslesen, monatsBeginn, monatsLimit } from '../_shared/ki.ts';
import {
  anhangPruefen, bestaetigungErkennen, dateiName, kopfWert, lokalAusEmpfaenger, MAX_ANHAENGE, MAX_PRO_TAG, signaturOk, textAuszug,
} from '../_shared/rechnung-mail.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
const antwort = (text: string, status = 200) => new Response(text, { status, headers: { 'Content-Type': 'text/plain' } });
const BUCKET = 'rechnungseingang';

type Aufgabe = { id: string; mediaType: string; daten: Uint8Array };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return antwort('Bildad Rechnungseingang');
  let form: FormData;
  try { form = await req.formData(); } catch { return antwort('Kein Formular', 400); }
  const feld = (k: string) => { const v = form.get(k); return typeof v === 'string' ? v : ''; };

  if (!(await signaturOk(Deno.env.get('MAILGUN_SIGNING_KEY') || '', feld('timestamp'), feld('token'), feld('signature'))))
    return antwort('Signatur ungültig', 401);

  const kopf = feld('message-headers');
  if (/^yes/i.test(kopfWert(kopf, 'X-Mailgun-Sflag'))) return antwort('Spam verworfen');   // Mailguns Spamfilter

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const lokal = lokalAusEmpfaenger(feld('recipient'));
  if (!lokal) return antwort('Fremde Domain', 406);
  const { data: postfach } = await db.from('rechnung_postfach').select('betrieb_id, betrieb(plan, standorte, demo_slug)').eq('lokal', lokal).maybeSingle();
  // Unbekannte Adresse (oder nach „neue Adresse“ abgelöst): annehmen und verwerfen, keine Rückmeldung an den Absender
  if (!postfach || (postfach.betrieb as any)?.demo_slug) return antwort('Unbekannte Adresse', 406);
  const betriebId = postfach.betrieb_id as string;
  const betrieb = (postfach.betrieb as any) || {};

  const absender = feld('from').slice(0, 300);
  const betreff = feld('subject').slice(0, 300);
  const messageId = (kopfWert(kopf, 'Message-Id') || feld('Message-Id')).slice(0, 300) || `ohne-id-${crypto.randomUUID()}`;
  const text = feld('body-plain') || feld('stripped-text');
  const basis = { betrieb_id: betriebId, absender, betreff, message_id: messageId };

  // Bestätigungsmail der Gmail-Weiterleitung: Code und Link in der App zeigen
  const best = bestaetigungErkennen(absender, betreff, text);
  if (best) {
    await db.from('rechnung_eingang').upsert({ ...basis, art: 'bestaetigung', hinweis: best, text_auszug: textAuszug(text) },
      { onConflict: 'betrieb_id,message_id,datei_name', ignoreDuplicates: true });
    return antwort('Bestätigung gespeichert');
  }

  // Anhänge sortieren: lesbar → auslesen; unlesbar mit Grund → in der App zeigen; Signaturlogos u. ä. still weglassen
  const anzahl = Math.min(20, Number(feld('attachment-count')) || 0);
  const lesbar: { datei: File; mediaType: string; name: string }[] = [];
  const zeilen: Record<string, unknown>[] = [];
  for (let i = 1; i <= anzahl; i++) {
    const datei = form.get(`attachment-${i}`);
    if (!(datei instanceof File)) continue;
    const name = dateiName(datei.name, i);
    const p = anhangPruefen(datei.name, datei.type, datei.size);
    if ('mediaType' in p) lesbar.push({ datei, mediaType: p.mediaType, name });
    else if (!p.still) zeilen.push({ ...basis, datei_name: name, groesse: datei.size, status: 'fehler', fehler: p.fehler });
  }
  if (!lesbar.length && !zeilen.length) {
    zeilen.push({ ...basis, art: 'ohne_anhang', text_auszug: textAuszug(text) });
  }

  // Tageslimit je Betrieb
  const heute = new Date(); heute.setUTCHours(0, 0, 0, 0);
  const { count: heuteN } = await db.from('rechnung_eingang').select('id', { count: 'exact', head: true })
    .eq('betrieb_id', betriebId).eq('art', 'rechnung').gte('empfangen_am', heute.toISOString());
  let frei = Math.max(0, MAX_PRO_TAG - (heuteN ?? 0));

  const aufgaben: Aufgabe[] = [];
  for (const [i, a] of lesbar.entries()) {
    if (i >= MAX_ANHAENGE || frei <= 0) {
      zeilen.push({ ...basis, datei_name: a.name, groesse: a.datei.size, status: 'ignoriert',
        fehler: i >= MAX_ANHAENGE ? `Mehr als ${MAX_ANHAENGE} Anhänge in einer Mail. Bitte einzeln schicken oder hochladen.` : `Tageslimit von ${MAX_PRO_TAG} Dokumenten erreicht.` });
      continue;
    }
    const id = crypto.randomUUID();
    const pfad = `${betriebId}/${id}/${a.name}`;
    const daten = new Uint8Array(await a.datei.arrayBuffer());
    const { error: ins } = await db.from('rechnung_eingang').insert({ ...basis, id, datei_name: a.name, datei_pfad: pfad, media_type: a.mediaType, groesse: a.datei.size });
    if (ins) {
      if (ins.code === '23505') continue;          // dieselbe Mail kam schon einmal (Wiederholung von Mailgun)
      return antwort('Speichern fehlgeschlagen', 500); // Mailgun versucht es später erneut
    }
    const { error: up } = await db.storage.from(BUCKET).upload(pfad, daten, { contentType: a.mediaType, upsert: true });
    if (up) {
      await db.from('rechnung_eingang').update({ status: 'fehler', fehler: 'Die Datei konnte nicht gespeichert werden.', datei_pfad: null }).eq('id', id);
      continue;
    }
    frei--;
    aufgaben.push({ id, mediaType: a.mediaType, daten });
  }
  if (zeilen.length) {
    await db.from('rechnung_eingang').upsert(zeilen, { onConflict: 'betrieb_id,message_id,datei_name', ignoreDuplicates: true });
  }

  if (aufgaben.length) EdgeRuntime.waitUntil(auslesen(db, betriebId, betrieb, aufgaben));
  return antwort(`${aufgaben.length} Dokument(e) angenommen`);
});

// Im Hintergrund: jedes Dokument wie beim Hochladen auslesen und gegen das Kontingent zählen
async function auslesen(db: any, betriebId: string, betrieb: any, aufgaben: Aufgabe[]) {
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  const { data: art } = await db.from('articles').select('id, name, archiv').eq('betrieb_id', betriebId);
  const liste = artikelListe((art || []).filter((a: any) => !a.archiv));
  const limit = monatsLimit(betrieb.plan, betrieb.standorte);
  for (const a of aufgaben) {
    try {
      if (!key) throw new Error('Die KI ist noch nicht eingerichtet.');
      const { count } = await db.from('ki_nutzung').select('id', { count: 'exact', head: true }).eq('betrieb_id', betriebId).gte('created_at', monatsBeginn());
      if ((count ?? 0) >= limit) {
        await db.from('rechnung_eingang').update({ status: 'kontingent', fehler: `Das Monatskontingent (${limit} Dokumente) ist aufgebraucht. Die Rechnung ist gespeichert und kann später ausgelesen werden.` }).eq('id', a.id);
        continue;
      }
      const ergebnis = await kiAuslesen({ task: 'rechnung', mediaType: a.mediaType, data: encodeBase64(a.daten), liste, key });
      await db.from('ki_nutzung').insert({ betrieb_id: betriebId, task: 'rechnung-mail' });
      await db.from('rechnung_eingang').update({ status: 'gelesen', ergebnis, fehler: null }).eq('id', a.id);
    } catch (e) {
      await db.from('rechnung_eingang').update({ status: 'fehler', fehler: (e as Error).message || String(e) }).eq('id', a.id);
    }
  }
}
