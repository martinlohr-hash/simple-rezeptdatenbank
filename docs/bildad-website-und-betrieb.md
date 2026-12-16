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
- Geplant: App unter **https://app.getbildad.com** (noch nicht angelegt).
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
| Pro (hervorgehoben) | 59,90 € | 47,92 € | Alles aus Basic, bis 5 Teammitglieder, Rechtemanagement, Archiv, 300 Scans/Monat, Soll-Ist-Vergleich |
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

- app.getbildad.com in Vercel anlegen, sobald die App gehostet wird.
- Lösch-Job für unbestätigte Wartelisten-Einträge (30 Tage).
- Freigabe des CD-Manuals und der zwei Preis-Annahmen durch Martin.
