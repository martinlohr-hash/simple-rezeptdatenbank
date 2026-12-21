# Bildad: Website, Warteliste, Mail und Betrieb

Stand: 16.12.2026 (Admin-Dashboard ergänzt). Diese Datei sammelt alles, was rund um die App eingerichtet wurde, damit ein Coding-Agent (Codex, Claude) ohne Rückfragen weiterarbeiten kann. **Keine Secrets in dieses Repo.** Secrets stehen hier nur mit Namen.

## Marke und Pflichtzeile

- Produkt- und Firmenname: **Bildad** (ein l). Alte Namen KitchenOS und Billdad nicht mehr verwenden.
- Regel von Martin: Wo die Firma genannt wird (Footer, Mails, Impressum, Posts), immer:
  „Bildad ist eine Marke der Simple Sandwich Hamburg GmbH“, bei Bedarf mit „· Weidenallee 24a · 20357 Hamburg“.
- Firma: Simple Sandwich Hamburg GmbH, Weidenallee 24a, 20357 Hamburg, HRB 194322, USt-IdNr. DE457887596.
- CD-Manual (Farben, Tokens, Logos): auf Martins Mac unter `~/Downloads/Bildad-CD-Manual` (CD-MANUAL.md, tokens/, logos/). `tokens/tokens.json` ist die einzige Quelle der Werte.
  Kernfarben: ink #172B24, brand #173D32, paper #F8FAF7, muted #46594F, line #D9DED8, Limette #C9E66F, Limette hell #F1F8DA. Schrift DM Sans, selbst gehostet (Mails: Arial als Fallback, Webfonts gibt es dort nicht). Kein Dark Mode in v1.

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


## Designkorrekturen nach Impeccable- und Apple-Prüfung (16.12.2026)

- Hero erklärt zuerst den finanziellen Nutzen. Die echte Rezeptkalkulation zeigt einen lesbaren Ausschnitt mit Wareneinsatz, Deckungsbeitrag und Kostentreibern; das vollständige Bild bleibt erreichbar. Die mobile Rezeptvorschau nutzt denselben Ausschnitt.
- Bilddialog mit umschaltbarer Detail- und Gesamtansicht; mobil öffnet die Detailansicht mit scrollbar sichtbaren Inhalten. Native Dialogsteuerung, Escape und Fokus-Rückkehr bleiben erhalten.
- Der Drei-Schritte-Abschnitt ist kompakt und per Klick/Tastatur auswählbar. Kein künstlich verlängerter Scrollbereich und kein automatisches Scrollen beim Auswählen eines Schrittes mehr.
- Navigation der Preisseite: „App ansehen“ verweist auf `/#app`. Nicht enthaltene Funktionen sind in der Kontrastfarbe `muted` markiert.
- Mehrkostenrechner: sichtbare Grenzwerte je Feld, konkrete feldbezogene Fehler, `aria-invalid` und zugeordnete Beschreibungen; Fokusindikator an der umgebenden Eingabefläche. Pfeil am Produktlink bleibt beim letzten Wort.
- Geprüft: JavaScript-Syntax; lokale Links, Anker und Assets; 1440-, 390- und 320-px-Ansichten ohne horizontalen Seitenüberlauf; Rechner mit gültigen, außerhalb der Grenzen liegenden und gebrochenen Eingaben; Tabs mit Pfeil-/End-Taste, Schrittwahl, Bildzoom/Gesamtansicht/Escape/Fokus-Rückkehr; Anmeldefehler und Erfolg ausschließlich auf isolierter lokaler Test-API mit `example.invalid`-Adressen.

- Mit ausdrücklicher Freigabe veröffentlicht: `dpl_7WcvcqWFP6x9PbnLTEZQSvYo8Sq1`, Production-Alias `https://getbildad.com`. Live bestätigt: neuer Einstieg und lesbarer Kalkulationsausschnitt, Bilddialog, feldbezogene Rechnerfehler sowie korrigierter Produktlink und kontrastreiche Ausschlussmarkierungen auf `/preise`.


### Korrektur der Screenshot-Darstellung auf Martins Wunsch (16.12.2026)

- Vollständiges Dashboard im Hero wiederhergestellt, ohne Beschnitt und mit voller Breite der Bildspalte. Auch die mobile Rezeptvorschau zeigt wieder den vollständigen Screenshot.
- Der Bilddialog beginnt auf allen Bildschirmgrößen mit der Gesamtansicht; „Details vergrößern“ ist optional. Keine automatisch beschnittene Ansicht mehr.


### Ursprüngliches Zoom- und Scrollverhalten wiederhergestellt (16.12.2026)

