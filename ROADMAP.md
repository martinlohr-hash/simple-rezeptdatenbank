# Roadmap Kitchen OS (aus externem Review, 14.12.2026)

Status: ✅ erledigt · 🔨 in Arbeit · ⏸ wartet auf Entscheidung · ○ offen

## Etappe 1 – Datenqualität & korrekte Zahlen

| # | Punkt | Status |
|---|---|---|
| 1.1 | Eine Wareneinsatz-Ampel für alle Ansichten (Ziel aus ⚙, Kritisch = Ziel + 10 Pkt.), Begriffe „Marge“ → „Wareneinsatz“, deutsche Prozentformate | ✅ |
| 1.2 | Dashboard: archivierte Rezepte raus aus „Bester DB“, ignorierte Preisänderungen nicht als Änderung zeigen, Erstpreis (0 → x) als „Erstpreis“ kennzeichnen | ✅ |
| 1.3 | Lieferanten-Sync: einmaliger Upload beim nächsten App-Start (Zeilen mit Passwort/PW/Login werden nicht übertragen), Löschen auch in der DB | ✅ |
| 1.4 | Datenprüfung (`dataChecks`) als Dashboard-Karte: archivierte/fehlende/leere Zutaten, Zutat ohne Preis, Rezept ohne VK, doppelte Lieferanten (außer echte Gebinde-Varianten), Artikel ohne Preisdatum → Status „unbekannt“ im Artikel-Tab. Mobile-Dashboard folgt mit 2.2 | ✅ |
| 1.5 | Rezepte korrigiert: Pastrami + Big J → Coleslaw-VP + Meerrettichsauce-VP, Flat White ohne Becher (wird gespült), A044 archiviert. Backup in `backups/` | ✅ |
| 1.6 | Feld `kanal` (Laden / Nur Lieferdienst); DB Uber = VK netto − Provision (auf Brutto) − Wareneinsatz; Spalte „DB Uber“. Classic (Uber) und OG (Laden) bleiben getrennte Produkte | ✅ |
| 1.7 | Event-Rechner: Wareneinsatz (Verbrauch), Einkauf in ganzen Gebinden und Restwert getrennt; „Noch einkaufen“ = ganze Gebinde. Gebinde je Lieferant bleibt offen (Event nutzt Standardlieferant) | ✅ |
| 1.8 | Anzeige 110 g statt 0,11 kg (`fmtMenge`), Einheiten einheitlich (`unitLabel`), Einheitenwechsel im Editor rechnet die Menge um (vorher Kostenfehler), neue Rezept-Zutaten in g/ml, Sparhinweis rechnet Einheiten korrekt. Alle Rezept- und VP-Mengen < 1 kg/l auf g/ml umgestellt (WE-Abweichung 0,00 €, Backup-Tabelle `backup_zutaten_20261214`) | ✅ |
| 1.9 | HACCP: Eingabehilfe je Gerät (TK z. B. −20,0, Kühlung z. B. 6,0), Erinnerung nur an Öffnungstagen (Di–Sa) ab 11:30, Ruhetage ohne Lücke in der Historie; einstellbar im HACCP-Tab, synct über settings | ✅ |
| 1.10 | Bestand: negativer Soll-Bestand = „Abweichung – bitte nachzählen“ (öffnet direkt Inventur), gleiche Buchungen am selben Tag mit „doppelt?“ markiert | ✅ |

## Etappe 2 – Bedienung

