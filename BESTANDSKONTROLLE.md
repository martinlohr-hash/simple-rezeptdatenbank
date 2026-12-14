# Modul Bestandskontrolle – Plan (Stand 14.12.2026)

Quelle: externes Konzept „Bestandskontrolle“ (Inventur, Spotchecks, dynamische Spotchecks, Handy-Zählmodus, Lagerorte, Soll/Ist).
Lightspeed-Vollanbindung ist **geparkt** (Martin, 14.12.). Der Plan ist so geschnitten, dass alles ohne sie funktioniert
und Lightspeed später nur die Verkaufszahlen automatisch liefert.

## Ausgangslage (geprüft 14.12.)

- Tabellen: `bestand_artikel` (3 aktive Pilotartikel: Bauernbaguette, 2× Frikadellen), `bestand_bewegung`
  (typ inventur/eingang/ausschuss/verkauf), View `bestand_aktuell` (Soll = letzte Inventur + Eingang − Verbrauch − Bruch),
  `verkauf` (16 Zeilen Lightspeed + 1 Catering, nur Meatball, 03.–12.12.), `rezept_verbrauch` (R015/R015U → 3 Artikel).
- **Problem Datenquelle:** `rezept_verbrauch` dupliziert `recipes.zutaten`. Soll-Verbrauch muss künftig aus den
  Rezept-Zutaten abgeleitet werden (inkl. Vorprodukt-Auflösung) – eine Quelle, keine zweite Pflege.
- **Grenze ohne Lightspeed:** Soll-Verbrauch = verkaufte Stück × Rezeptmenge. Ohne Verkaufszahlen gibt es nur den
  Ist-Verbrauch (Zählung + Eingang − Bruch), aber keinen Vergleich mit dem Rezept.

## Was ich übernehme – und was nicht

Übernehmen: drei Zählarten (Inventur, Spotcheck, Empfehlung), Blindzählung, Lagerorte mit Laufweg-Reihenfolge,
Gebinde + angebrochene Menge, „0“ ≠ „nicht gezählt“, Nachzählen bei Abweichung über Toleranz, Zwischenspeichern,
Sortierung der Auswertung nach € statt %, Differenz bleibt historisch erhalten, neue Zählung = neuer Ausgangspunkt,
Pilot mit ~10 Artikeln, Ziel ≤ 2 Minuten pro Schicht, Empfehlung ≠ automatische Aktivierung.

Später / nicht jetzt:
- 9 Unterseiten unter Bestand → Start mit 4 Ansichten: **Übersicht · Zählen · Spotchecks · Auswertung** (+ Einstellungen im Modul)
- „Verantwortlich“, Rollen → braucht Supabase Auth (Etappe 4)
- Offline-Erfassung mit Sync, Fotos, QR-Codes, mehrere Personen parallel → nach dem Pilot
- Personalessen/Gratis/Reklamation als eigene Abgangsarten → Start mit Bruch/Verderb + Freitext-Grund

## Etappen

| # | Inhalt | Ergebnis |
|---|---|---|
| B1 | **Fundament.** `bestand_artikel` erweitern: Lagerorte (mehrere), Zähleinheit + Gebindegröße, angebrochen erlaubt, Toleranz % und €, Mindestbestand, Zählintervall, für Spotchecks freigegeben. Tabelle `lagerorte` (Name, Reihenfolge). Soll-Verbrauch aus `recipes.zutaten` statt `rezept_verbrauch`. Zählungen als Sitzung (`zaehlung`: Art, Start/Ende, Status) + Positionen. | saubere Rechenbasis |
| B2 ✅ | **Handy-Zählmodus** (Lagerorte umgesetzt 14.12., s. u.) (eigene Vollbild-Ansicht wie `#temp`): nach Lagerort sortiert, große Felder, Packungen ± und Anbruch, automatische Umrechnung, blind, Plausibilitätsprüfung → „bitte noch einmal zählen“ (Sollwert bleibt verborgen), Zwischenspeichern + Fortsetzen, „nicht vorhanden“ ≠ „übersprungen“. | Zählen in < 2 Min |
| B3 ✅ | **Inventurpläne** (umgesetzt 14.12., s. u.) (mehrere, je Warengruppe/Artikelauswahl: Intervall, Wochentag, vor Öffnung/nach Ladenschluss) → Aufgabe im Dashboard „Heute“ wie HACCP. | regelmäßige Zählung |
| B4 ✅ | **Spotchecks** (umgesetzt 14.12., s. u.) (Artikel, Start, Dauer, Frequenz Öffnungstage, Toleranz) → tägliche Aufgabe, endet automatisch, Abschlussbericht. Auswertung Ist-Verbrauch/Tag; Soll/Ist + € sobald Verkaufszahlen da sind. | gezielte Prüfung |
| B5 ✅ | **Empfehlungen** (umgesetzt 14.12., s. u.) (Differenz > Toleranz, ungeklärter Verlust > X €, negativer Soll, wiederholte Korrekturen, neuer Lieferant/Rezeptänderung, lange nicht gezählt) + gewichtete Zufallsstichprobe (Cycle Counting, Wert × Umschlag). Nur Vorschlag, Start per Klick. | Auffälligkeiten finden |
| B6 ✅ | **Auswertung** (umgesetzt 14.12., s. u.) „Ungeklärter Warenverbrauch“ (Soll/Ist/Differenz/€, nach € sortiert), Rezept „laut Kalkulation vs. tatsächlich“. Formulierungen ohne Schuldzuweisung („prüfe Portionierung, Schnittverlust, Bruch, Rezeptur“). | Kostenkontrolle |

