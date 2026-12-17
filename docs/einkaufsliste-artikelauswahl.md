# Artikelvorschläge in der Einkaufsliste

Stand: 17.12.2026.

- Beim manuellen Hinzufügen erscheinen bis zu sieben aktive Artikel passend zu Name oder Lieferant. Die Vorschläge nutzen die vorhandene Suchlogik einschließlich Umlauttoleranz; Lieferant, Artikelnummer und Gebinde helfen bei gleichnamigen Artikeln.
- Auswahl per Klick/Touch oder Pfeiltasten und Enter übernimmt die genaue Artikel-ID ins Eingabefeld. „+ Hinzufügen“ bzw. erneutes Enter fügt den Eintrag zur Einkaufsliste hinzu. Eine Textänderung hebt die vorherige Auswahl auf.
- Freie Eingaben bleiben möglich. Ohne Auswahl wird nur ein eindeutig identischer Artikelname automatisch zugeordnet; Teiltreffer und doppelte Namen werden nicht blind verknüpft. „Als freien Eintrag übernehmen“ erlaubt ausdrücklich auch einen freien Eintrag mit einem vorhandenen Artikelnamen.
- Keine Änderungen an bestehenden Artikeln oder Einkaufslisten und keine Datenbankmigration. Das vorhandene Listenformat und die geräteübergreifende Speicherung bleiben erhalten.
- Prüfung: `node --test scripts/test-shopping-autocomplete.cjs`; zusätzlich isolierte Browserprüfungen mit Beispieldaten für doppelte Artikelnamen, Lieferanten, Tastatur, freie Eingaben, Auswahlkorrekturen und Touch.
