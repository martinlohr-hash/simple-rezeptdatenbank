# Rechnungen per Mail

Jeder Betrieb bekommt eine eigene Adresse wie `simple-sandwich-k7m3q9@rechnungen.getbildad.com`. Lieferanten schicken Rechnungen direkt dorthin, oder der Betrieb leitet sie aus Gmail/Outlook weiter. Bildad liest PDF- und Foto-Anhänge mit derselben KI aus wie beim Hochladen. Übernommen wird erst, wenn jemand im Reiter „Rechnungen“ prüft.

## Ablauf

1. Mail an `…@rechnungen.getbildad.com` → MX der Subdomain zeigt auf **Mailgun (EU-Region)**.
2. Mailgun-Route (catch-all für die Subdomain) leitet die Mail als multipart-POST an die Edge Function `bildad-rechnung-mail`.
3. Die Function prüft die Mailgun-Signatur, findet den Betrieb über den Teil vor dem @ (`public.rechnung_postfach`), legt Anhänge im privaten Bucket `rechnungseingang` ab (`<betrieb_id>/<id>/<datei>`), schreibt je Anhang eine Zeile in `public.rechnung_eingang` und antwortet sofort mit 200.
4. Im Hintergrund liest sie jedes Dokument aus (gemeinsamer Code in `supabase/functions/_shared/ki.ts`) und zählt es in `ki_nutzung` (task `rechnung-mail`), also im selben Scan-Kontingent wie das Hochladen.
5. Die App zeigt im Reiter „Rechnungen“ oben Adresse, Eingang und Gmail-Bestätigungen. „Prüfen“ öffnet das gespeicherte Ergebnis im bekannten Prüf-Ablauf, ohne neuen KI-Aufruf.

## Regeln und Grenzen

- Scan-Kontingent je Kalendermonat: Basic 50, Pro 300, Multistore 300 je Standort, Demo 15 insgesamt (gilt jetzt auch für `bildad-ki`; vorher pauschal 200). Ist es aufgebraucht, bleibt die Rechnung gespeichert (Status `kontingent`) und kann später geöffnet und gescannt werden.
- Je Mail höchstens 5 Anhänge, PDF bis 10 MB, Fotos bis 5 MB, Bilder unter 15 KB (Signaturlogos) und andere Dateitypen werden still übergangen. HEIC bekommt einen sichtbaren Hinweis.
- Höchstens 40 Dokumente je Betrieb und Tag. Mails, die Mailguns Spamfilter markiert (`X-Mailgun-Sflag: Yes`), werden verworfen.
- Unbekannte Adressen und Demo-Betriebe: Antwort 406, Mailgun verwirft die Mail ohne Rückmeldung an den Absender.
- Gleiche Mail zweimal (Mailgun wiederholt bei Fehlern bis zu 8 Stunden): Eindeutigkeit über Betrieb + Message-Id + Dateiname.
- Gmail-Weiterleitungsbestätigungen (Absender `forwarding-noreply@google.com`) erscheinen in der App mit Code und Link. Links werden nur von dieser Absenderadresse und nur zu `mail-settings.google.com`/`mail.google.com` übernommen.
- Mails ohne lesbaren Anhang erscheinen als „Ohne Anhang“ mit dem Anfang des Mailtexts (ohne Links).
- „Neue Adresse anlegen“ (nur Inhaber) ersetzt die Adresse; die alte nimmt sofort nichts mehr an.

## Einrichtung (einmalig)

1. **Datenbank:** `migrations/2026-12-20_rechnung_per_mail.sql` anwenden (rein ergänzend: zwei neue Tabellen, zwei Funktionen, ein privater Bucket mit Leseregel je Betrieb).
2. **Mailgun:** Konto anlegen, Region **EU**, Domain `rechnungen.getbildad.com` hinzufügen. Für eine eigene Domain verlangt Mailgun eine hinterlegte Kreditkarte, auch im kostenlosen Tarif.
3. **DNS bei Vercel** (Domain getbildad.com): nur Einträge für die Subdomain `rechnungen`, die Google-Workspace-Einträge der Hauptdomain (MX `smtp.google.com`, SPF, DKIM, DMARC) bleiben unverändert:
   - MX `rechnungen` → `mxa.eu.mailgun.org` (10) und `mxb.eu.mailgun.org` (10)
   - TXT `rechnungen` → SPF, wie Mailgun ihn anzeigt
   - TXT `<selector>._domainkey.rechnungen` → DKIM, wie Mailgun ihn anzeigt
   Maßgeblich sind die Werte im Mailgun-Dashboard.
4. **Secrets in Supabase** (Edge Functions → Secrets): `MAILGUN_SIGNING_KEY` = „HTTP webhook signing key“ aus Mailgun (Sending → Webhooks). `ANTHROPIC_API_KEY` ist schon gesetzt.
5. **Functions deployen:** `bildad-rechnung-mail` mit verify_jwt **aus** (Mailgun schickt kein Supabase-Token; die Signatur ersetzt das), `bildad-ki` neu (nutzt jetzt `_shared/ki.ts`).
6. **Mailgun-Route:** Expression `match_recipient(".*@rechnungen.getbildad.com")`, Action `forward("https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-rechnung-mail")` und `stop()`. URL ohne `json` am Ende (die Function erwartet multipart).
7. **App** über `scripts/deploy-app.py` aus `main` veröffentlichen. Ohne Migration bleibt der neue Block in der App unsichtbar.
8. **Datenschutzerklärung** auf getbildad.com um Mailgun (Sinch, EU-Region) als Auftragsverarbeiter ergänzen.

## Kosten

- Mailgun Free: 0 €, bis 100 Mails pro Tag, 1 Route (reicht, weil eine Route alle Adressen abdeckt). Darüber Mailgun Basic ab etwa 15 $ im Monat.
- KI: wie beim Hochladen, je Dokument, im Kontingent des Tarifs.
- Supabase Storage: PDFs liegen im bestehenden Projekt; bei typischen Rechnungsgrößen (100–500 KB) vernachlässigbar.

## Tests

`node --test scripts/test-rechnung-mail.mjs` (Signatur, Adresse, Anhänge, Gmail-Bestätigung, Kontingent je Tarif). Node 22.18+ liest die `.ts`-Helfer direkt.