| # | Punkt | Status |
|---|---|---|
| 2.1 | Adresse pro Bereich (`#/rezepte`, `#/haccp` …), Zurück/Vor im Browser, Neuladen bleibt im Bereich, Fenstertitel je Bereich. Direktlinks auf einzelne Rezepte folgen mit dem Rezept-Editor (2.6) | ✅ |
| 2.2 | Dashboard „Heute“: Begrüßung + Datum, Aufgabenliste (Bestand, HACCP, Wareneinsatz, Datenprüfung, Preise) mit Direktsprung, 4 Kennzahlen mit Ziel, Datenprüfung, dann Auswertungen; Aktivität/Sparhinweis unten; „+ Neu“-Menü statt großer Kacheln. Handy: gleiche Aufgabenliste + Datenprüfung | ✅ |
| 2.3 | Globale Suche (⌘K / Strg+K, Suchfeld in Kopfleiste, Lupe am Handy): Rezepte, Artikel, Vorprodukte, Lieferanten, Bereiche + Aktionen (Kalkulation bearbeiten, Preis aktualisieren, auf Einkaufsliste); Umlaute tolerant, Tastatur-Navigation | ✅ |
| 2.4 | Hinweise führen in gefilterte Listen: „Wareneinsatz zu hoch“ (Chip, Aufgabe) → nur kritische Rezepte; Rezept-Kacheln sind Filter; veraltete Preise → gefilterte Artikel. Dashboard-Kennzahlen klickbar: Ø Wareneinsatz → Rezepte über Ziel, Ø DB → Rezepte unter DB-Ziel, DB/Woche → Auswertung, Aktive Artikel → Artikel mit älterem Preis (Handy: Rezepte, Über Soll, Bester DB). Handy-Artikelliste beachtet jetzt den Statusfilter (Chip zum Aufheben) | ✅ |
| 2.5 | Rezepte + Vorprodukte: Suchfeld, Sortierung per Spaltenkopf (gemerkt), fixierter Tabellenkopf (`.tbl-sticky`, overflow:clip), „Output“ → „Ausbeute“ | ✅ |
| 2.6 | Rezept als Vollansicht (`#/rezepte/ID`, `#/rezepte/neu`): links Stammdaten + Zutaten, rechts mitlaufende Live-Kalkulation (WE % mit Status und Abstand zum Ziel, DB Laden/Uber nach Provision, VK für Ziel-WE, Uber-Preisvorschlag, Top-3-Kostentreiber); Kopfzeile mit Zurück/Abbrechen/Speichern bleibt stehen, ⌘S speichert, Zurück-Taste schließt | ✅ |
| 2.7 | Artikel-Dialog „Verwendet in“ (Rezepte/VPs mit Menge, Klick öffnet, Wochenbedarf bei hinterlegten Stückzahlen); Bestand zeigt Lieferant + „Auf Einkaufsliste“ bei leer/nachbestellen | ✅ |
| 2.8 | Allergene: `articles.allergene` (EU-14, Codes A–R; NULL = nicht erfasst, [] = keine), Auswahl im Artikel-Dialog, Vorprodukt-Artikel erben aus Zutaten, Nonfood ausgenommen; Rezept-Seite + Rezepttabelle zeigen abgeleitete Allergene inkl. „unvollständig“; Datenprüfung + Artikelfilter „Allergene fehlen“ | ✅ |
| 2.9 | Handy-Navigation (14.12.): schwebende Glas-Leiste + runder Such-Knopf; Suche unten am Daumen mit Chips (Alle/Rezepte/Artikel/Vorprodukte/Lieferanten/Bereiche), Treffer als Karten über dem Feld; „Mehr“ poppt als Karte aus dem Knopf auf; vom linken Rand zurückwischen mit Momentaufnahme des vorherigen Bildschirms (nur als Home-Bildschirm-App, Safari hat eine eigene Geste). Nebenbei: ⌘K zeigte immer alle Vorprodukte/Bereiche an – behoben | ✅ |

## Etappe 3 – Automatisierung (braucht Verkaufsdaten)

Voraussetzung: Tabelle `verkauf` hat erst 17 Zeilen (nur Meatball-Pilot seit 03.12.). Zuerst Lightspeed-Import für alle Produkte.

- 3.1 Lightspeed-Verkäufe für alle Rezepte importieren
- 3.2 Wirtschaftlichkeit pro Kanal mit echten Stückzahlen
- ✅ 3.3 Lieferanten strukturiert (14.12.): Liefertage, Bestellschluss, Tage vorher, Mindestbestellwert, Bestellweg + Kontakt (Spalten in `suppliers`). Einkaufsliste: je Lieferant „Bestellen bis … · Lieferung …“, Bestellwert vs. Mindestwert, Vorschläge aus dem Bestand (bald leer, Menge bis zur übernächsten Lieferung), Bestelltext kopieren / als E-Mail / WhatsApp. „Heute“: Aufgabe bei Bestellschluss heute
- 3.4 Produktionsplanung aus Absatz + Catering + Bestand (Mengenauflösung aus Event-Rechner wiederverwenden)
- 3.5 Ist- vs. Soll-Verbrauch je Artikel
- ✅ Lieferanten-Karteikarte (14.12.): Overlay über der unscharfen Liste (Handy: Blatt von unten), blättern mit ‹ ›, Pfeiltasten oder seitlichem Wischen (ersetzt Verlaufseintrag, Zurück schließt). `#/lieferanten/<id>`, aus Liste, Suche und Einkaufsliste erreichbar. Kontakt-Knöpfe, Bestellrhythmus mit nächsten 3 Bestellschlüssen, offene Positionen + Bestelltext, Artikel mit Preisalter und Hinweis „bei X günstiger“, abhängige Rezepte mit Anteil am Wareneinsatz, geschätztes Einkaufsvolumen/Woche, letzte Preisänderungen und Wareneingänge. Am Handy Kartenliste statt Tabelle
- ✅ 3.6 Rezeptversionen (14.12.): DB-Trigger sichert den alten Stand bei Änderung an Zutaten/VK/Name/Anzahl/MwSt/Kanal/Brot in `recipe_versions` (Preis-Neuberechnungen zählen nicht). Rezept-Seite → Karte „Verlauf“ mit Änderungen + damaligem Wareneinsatz, „Vorherigen Stand laden“ (erst Speichern übernimmt)

