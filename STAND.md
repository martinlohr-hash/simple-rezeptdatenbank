# Bildad · Projektstand (16.12.2026)

Einstieg für die nächste Sitzung. Offene Fachpunkte stehen in `ROADMAP.md` und `BESTANDSKONTROLLE.md`, dieses Dokument beschreibt Betrieb, Aufbau und den Stand nach dem Umbau zu Bildad.

## Adressen

| Was | Wo |
|---|---|
| App | https://app.getbildad.com (Vercel-Projekt `bildad-app`, auch `bildad-app.vercel.app`) |
| Website | https://getbildad.com (Vercel-Projekt `bildad-landing`) |
| Alte Adresse | GitHub Pages `martinlohr-hash.github.io/simple-rezeptdatenbank` → leitet nur noch weiter |
| Datenbank | Supabase-Projekt `edtstcwavqaekjsyhtbv` (eu-central-1) |

## Aufbau

- Eine Datei `index.html`: React 18 + Babel Standalone über CDN, kein Build-Schritt. Supabase JS v2 im Browser.
- Farben und Logo nach dem Bildad-CD-Manual: Token in `:root` (`--brand`, `--accent`, `--caution`, `--positive`, `--paper` …), alte Tailwind-Variablen (`--t-…`, `--b-…`, `--d-…`) zeigen auf die Bildad-Palette. Kein Dark Mode. Logos und Favicons in `brand/`.
- Schrift ist DM Sans, selbst gehostet (`brand/fonts/` für die App, `website/fonts/` für die Website; keine Google-Fonts-Einbindung). Hintergrund `paper` ist `#F8FAF7`, `soft` `#EEF2EC` (CD-Paket v1.1, 19.12.2026).

## Veröffentlichen

1. `git push origin main`
2. `vercel deploy --prod --yes` im Projektordner. Die Vercel-GitHub-Integration ist für dieses Repo noch nicht freigegeben, deshalb von Hand.
3. `vercel.json` baut `_site` (nur `index.html`, `brand/`, leere `config.js`); `.vercelignore` lässt beim Hochladen nur diese Dateien durch. Lokale `config.js` und `backups/` gehen nie raus.

## Login und Betriebe (mandantenfähig)

- **Anmelden** mit E-Mail und Passwort, „Passwort vergessen“, Passwort festlegen über den Link aus Einladungs- oder Zurücksetzen-Mail (`#type=invite|recovery`). Komponente `Root` entscheidet: Anmelden → Passwort festlegen → „keinem Betrieb zugeordnet“ → App.
- **Tabellen:** `betrieb` (Simple Sandwich = `5a1e0000-0000-4000-8000-000000000001`) und `mitglied` (Betrieb, Konto, Rolle `inhaber|mitarbeiter`, `aktiv`).
- **Jede App-Tabelle** hat `betrieb_id`; Schlüssel ist „Betrieb + ID“ (Artikel-IDs wie `A010` dürfen sich zwischen Betrieben wiederholen). Die Datenbank setzt `betrieb_id` beim Speichern selbst (`betrieb_default()`), der App-Code kennt den Betrieb nicht.
- **Zugriffsregeln:** Policy `betrieb_zugriff` auf allen 18 Tabellen, nur `betrieb_id = aktueller_betrieb()`. Views laufen mit `security_invoker`. Ohne Login liefert die Datenbank nichts.
- **Schreiber ohne Login** (Claude-Tasks mit Service-Key: Lightspeed-Verkäufe, Preisvorschläge aus dem Rechnungspostfach) landen bei Simple Sandwich. Vor dem ersten Betrieb, der eigene Importe bekommt, ablösen.
- **Einladen:** ⚙ → Konto & Team → Edge Function `bildad-einladen` (nur Inhaber; schickt die Supabase-Einladung, legt die Mitgliedschaft an; erlaubte Rücksprung-Adressen `app.getbildad.com` und `localhost:8765`).
- **Gerätespeicher** gehört genau einem Betrieb (`bildad_betrieb` in localStorage). Bei Betriebswechsel und Abmelden wird er geleert, damit nichts in einen fremden Betrieb hochlädt. Beim Einspielen einer Datensicherung wird `betrieb_id` entfernt.
- **Neuen Betrieb anlegen** geht bisher nur per SQL: Zeile in `betrieb`, erstes Konto im Supabase-Dashboard einladen, Zeile in `mitglied` mit Rolle `inhaber`.

Migrationen dazu: `migrations/2026-12-16_mandanten_phase_a.sql` (Betriebe, Schlüssel, Regeln) und `…_phase_c.sql` (offenen Zugang geschlossen). Sicherung vor dem Umbau liegt lokal in `backups/2026-12-16-vor-mandanten/`.

## Wartet auf Freigabe

- **Branch `plan-gate`:** Teammitglieder einladen erst ab Pro-Plan. Braucht zuerst die Migration `migrations/2026-12-16_betrieb_plan.sql` (Spalte `betrieb.plan`, Standard `basis`, Rangfolge basis < pro < business). Erst danach App und Funktion veröffentlichen – die App fragt die Spalte beim Login ab. Plannamen sind angenommen, die Website nennt noch keine.

## Offen

