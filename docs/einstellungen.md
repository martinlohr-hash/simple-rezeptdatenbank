# Einstellungen

Stand: 17.12.2026.

## Oberfläche

Vollflächiger nativer Dialog in der obersten Browser-Ebene, über `document.body` gerendert. Hintergrund inaktiv; Scrollen nur in der Einstellungsansicht. X oben rechts und Escape schließen, Tastaturfokus bleibt im Dialog und kehrt danach zurück. Gleichwertige Bereiche: Betrieb, Plan, Globale Variablen, Preis-Aktualität, Rezeptkategorien, Konto & Team und Datensicherung. Mobil eine Spalte, am Rechner zwei Spalten. Vorhandene Funktionen bleiben erhalten.

## Betrieb und Plan

- `bildad-betrieb` (JWT an) liest das Profil des serverseitig bestimmten aktiven Betriebs; nur Inhaber dürfen speichern. Ein vom Client abweichender Betrieb wird abgewiesen. Name in `betrieb.name`, Adresse und Kontakt-E-Mail in `settings.business_profile`. Beides wird gemeinsam in einer Transaktion gespeichert. Keine Schema- oder Rechteänderung und keine Änderung von Stripe-/Planfeldern.
- Keine vorhandenen Kontaktdaten werden geraten oder automatisch überschrieben. Nach Speichern des Namens aktualisiert sich auch die Kontodarstellung.
- Der bestehende Endpoint `stripe-portal` erzeugt bereits den persönlichen Stripe-Verwaltungslink. Er wurde in den eigenen Bereich „Plan“ übernommen: Plan/Standorte, Zahlungsart, Rechnungen, Kündigung. Kein TODO-Link erforderlich. Keine Änderungen am Stripe-Backend oder an Preisen/Abos.

## Globale Variablen

- Delivery-Gebühr verwendet weiterhin den bisherigen Schlüssel `deliveryRate`; der Deckungsbeitrag pro Hauptgericht weiterhin `targetDB`.
- Ideal ist `targetWePct` (Zielmarke und Preisempfehlung), Warnung `warningWePct`, Alarm `alarmWePct`. Ampel grün bis einschließlich Warnung, orange oberhalb Warnung bis einschließlich Alarm, rot oberhalb Alarm. Es gilt `0 ≤ Ideal ≤ Warnung ≤ Alarm ≤ 100`.
- Ohne neue Schwellen gelten wie bisher Warnung = altes Ziel und Alarm = altes Ziel + 10 Prozentpunkte. Bestehende Bewertungen ändern sich durch das Update nicht. Neue Werte werden erst nach ausdrücklichem Speichern wirksam.
- Gemeinsames Speichern in der bisherigen `settings.global`-Zeile. Vorherigen Stand lesen, unbekannte/HACCP-Schlüssel erhalten, Änderungen über Vergleich des JSON-Stands gegen konkurrierendes Überschreiben absichern. Schreibzugriffe innerhalb eines Geräts laufen nacheinander. Fehler lassen die bisherigen globalen Werte erhalten. Der bestehende lokale Modus bleibt verfügbar.
- Preis-Aktualität behält die bisherigen Felder und die individuellen Artikelwerte. Rezeptkategorien, Teams und Datensicherung bleiben vollständig nutzbar.

## Prüfung

`node --test scripts/test-settings.cjs scripts/test-business-profile.mjs` prüft alte/neue Ampelgrenzen, Validierung, Delivery-Kalkulation, Erhalt anderer Einstellungen, Schreibfehler und konkurrierende Änderungen sowie Betriebsrechte und Transaktions-Rollback. Isolierte Browserprüfungen decken Vollbild/oberste Ebene, Fokus, Escape/X, alle Bereiche, Formulare, Desktop/390/320 px sowie Betriebsprofil-Aufrufe und Stripe-Weiterleitung mit Testantworten ab. Die echte Profil-SQL-Abfrage wurde mit EXPLAIN (ohne Ausführung) geprüft. Keine echten Betriebsprofile, Pläne oder Abrechnungsdaten wurden zum Test verändert.
