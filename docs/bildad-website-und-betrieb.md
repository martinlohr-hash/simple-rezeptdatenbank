# Bildad: Website, Warteliste, Mail und Betrieb

Stand: 16.12.2026 (Admin-Dashboard ergänzt). Diese Datei sammelt alles, was rund um die App eingerichtet wurde, damit ein Coding-Agent (Codex, Claude) ohne Rückfragen weiterarbeiten kann. **Keine Secrets in dieses Repo.** Secrets stehen hier nur mit Namen.

## Marke und Pflichtzeile

- Produkt- und Firmenname: **Bildad** (ein l). Alte Namen KitchenOS und Billdad nicht mehr verwenden.
- Regel von Martin: Wo die Firma genannt wird (Footer, Mails, Impressum, Posts), immer:
  „Bildad ist eine Marke der Simple Sandwich Hamburg GmbH“, bei Bedarf mit „· Weidenallee 24a · 20357 Hamburg“.
- Firma: Simple Sandwich Hamburg GmbH, Weidenallee 24a, 20357 Hamburg, HRB 194322, USt-IdNr. DE457887596.
- CD-Manual (Farben, Tokens, Logos): auf Martins Mac unter `~/Downloads/Bildad-CD-Manual` (CD-MANUAL.md, tokens/, logos/). `tokens/tokens.json` ist die einzige Quelle der Werte.
  Kernfarben: ink #172B24, brand #173D32, paper #F7F5EF, muted #46594F, line #D9DED8, Limette #C9E66F, Limette hell #F1F8DA. Schrift Arial (Android: System-Sans). Kein Dark Mode in v1.

## Domain und Hosting

- Domain **getbildad.com**, gekauft bei Vercel (Team „martin-lohr-s-projects“, Auto-Renew an). `www` leitet per 308 auf die Apex-Domain.
- Vercel-Projekt `bildad-landing` (statisch, kein Build, kein Git-Anschluss). Deploys bisher per Vercel-MCP mit Inline-Dateien.
- App live unter **https://app.getbildad.com** (eigenes Vercel-Projekt `bildad-app`).
- DNS liegt bei Vercel: MX smtp.google.com, SPF `include:_spf.google.com`, DKIM `google._domainkey`, DMARC `p=none`, Google-Verifizierungs-TXT.

## Website (Ordner `website/` in diesem Repo)

`website/` ist eine exakte Kopie dessen, was auf getbildad.com live ist. Änderungen dort machen und dann den ganzen Ordner nach Vercel deployen (Projekt `bildad-landing`, Ziel production). `website/supabase/` und `website/auth-mails/` gehören NICHT zum Deploy, die sind nur Quelle.

| Datei | Zweck |
|---|---|
| `index.html` | Landingpage mit kurzem Preis-Teaser (`#preise`, verlinkt auf /preise) und Wartelisten-Formular (`#warteliste`) |
| `preise.html` | Unterseite /preise: Tarifkarten mit Umschalter Monatlich/Jährlich und Vergleichstabelle (Tarife als Spalten, Funktionen als Zeilen) |
| `sitemap.xml`, `robots.txt` | Sitemap mit /, /preise, /impressum, /datenschutz; robots verweist darauf. Neue Seiten hier eintragen. |
| `impressum.html`, `datenschutz.html` | Rechtstexte (index,follow) |
| `admin.html` | Admin-Dashboard /admin für die Warteliste (noindex, robots-Disallow), siehe unten |
| `bestaetigt.html`, `link-ungueltig.html` | Zielseiten des Bestätigungslinks (noindex) |
| `Bildad-Logo/` | Logo und App-Icon (Favicon) |
| `mail/bildad-logo.png` | Logo für Mails, live unter https://getbildad.com/mail/bildad-logo.png |
| `vercel.json` | `{"cleanUrls":true}` |

Hinweis: Das gesamte Seiten-JS ist jeweils ein Inline-Script am Ende von `index.html` bzw. `preise.html`. Ein Syntaxfehler dort legt auch das Formular lahm. Nach Änderungen das Script prüfen (z. B. `node --check`).