- Auf Martins ausdrücklichen Hinweis: zusätzlicher Button „Details vergrößern“, zweite Zoomstufe und Hinweiszeile entfernt. Der Screenshot-Klick öffnet wieder direkt den ursprünglichen Bilddialog mit Schließen/Escape.
- Ursprünglichen Scrolleffekt in „Wie funktioniert es?“ vollständig aus der vorherigen Version wiederhergestellt: fixierte Schritte, Bildwechsel und aktiver Punkt beim Vorwärts-/Rückwärtsscrollen; Klick- und Tastaturauswahl bleiben wie zuvor.


### Versuch: randfüllende Bilder im Scrollabschnitt (16.12.2026)

- Auf Martins Wunsch füllen die Screenshots die gesamte rechte Bildfläche von `#ablauf`, ohne Innenabstand und große Bildunterschrift. `object-fit: cover` mit je Ansicht gewähltem Fokus; der Ausschnitt gilt ausschließlich für diesen Abschnitt, nicht für den Hero oder die Galerie.
- Folgebild kommt vollständig von unten und gleitet über das vorherige Bild. Feste Ebenenreihenfolge und durchgehend deckende Bilder verhindern Lücken; Rückwärtsscrollen legt das vorherige Bild wieder frei. CSS-Transform über 450 ms mit bestehender starker Ease-out-Kurve, bei Unterbrechung wird vom aktuellen Zustand weiter animiert.
- Bestehendes Sticky-/Scrollverhalten, Klick- und Tastaturauswahl erhalten. Reduzierte Bewegung verwendet eine kurze Überblendung statt Verschiebung. Beispieldaten-Hinweis liegt klein über dem Bild; die Beschreibungen bleiben für assistive Technik erhalten.
- Lokal geprüft: 1440 × 1000 und 390 × 844, Vorwärts-/Rückwärtsscrollen, Bildwechsel, deckende Ebenen und deckungsgleiche Bild-/Fenstermaße ohne seitlichen Seitenüberlauf.


## Gestraffte Landingpage und Ladeoptimierung (16.12.2026)

- Startseite: Hero → bestehender Scrollabschnitt mit randfüllendem Bildwechsel → Preisregler → kompakte Herkunft/Preiszeile → drei Einstiegs-FAQ → Wartelistenformular mit „Du kochst. Bildad rechnet.“. Große Galerie, zweiter Rechner, ausführliche Herkunft, große Preisvorschau, wiederholte Einstiegsschritte und zusätzliche Abschluss-CTA sind ausgelagert bzw. zusammengeführt.
- Neue indexierbare Unterseite `/funktionen`: alle vier originalen App-Ansichten, Bildvergrößerung, ausführliche Herkunft und technische FAQ. Sitemap und Navigation ergänzt. Alte Anker `#app`, `#preise`, `#ueber-bildad` bleiben auf der Startseite sinnvoll erreichbar.
- Monatsrechner jetzt unter `/preise#mehrkosten`; Preisregler bleibt auf der Startseite unter `#beispiel`, mit direktem Hinweis zum Deckungsbeitrag. Tarifdaten unverändert.
- Vollständige Screenshots unverändert im Inhalt, zusätzlich WebP mit 720/1080/1440 px bzw. 390 px für HACCP; responsive Auswahl, feste Abmessungen, frühe Priorität für das Hero-Bild und natives Lazy Loading unterhalb des Einstiegs. Original-JPEGs bleiben für Archiv/Linkkompatibilität erhalten.
- Pro Seite nur benötigte CSS-Selektoren und JavaScript. Keine neue Bibliothek, keine Webfonts oder externen Laufzeitdienste. Skripte laden mit `defer`; unnötige erzwungene Layout-Neuberechnungen beim Preisregler entfernt.
- CSS/JS unter `/assets/` und WebP unter `/media/optimized/` haben Inhalts-Hashes; für diese Pfade gilt ein Jahr immutable Browser-Cache. HTML bleibt separat aktualisierbar. Kampagnenkennungen werden auch über `/funktionen` weitergereicht.
- Bearbeitbare Quellen in `website/`; `python3 scripts/build-website-assets.py` baut die referenzierten Hash-Dateien neu und entfernt pro Route ungenutzte CSS-Selektoren. `--images` erneuert die Bildvarianten mit cwebp (Qualität 85). `prepare-website-deploy.py` führt den Asset-Build automatisch aus und nimmt `/assets` mit ins öffentliche Paket auf.
- Gemessen im gleichen Browserfenster 1280 × 720: Scrollhöhe von 8.000 auf 4.642 px (rund 42 % kürzer), DOM von 340 auf 218 Elementen. HTML von 22.133 auf 13.619 Byte. Dashboard-JPEG 119.921 Byte, WebP-Varianten 24.438 / 41.610 / 69.882 Byte. Diese Angaben beschreiben Umfang/Ladegewicht, keine garantierte Ladezeit bei Nutzern. Google PageSpeed-Vergleich war wegen HTTP 429 nicht verfügbar.
- Lokal geprüft: Seiten bei 1280, 390 und 320 px; Scrollbildwechsel; Preisregler; Galerie-Tastatur und Bilddialog/Escape; Monatsrechner mit gültigen und ungültigen Werten; Tarifumschalter; Kampagnen-Linkweitergabe und Anmeldung ausschließlich auf isolierter Test-API. Statische Prüfung von Links, Ankern, Assets, eindeutigen IDs und JavaScript aller drei Seiten.