## Entscheidungen vor B1 (erledigt 14.12.: 1 = abends eintippen, 2 = eigene Lagerorte in der App, 3–5 offen gelassen – Vorprodukte/Pilotartikel/Kürzel bei Bedarf)

1. **Verkaufszahlen ohne Lightspeed:** (a) bei Spotchecks abends die verkaufte Stückzahl der betroffenen Sandwiches
   mit eintippen (1 Zahl pro Produkt), oder (b) bis Lightspeed nur Ist-Verbrauch zeigen.
2. **Lagerorte:** Vorschlag aus dem Konzept (Küchen-Kühlschrank, Saladette, Tiefkühlung, Service-Kühlschrank,
   Trockenlager, Verpackungslager) oder an die HACCP-Geräte angelehnt (TK, Küche, Service, Saladette)?
3. **Vorprodukte:** Zählt ihr fertige Vorprodukte (z. B. Coleslaw-VP) als eigenen Bestand? Vorschlag Pilot: ja, als
   eigener Artikel; „Produktion buchen“ (Rohware → VP) kommt erst, wenn Weißkohl & Co. selbst in die Inventur sollen.
4. **Pilotartikel bestätigen:** Pastrami, Mortadella, Sandwichbrot, Bauernbaguette, Frikadellen, Burrata, Mozzarella,
   Cheddar, Butter, Fritz Kola/Limo.
5. **Wer zählt:** bis zu Logins ein gemeinsamer Zugang; Zählungen werden mit Kürzel gespeichert (wie HACCP).

## Technische Leitplanken (aus dieser Sitzung gelernt)

- Eine Datenquelle pro Angabe; nichts lokal ersetzen, immer zusammenführen.
- Hooks nie hinter frühen `return`s; neue Spalten immer auch in Migrations-SQL (⚙ → Erweitert) + `simple-kalkulation-schema.sql`.
- Vor Datenänderungen per SQL: Backup (Datei in `backups/` oder Backup-Tabelle mit RLS ohne anon-Zugriff).
- Nach jeder Änderung: Babel-Parse-Check, committen + pushen (Martin will das ohne Rückfrage).

## Umgesetzt: B4 Spotchecks (14.12.2026)

Entscheidungen Martin: Verkaufszahlen werden beim Zählen abends mit eingetippt (Lightspeed-Zahl hat Vorrang); erst nur Spotcheck, Empfehlungen (B5) später.

- Tabelle `spotcheck` (Artikel, Start, Tage, Toleranz %, Status aktiv/abgebrochen; Ende und „läuft/abgeschlossen“ werden aus Start + Tage abgeleitet).
- Zählung = normale Inventur-Buchung in `bestand_bewegung` mit `spotcheck_id`, Datum = Folgetag (nach Ladenschluss). Keine zweite Zähltabelle.
- View `rezept_artikel_verbrauch`: Soll-Menge je Rezept aus `recipes.zutaten` (direkte Verwendung, inkl. Schwund, kos_mult); Altbestand der 3 Pilotartikel weiter aus `rezept_verbrauch` (Sondereinheiten Dose/Packung) – Ablösung mit B1.
- View `verkauf_effektiv`: Handeintrag zählt nur ohne Lightspeed-Zeile für Tag + Rezept. `bestand_aktuell` rechnet damit.
- Neue Spotcheck-Artikel werden in `bestand_artikel` mit Zähleinheit = Artikeleinheit (kg/l/Stk) angelegt.
- Blind: Während ein Spotcheck läuft, zeigt die Bestand-Karte keinen Sollwert. Weicht die Zählung über die Toleranz ab, kommt „bitte noch einmal zählen“ ohne Sollwert; die zweite Zählung wird gespeichert (Notiz „nachgezählt“).
- Aufgabe im Dashboard „Heute“ an Öffnungstagen (HACCP-Zeitplan), ab 16 Uhr orange; Klick öffnet die Zählmaske.
- Bericht/Zwischenstand: je Zeitraum zwischen zwei Zählungen Verkauft, Soll, Ist (= vorher + Eingang − Bruch − nachher), Differenz in Menge, % und €; Fazit ohne Schuldzuweisung; nicht gezählte Öffnungstage werden genannt.
- Grenzen: Vorprodukte werden nicht in Rohware aufgelöst (wer Weißkohl zählt, sieht keinen Soll aus Pastrami); € nur, wenn Zähleinheit = Artikeleinheit.