## Preise (Stand 16.12., von Martin festgelegt)

Live als eigene Seite https://getbildad.com/preise (Martins Wunsch: eigene Unterseite für die Sitemap, Vergleichstabelle mit gut sichtbaren Haken statt langer Listen pro Karte).

Alle Preise netto zzgl. MwSt., pro Monat.

| Tarif | Monatlich | Jährlich (−20 %) | Enthalten |
|---|---|---|---|
| Basic | 39,90 € | 31,92 € | 1 Nutzer, 50 Rechnungsscans/Monat, unbegrenzt Zutaten, Vorprodukte, Rezepte, Margenalarm, Preisschild-Check, Rechnungen per Foto/E-Mail |
| Pro (hervorgehoben) | 59,90 € | 47,92 € | Alles aus Basic, bis 5 Teammitglieder, Rechtemanagement, Archiv, 300 Scans/Monat, Soll-Ist-Vergleich, HACCP-Temperaturkontrollen |
| Multistore | Pro + 29,90 € pro weiterem Outlet | + 23,92 € | je Outlet 5 Teammitglieder und 300 Scans |

- **Wartelisten-Vorteil:** Wer über die Warteliste kommt, zahlt dauerhaft den Jahrespreis, auch bei monatlicher Abrechnung.
- Annahmen von Claude, noch nicht von Martin bestätigt: Soll-Ist-Vergleich erst ab Pro; Multistore wird pro *weiterem* Outlet zusätzlich zu Pro berechnet.

## Warteliste (Double-Opt-in), live seit 16.12.

- Supabase-Projekt **Simple-recipebase** (ID `edtstcwavqaekjsyhtbv`, Region Frankfurt). Achtung: Das ist zugleich die operative Datenbank von Simple Sandwich.
- Tabelle `bildad.waitlist`, Schema siehe `website/supabase/waitlist-schema.sql`. Das Schema `bildad` ist nicht per Data API freigegeben.
- Edge Function **`bildad-waitlist`** (Quelle: `website/supabase/functions/bildad-waitlist/index.ts`, verify_jwt aus):
  - `POST` vom Formular (CORS nur getbildad.com und www): prüft Felder und Honeypot `website`, speichert, schickt Bestätigungsmail.
  - `GET ?confirm=<token>`: setzt `confirmed_at`, leitet auf `/bestaetigt` oder `/link-ungueltig`.
  - Einwilligungsversion `waitlist-2026-12-16-v3`. Bei Textänderung der Einwilligung die Version hochzählen.
- Secrets der Function (nur Namen): `GMAIL_APP_PASSWORD` (App-Passwort „Bildad Warteliste“ von martin@asimple.world), optional `GMAIL_USER`. `SUPABASE_DB_URL` und `SUPABASE_URL` setzt Supabase selbst.
- Bestätigte Anmeldungen abfragen: `select * from bildad.waitlist where confirmed_at is not null;`
- Datenschutz-Versprechen: unbestätigte Einträge werden nach 30 Tagen gelöscht (Job dafür ist noch nicht gebaut).

## E-Mail

- `hello@getbildad.com` ist ein Alias von martin@asimple.world in Google Workspace (getbildad.com ist Zweitdomain dort).
- Versand überall über **smtp.gmail.com:465** als `"Bildad" <hello@getbildad.com>`, Login martin@asimple.world mit je einem eigenen App-Passwort. Gmail-Limit beachten (Workspace ca. 2.000 Mails/Tag).

## App-Login (Supabase Auth im selben Projekt)