- Eigener Mailversand (SMTP): Der Supabase-Standard schickt nur an Mitglieder der Supabase-Organisation. Dazu deutsche Einladungsmail im Bildad-Stil.
- Anthropic-Key für den Rechnungsscanner liegt noch im Browser → Server-Funktion.
- Rollenrechte: Mitarbeiter dürfen bisher alles außer Einladen.
- Wechsel zwischen mehreren Betrieben in der App (Datenmodell kann es, Oberfläche fehlt).
- Admin-Ansicht zum Anlegen von Betrieben und Ändern des Plans.
- Vercel-GitHub-Integration freischalten, dann automatisch veröffentlichen.
- CD-Manual-Rest: Schrift ist entschieden (DM Sans, v1.1). Seit 19.12. erledigt: keine Großbuchstaben-Labels (App + Landingpage), Wareneinsatz-Ampel ohne Rot (Warnung = `caution`, „Kritisch“ als gefülltes Badge). Radien in der App auf die Tokenstufen 6/8/10/14/16/999 gebracht (Buttons, Eingaben, Suche 10; Karten, Dialoge, Kacheln 16; Rest nach nächster Stufe). Schriftgrößen unter 14 px bleiben bewusst (kompakte Arbeitsansicht, Martin 19.12.). Abstände nicht angefasst.

## Kleine Regeln aus der Arbeit

- Blätterpfeile stehen immer an fester Stelle (Karteikarte oben verankert, feste Höhe).
- „Heute zu erledigen“ sind Chips: „Erledigt“ und „Morgen erinnern“ blenden bis Mitternacht aus, synchronisiert über `settings.today_snooze`.
- Vorlagen liegen in `settings.templates`, nicht mehr nur im Browser.
- Schemaänderungen an der Live-Datenbank nur mit ausdrücklicher Freigabe; vorher Sicherung.

## Website / Preisseite (16.12.2026)

- Website-Quellen aus dem Checkout `docs/bildad-website-betrieb` hier übernommen: `website/`, Betriebsdoku unter `docs/bildad-website-und-betrieb.md`.
- Preisseite: HACCP-Temperaturkontrollen ab Pro und in Multistore; Espresso-Überschrift bleibt. Wartelistenpreis vorausgewählt, Tarifvorteile und FAQ ergänzt, reguläre Monats-/Jahrespreise weiter vergleichbar.
- Die Zuordnung von HACCP zu Pro ist zunächst auf der Website umgesetzt; keine technische Tarifbeschränkung der App hinzugefügt.
- Landingpage separat als Vercel-Projekt `bildad-landing` veröffentlichen. Niemals die App-Konfiguration im Repo-Root dafür verwenden. `website/auth-mails/` und `website/supabase/` nicht veröffentlichen.
- Überarbeitung live auf `https://getbildad.com/preise` veröffentlicht und geprüft (Vercel-Deployment `dpl_BdwVQadQC4z7ixjMErSRFqEevj6X`).

## Website-Umbau zum Werbestart (16.12.2026)

- Website-Dokuzweig einschließlich Admin-Dashboard nach `main` übernommen. Aktuelle Quelle liegt in `website/`.
- Live: echte App-Galerie mit Beispieldaten, Einstieg mit drei Rechnungen und vorhandenen Rezepten, tägliche Freischaltungen, einstufiges Wartelistenformular, Herkunft/FAQ und Linkvorschau. Espresso-Beispiel bleibt.
- Kampagnenfelder nach Freigabe und RLS-geschützter Sicherung ergänzt. Kampagnenauswertung im bestehenden Admin-Dashboard. Funktionen aktualisiert; App-Zugriffsregeln unverändert.
- Details, Prüfungen und sicherer Deploy-Ablauf in `docs/bildad-website-und-betrieb.md`; Deploy-Paket über `scripts/prepare-website-deploy.py` erstellen.

## Stripe-Abos (16.12.2026, Sandbox „Simple Sandwich Hamburg GmbH Sandbox“)

- Produkte `bildad_basic`, `bildad_pro` (Staffelpreis: Menge = Standorte, ab dem 2. Standort Zusatzpreis). Preise per `lookup_key`: `bildad_{basic|pro}_{month|year}` regulär, `bildad_{basic|pro}_wl_month` Warteliste. Zwei Kundenportal-Konfigurationen, erkannt an `metadata.preisliste` (`regulaer`/`warteliste`).
- `betrieb`: `plan` (basic/pro/multistore), `standorte`, `preisliste` (Standard `warteliste`), `abo_status` (Stripe-Status; NULL = ohne Abo freigeschaltet, Standard `offen` = muss zahlen), `stripe_customer_id`, `stripe_subscription_id`. Schreibt nur der Webhook.
- Edge Functions: `stripe-checkout` (nur Inhaber), `stripe-portal`, `stripe-webhook` (ohne JWT, Stripe-Signatur; holt das Abo immer frisch). Secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- App: ohne aktives Abo Tarifauswahl statt App; ⚙ → „Abo & Rechnungen“. Stripe Tax aktiv (DE, netto + 19 %).
- Offen: Live-Modus (Produkte/Portale/Webhook/Tax im Live-Konto neu anlegen, Live-Secrets), USt-IdNr. + Fußzeile auf Rechnungen (Dashboard), E-Rechnung (XRechnung/ZUGFeRD), SEPA im Dashboard freischalten, Testkauf mit Testbetrieb.