## Umgesetzt: B5 Spotcheck-Vorschläge (14.12.2026)

`spotcheckSuggestions()` (eine Funktion für Bestand-Tab und Dashboard „Heute“), nur Vorschläge – Start per Klick, Formular vorbelegt mit Grund.

| Signal | Regel | Stufe |
|---|---|---|
| Abweichung | letzte zwei Zählungen: Ist vs. Soll > 10 % (`stockIntervals`, dieselbe Rechnung wie der Bericht) | Mehrverbrauch rot, Minderverbrauch orange |
| Negativer Bestand | `soll_bestand` < 0 | rot (in „Heute“ nicht doppelt, dort gibt es schon „Nachzählen“) |
| Wiederholte Korrekturen | ≥ 2 Zählungen mit „nachgezählt/korrigiert“ in 30 Tagen | orange |
| Lange nicht gezählt | > 21 Tage oder nie | grau |
| Stichprobe der Woche | gewichteter Zufall nach Warenwert/Woche (`recipes.anzahl` × Rezeptmenge × Preis), Top 15, ≥ 5 €/Woche, kein Spotcheck in 8 Wochen; stabil pro Kalenderwoche | grau |

„Nicht jetzt“ blendet einen Artikel 14 Tage aus (Tabelle `spotcheck_ignoriert`, geräteübergreifend). Artikel mit laufendem/geplantem Spotcheck werden nie vorgeschlagen.
„Heute“: rot/orange einzeln, graue als eine Sammelzeile.

Noch nicht: „neuer Lieferant / Rezept geändert“ (braucht Rezeptversionen 3.6 bzw. Lieferantenhistorie).

## Umgesetzt: B3 Inventurpläne (14.12.2026)

- Tabelle `inventurplan`: Name, Artikel (`[]` = alle aktiven Bestandsartikel), Rhythmus jede Woche / alle 2 Wochen (Anker = Anlagetag) / monatlich (erster gewählter Wochentag), Wochentag, vor Öffnung oder nach Ladenschluss, Toleranz. Löschen = `aktiv=false`.
- Termin erledigt, wenn jeder Artikel eine Inventur mit Stichtag ≥ Stichtag des Termins hat (Spotcheck-Zählungen zählen mit). Offen bleibt ein Termin 14 Tage, danach verfällt er still.
- „Heute“: überfällig rot, heute fällig orange („nach Ladenschluss“ erst ab 16 Uhr, vorher grau); Klick öffnet die Zählmaske.
- Zählmaske: alle Artikel des Plans, blind, „0“-Knopf, Zwischenspeichern (gespeicherte bleiben ✓ und können ersetzt werden), Nachzählen bei Abweichung über Toleranz, Buchung `quelle='inventurplan'`.
- Artikel, die noch nicht im Bestand sind, werden beim Speichern des Plans angelegt (`ensureBestandArtikel`, gemeinsam mit Spotchecks).
- Sortierung vorerst alphabetisch – Laufweg nach Lagerort kommt mit B2.

## Umgesetzt: B2 Lagerorte (14.12.2026)

Martin: Lagerorte in der App pflegbar; Start: Tresen, Servicekühlschrank, Küchenkühlschrank, TK Schrank, Küche, Getränkelager (LO1–LO6).