## Etappe 4 – Später / gemeinsam

- ✅ Umzug auf app.getbildad.com (16.12.): Vercel-Projekt `bildad-app`, alte GitHub-Adresse leitet weiter
- ✅ Login + Betriebe (16.12.): Anmelden, Passwort per Einladungsmail selbst setzen, `betrieb`/`mitglied`, alle Daten je Betrieb getrennt, offener Zugang geschlossen. Details in `STAND.md`
- ⏸ Teammitglieder einladen erst ab Pro-Plan (Branch `plan-gate`, wartet auf Migration `betrieb_plan`)
- ○ Eigener Mailversand (SMTP) + deutsche Einladungsmail, Anthropic-Key aus dem Browser, Rollenrechte, Betriebswechsel in der App, Admin-Ansicht für Betriebe/Pläne
- ✅ Design: Bildad-CI (16.12.) – Farben, Logo, Walzeichen, Favicons, Name; Schrift DM Sans selbst gehostet + fast weißer Hintergrund (19.12.); offen: Radien/Abstände
- Küchenmodus iPad (erst klären, wie das bestehende Küchenbuch angebunden wird)
- ⚠️ **Mehrere Standorte (wichtig, vor dem ersten Multistore-Kunden):** Stripe zählt nur `betrieb.standorte`, die App kennt keine Standorte. Offen: (A, empfohlen) ein Betrieb mit Standorten – Kalkulation gemeinsam, HACCP/Bestand/Lagerorte/Inventur/Spotchecks/Einkaufsliste je Standort, Standortauswahl oben, Standorte in ⚙ benennen (max. bezahlte Anzahl) – oder (B) jeder Standort eigener Betrieb. Dazu: Sichtbarkeit je Standort für Mitarbeiter. Bis dahin ggf. Multistore in Tarifauswahl/Portal sperren (Standorte = 1)

## Bewusst nicht übernommen

- Neue Menügruppen ohne Inhalt (Bestellungen, Abschriften, Auswertung …) – Menüpunkte erst, wenn die Funktion existiert
- Mehrfachauswahl/Spaltenkonfiguration für Rezepte – bei ~16 aktiven Rezepten kein Nutzen
- Aus „G – weitere Ergänzungen“ nur Allergene (Martin, 14.12.)
- Drei-Einheiten-Modell vorerst nur als Anzeige (g/ml) – volles Modell erst mit Etappe 3

## Etappe 3a – Bestandskontrolle (vorgezogen, 14.12.)

Plan und offene Entscheidungen: siehe `BESTANDSKONTROLLE.md`. Lightspeed-Vollanbindung (3.1) geparkt.

- ✅ B4 Spotchecks (14.12.): anlegen, tägliche Aufgabe, blinde Zählung mit Nachzählen, Verkäufe abends eintippen, Bericht Soll/Ist/€
- ✅ B5 Spotcheck-Vorschläge (14.12.): Abweichung, negativer Bestand, Korrekturen, lange nicht gezählt, Stichprobe nach Warenwert; „Nicht jetzt“ 14 Tage
- ✅ B3 Inventurpläne (14.12.): wöchentlich/2-wöchentlich/monatlich, Aufgabe in „Heute“, blinde Zählmaske mit Zwischenspeichern + Nachzählen
- ✅ B2 Lagerorte (14.12.): in der App pflegbar, Zählmaske nach Laufweg, mehrere Orte je Artikel summiert, Entwurf bleibt auf dem Gerät
- ✅ B6 Auswertung „Ungeklärter Warenverbrauch“ (14.12.): Soll/Ist/€ je Artikel, 14/30/90 Tage, nach € sortiert
- ✅ B1 Rest (14.12.): Soll-Verbrauch nur noch aus Rezepten (inkl. Vorprodukt-Ebene, Faktor Dose/Packung), rezept_verbrauch archiviert
- ✅ Gebinde beim Zählen (14.12.): „+1 Pck“ und Rechnungen wie 2×16+5
- ✅ Datensicherung (14.12.): Export/Import JSON in ⚙
- ✅ Zählweise in der App (14.12.): Bestand → Artikel antippen → „Zählweise“: Zähleinheit, Umrechnung (1 Dose = x kg), Mindestbestand, mitgezählte Artikel
- ✅ Rezept laut Kalkulation vs. tatsächlich (14.12.): Bestand → Auswertung, je Rezept gezählte Zutaten mit gemessener Abweichung hochgerechnet + Anteil gezählter Wareneinsatz