## Wartelisteneinträge im Adminbereich löschen (17.12.2026)

- Jede Zeile unter `/admin` hat „Löschen“, unabhängig vom Bestätigungs-/Einladungsstatus. Vor dem Löschen erscheint eine Bestätigung mit der konkreten Adresse. Abbrechen sendet keine Anfrage.
- `bildad-admin`: `POST {action:"delete", id, confirm_delete:true}` nach der bestehenden serverseitigen Sitzungs- und Adminprüfung. Löscht ausschließlich den angegebenen Datensatz aus `bildad.waitlist` mittels parametrierter SQL-Abfrage. JWT-Prüfung bleibt aktiviert.
- Keine Benachrichtigung, keine Supabase-Auth-Aktion und kein Mailversand beim Löschen. Bestehende Konten, Mitgliedschaften und Betriebe bleiben erhalten. Keine Sperrliste: Die E-Mail-Adresse kann sich danach neu anmelden und den normalen Bestätigungsablauf durchlaufen.
- Auf der Live-Tabelle wurden keine benutzerdefinierten Trigger oder auf sie verweisenden Fremdschlüssel gefunden. Keine Datenbankmigration und keine echten Einträge zur Verifikation gelöscht.
- Automatisiert: `node --test scripts/test-admin-delete.mjs scripts/test-admin-campaign.mjs scripts/test-waitlist.mjs`. Isoliert geprüft: Admin-Zugriff, Bestätigung, alle Eintragszustände, Fehlermeldungen, ausbleibende Mail-/Auth-Aufrufe und erneute Anmeldung. Browserprüfung mit Test-API: Abbrechen, Fehlererhalt, Zähler, bestehendes Einladen, Desktop und Handy.

## App-Wiederherstellung und Veröffentlichungsschutz

Beim Karten-Deployment wurde die App per CLI aus `website/mobil-abschnitte` (Basis `c0dbdc4`, mit nicht eingecheckten Änderungen) veröffentlicht. Dieser Stand enthielt die neueren App-Commits auf main nicht. Dadurch ersetzte das Deployment die gesamte App einschließlich bereits veröffentlichter Funktionen. Es wurden keine Datenbankdaten zurückgesetzt.

Die zusätzlichen mobilen Karten wurden aus dem ausgelieferten HTML gesichert und mit main zusammengeführt. Persönliche Begrüßung, Artikelauswahl beim manuellen Einkauf, Kategorien und vollständige Einstellungen bleiben damit gemeinsam erhalten.

Für App-Releases verbindlich: `python3 scripts/deploy-app.py`. Das Skript verlangt sauberes, gepushtes main, prüft Tests und Funktionsmerkmale und kontrolliert den Live-Stand vor und nach Veröffentlichung. `/release.json` enthält Commit und HTML-Prüfsumme. Ohne passenden Versionsnachweis stoppt der Ablauf; zuerst müssen Live-Änderungen gesichert und abgeglichen werden. `--expect-live-sha256` bestätigt ausschließlich einen solchen bereits geprüften Snapshot. Direkte manuelle CLI-Deployments umgehen diesen Schutz und dürfen für die App nicht verwendet werden.

## Neue Startseite (21.12.2026, Branch `website/neue-startseite`)

- Startseite neu aufgebaut: Aussage „Rechnung rein. Jedes Gericht neu gerechnet.“, Anmeldeformular direkt im ersten Bildschirm und noch einmal am Ende, Rechner mit Monatswirkung, Preise auf der Seite, auf dem Handy eine feste Leiste „Zugang anfragen“.
- Quellen: `website/index.html`, `website/home.css`, `website/home.js`. `landing.css` gehört nur noch zu `/funktionen`, `landing.js` ist entfallen.
- Beide Formulare nutzen `bildad-waitlist` unverändert (gleicher Einwilligungstext). Die Einwilligung klappt auf, sobald das E-Mail-Feld benutzt wird, und ist Pflicht.
- Die Aussage „täglich neue Zugänge“ steht nicht mehr auf der Startseite.