- Tabelle `lagerort` (Name, Reihenfolge = Laufweg, aktiv), Zuordnung `bestand_artikel.lagerorte` (ID-Liste), Aufteilung je Ort in `bestand_bewegung.aufteilung`.
- Bestand → „📍 Lagerorte“: umbenennen, ↑/↓, entfernen (aktiv=false), hinzufügen; Matrix „Welcher Artikel liegt wo?“.
- Inventur-Zählmaske nach Lagerort gruppiert (fixierte Ortsüberschrift), Artikel an mehreren Orten erscheinen an jedem Ort und werden summiert; gespeichert wird ein Artikel erst, wenn alle seine Orte ausgefüllt sind. Ohne Ort → Abschnitt „Ohne Lagerort“ am Ende.
- Entwurf der Eingaben bleibt pro Plan + Stichtag auf dem Gerät (localStorage `simple_count_<plan>_<stichtag>`), auch nach Schließen.
- Spotcheck-Zählung: bei mehreren Orten ein Feld je Ort + Summe.
- Noch nicht: Gebinde ± / Anbruch-Eingabe, eigener Vollbild-Modus (die Zählmaske ist am Handy ein Blatt mit 94 % Höhe).

## Umgesetzt: B6 Auswertung „Ungeklärter Warenverbrauch“ (14.12.2026)

- Bestand → „📊 Auswertung“: je Bestandsartikel Verkauft, Soll, Ist, Differenz (Menge, %), € für 14/30/90 Tage; sortiert nach |€|, dann |%|. Zeile aufklappbar → einzelne Zeiträume zwischen Zählungen.
- Kacheln: Mehrverbrauch €, Minderverbrauch €, gebuchter Bruch € (bekannt, nicht ungeklärt).
- `stockLossReport()` nutzt `stockIntervals()` – identisch mit Spotcheck-Bericht und Vorschlägen. Zeitraum zählt, wenn das Intervallende im Zeitraum liegt; 60 Tage Vorlauf für die Ausgangszählung.
- `ppuForCount()`: € nur, wenn Zähleinheit = Artikeleinheit (St/Stück/Stk gleichgesetzt – vorher fehlte dadurch der €-Wert beim Baguette). Dose/Packung → kein € (kommt mit B1 bzw. Gebinde-Umrechnung).
- Test mit echten Daten 14.12.: Baguette +5,4 % (≈ 1,51 €), Frikadellen +0,4 %.
- Noch nicht: „Rezept laut Kalkulation vs. tatsächlich“ (tatsächlicher Wareneinsatz je Rezept) – sinnvoll, sobald mehrere Zutaten eines Rezepts gezählt werden.

## Umgesetzt: B1 Rest – eine Quelle für den Soll-Verbrauch (14.12.2026)

- `bestand_artikel.faktor` (Artikel-Basiseinheit je Zähleinheit: Sica-Dose = 2,65 kg, Frikadellen-Packung = 1 kg) und `auch_artikel` (mitgezählt: AXFRIK01 zählt AXFRIK02 mit).
- View `rezept_artikel_verbrauch` rechnet nur noch aus `recipes.zutaten`: direkte Zutat + eine Ebene Vorprodukt (Sica steckt im Tomatensugo-VP), Schwund, ÷ faktor. Vor dem Umschalten geprüft: alle 6 alten Werte identisch (0,5 / 0,3333 Baguette, 0,1 / 0,08 Frikadellen, 0,0296 Sica).
- `rezept_verbrauch` bleibt als Archiv (Tabellenkommentar), wird nicht mehr gelesen.
- €-Werte jetzt auch für Dose/Packung (`ppuForCount` × faktor). Frikadellen werden mit dem Preis der Mini-Frikadellen bewertet (Mischung) – leicht zu hoch.
- ✅ faktor/auch_artikel/Zähleinheit/Mindestbestand in der App: Bestand → Artikel antippen → „Zählweise“ (`BestandSettings`). Warnung, wenn Einheit/Faktor bei schon gezählten Artikeln geändert wird (alte Zählungen werden mit neuer Einheit gelesen).

## Umgesetzt: Rezept laut Kalkulation vs. tatsächlich (14.12.2026)

- `recipeActualWE()`: je Rezept die gezählten Zutaten (aus `rezept_artikel_verbrauch`) × € je Zähleinheit × (Ist/Soll − 1) auf den kalkulierten Wareneinsatz aufschlagen; nicht gezählte Zutaten bleiben wie kalkuliert. Anzeige mit „Davon gezählt: x % des Wareneinsatzes“.
- Test mit echten Daten: OG Meatball 1,75 € → 1,79 € (18,9 → 19,3 %), 81 % gezählt; Classic Meatball (Uber) 1,39 → 1,42 €.
- Grenze: Die Abweichung eines Artikels gilt für alle Rezepte, die ihn verwenden.