- Site URL: `https://app.getbildad.com/`
- Redirect URLs: `http://localhost:8765/**` (lokale Entwicklung) und `https://app.getbildad.com/**`
- Custom SMTP: smtp.gmail.com:465, User martin@asimple.world, Absender „Bildad“ <hello@getbildad.com>, App-Passwort „Bildad Supabase“ (nur im Dashboard hinterlegt). Supabase-Rate-Limit: 30 Mails/Stunde.
- Alle 6 Auth-Mailvorlagen sind deutsch im Bildad-Stil. Quellen in `website/auth-mails/` (`templates.json` = Betreff und HTML je Vorlage: invite, confirmation, magic_link, recovery, email_change, reauthentication). Bei Änderungen im Dashboard unter Authentication → Emails einspielen.
- Konten: Martins App-Konto ist **martin@asimple.world** (Inhaber des Betriebs „Simple Sandwich“ in `public.mitglied`). martin.lohr@gmail.com ist dort deaktiviert (`aktiv=false`). Testnutzer martin+bildadinvite@asimple.world existiert noch in Auth ohne Betrieb.
- Die Warteliste nutzt kein Supabase-Auth und ist davon unabhängig.

## Admin-Dashboard Warteliste (getbildad.com/admin), seit 16.12.

- Seite **https://getbildad.com/admin** (`website/admin.html`, noindex, in robots.txt gesperrt). Login mit E-Mail und Passwort des App-Kontos (Supabase Auth, gleiches Projekt). Nur **martin@asimple.world** sieht Daten: die Prüfung passiert serverseitig in der Edge Function, die Seite selbst enthält nur den öffentlichen Publishable Key.
- Edge Function **`bildad-admin`** (Quelle: `website/supabase/functions/bildad-admin/index.ts`, verify_jwt an). Admin-Liste = Konstante `ADMINS` im Code.
  - `GET`: alle Einträge aus `bildad.waitlist` inkl. Status und Betriebsname.
  - `POST {action:"invite", id, betrieb_name}`: nur für bestätigte, nicht abgemeldete, noch nicht eingeladene Einträge. Ablauf: `auth.admin.inviteUserByEmail` (Bildad-Einladungsmail, Link auf https://app.getbildad.com/) → neuer `public.betrieb` → `public.mitglied` mit Rolle `inhaber` → `bildad.waitlist.invited_at` gesetzt. Hat die Adresse schon ein Konto, wird nur Betrieb + Zuordnung angelegt (keine Mail).
- Neue Spalten in `bildad.waitlist` (Migration `bildad_waitlist_invite_status`, additiv): `invited_at`, `invited_betrieb_id` (→ betrieb, on delete set null), `invited_user_id`, `invite_error`.
- Status in der Liste: Unbestätigt → Bestätigt (bereit zum Einladen) → Eingeladen; Abgemeldet separat.
- Supabase verschickt Auth-Mails mit Rate-Limit (30/Stunde). Für größere Einladungswellen vorher im Dashboard anheben.
- Testeintrag vom 16.12.: `martin+wartelistetest@asimple.world` (consent_version `test-admin-dashboard`). Nach dem Test samt Betrieb löschen.

## Offene Punkte

- Einen vollständigen Anmelde-/Bestätigungsdurchlauf mit freigegebener Testadresse prüfen.
- Lösch-Job für unbestätigte Wartelisten-Einträge (30 Tage).
- Freigabe des CD-Manuals und der zwei Preis-Annahmen durch Martin.

## Website-Umbau zum Werbestart (16.12.2026)

- `docs/bildad-website-betrieb` bis Commit `39fe670` vor dem Umbau per Fast-forward nach `main` übernommen. Admin-Dashboard und Impressum bleiben erhalten.
- Botschaft laut Martin: Warteliste offen, täglich neue Zugänge. Nach Freischaltung drei Rechnungen und ein paar vorhandene Rezepte hochladen; Bildad beginnt, Artikel, Kalkulationen und Dashboard aufzubauen.
- Echte App-Screenshots mit fiktiven, gekennzeichneten Daten in `website/media/`: Dashboard, Rezept, Artikel und HACCP am Handy. Die Produktions-App und echte Betriebsdaten wurden dafür nicht verändert. Reproduzierbare lokale Vorschau: `scripts/build-website-preview.py`; diese Vorschau niemals deployen.
- Galerie mit Tastaturbedienung und Bildvergrößerung. Preisregler, Mehrkostenrechner und Espresso-Beispiel bleiben erhalten. Herkunft aus Simple Sandwich, FAQ und tägliche Freischaltung ergänzt.
- Wartelistenformular einstufig: nur E-Mail und unveränderte Einwilligung (`waitlist-2026-12-16-v3`). Betriebsart/Land/Rolle werden nicht mehr abgefragt. Bereits bestätigte Adressen bekommen einen zutreffenden Hinweis.
- Quellenkennungen `utm_source`, `utm_medium`, `utm_campaign` werden ohne Cookies oder Browser-Speicher in internen Links weitergereicht und beim Eintrag gespeichert. Nur Kennungen aus Buchstaben, Zahlen, `_` und `-`, maximal 80 Zeichen; keine Klick-IDs, E-Mail-Adressen oder freien Referrer-URLs. Erste vorhandene Quellenangabe bleibt erhalten.
- Migration mit Martins ausdrücklicher Freigabe ausgeführt. Vorherige Sicherung: `bildad.waitlist_backup_20261216_attribution`, RLS aktiv und kein Zugriff für `anon`, `authenticated` oder `PUBLIC`. Bei der Prüfung hatten Sicherung und Live-Tabelle jeweils drei Einträge.
- Admin-Dashboard bietet eine Kampagnenauswertung mit Anmeldungen, aktiven Bestätigungen und Einladungen. Die bisherigen Login- und Einladungsabläufe bleiben erhalten. „Eingeladen“ ist kein Beleg für eine tatsächliche App-Nutzung.
- Funktionen veröffentlicht: `bildad-waitlist` Version 5 (wie bisher öffentlich für das Formular), `bildad-admin` Version 2 (weiterhin JWT und bestehende Admin-Prüfung). Keine Secrets im Website-Paket.
- Linkvorschau `website/media/bildad-social.jpg` (1200 × 630), Open Graph, Twitter und kanonische URL ergänzt; Datenschutztext an die tatsächlich erhobenen Angaben angepasst.
- Vorbereiten des vollständigen öffentlichen Deploy-Pakets: `python3 scripts/prepare-website-deploy.py`. Danach im ausgegebenen Verzeichnis `vercel deploy --prod --yes`. Das Paket enthält ausdrücklich `/admin`, `/preise`, `/impressum` und alle öffentlichen Assets; `supabase/` und `auth-mails/` bleiben lokal. Nicht aus dem Repo-Root deployen (das ist die App-Konfiguration).
- Live-Deployment: `dpl_3KeutuWjRvgg5mTzYJqQnzXA7yC8`, Alias `https://getbildad.com`.
- Validiert: neun isolierte Tests (acht zur Anmeldefunktion, einer zur Admin-Kampagnenauswertung); Galerie, Vergrößerung/Escape, Preislinks mit Quellenkennungen, Formularfehler und Erfolgszustand auf lokaler Test-API; Desktop und 390-px-Ansicht; Links, Assets, JavaScript. Live-API ohne Einwilligung liefert 400, Preflight 204, Admin ohne Anmeldung 401. Keine echten Testmails ohne gesonderte Freigabe verschickt.

## „Wie funktioniert es?“ (16.12.2026)

- Abschnitt `#ablauf`: drei fixierte Schritte links, roter Punkt am aktiven Schritt, Bildwechsel rechts beim normalen Scrollen oder beim Anklicken eines Schritts. Auf dem Handy stehen Liste und Bild untereinander, die Schritte sind anklickbar.
- Bilder vorläufig aus `website/media/app-artikel.jpg`, `app-rezept.jpg` und `app-dashboard.jpg`; Martin sucht die endgültigen Bilder noch aus. Austausch in den drei `.workflow-visual`-Elementen in `website/index.html`.
- Umsetzung ohne zusätzliche Bibliothek in `landing.css` und `landing.js`; Tastatur wechselt ohne Bewegung, reduzierte Bewegung nutzt nur eine kurze Überblendung.
- Browserprüfung: 1440, 1024, 768, 390 und 320 px; Scrollen vorwärts/rückwärts, Klicks, Tastatur, reduzierte Bewegung, kein horizontaler Überlauf und keine JavaScript-Fehler.
