# Rezeptkategorien

Stand: 17.12.2026.

- Neue Rezepte und neue Betriebe erhalten die Auswahl Vorspeisen, Hauptspeisen, Beilagen, Dessert, Heißgetränke und Kaltgetränke. Bei neuen Rezepten ist Hauptspeisen vorausgewählt.
- Bestehende Kategorien werden weder migriert noch umbenannt. Beim Bearbeiten bleibt auch ein alter Wert (z. B. Sandwich, Getränke oder Catering) auswählbar. Rezepte ohne Kategorie werden beim Öffnen nicht automatisch zu Hauptspeisen.
- Eigene Kategorien: Rezepte → Kategorien verwalten, direkt im Rezepteditor oder Einstellungen → Rezeptkategorien. Für alle Nutzer verfügbar, gemeinsam innerhalb eines Betriebs.
- Speichern in der bestehenden mandantengeschützten Tabelle `settings`, Zeile `recipe_categories`, JSON `{list:[{id,name,archived?}],revision}`. Keine Schema-, Rechte- oder Rezeptänderung zur Einführung erforderlich. Kein automatisches Schreiben beim Laden.
- Stabile interne Schlüssel in `recipes.kategorie`: Umbenennen ändert nur den Anzeigenamen. Entfernen ist für verwendete Kategorien gesperrt, einschließlich archivierter Rezepte. Entfernte Einträge bleiben intern erhalten, damit historische Zuordnungen lesbar bleiben.
- Cloud-Daten werden vor Änderungen geladen. Schreibfehler lassen den bisherigen Stand erhalten; veraltete Änderungen werden durch Vergleich des vorherigen JSON-Stands abgefangen. Lokaler Cache je Betrieb; Abmeldung/Betriebswechsel nutzt die bestehende Speicherbereinigung.
- Regression: `node --test scripts/test-recipe-categories.cjs`. Zusätzlich isolierte Browserprüfungen mit Beispieldaten: neue Standards, eigene Kategorie anlegen/zuweisen/umbenennen/entfernen, Duplikate, Schutz verwendeter Kategorien, mobile Darstellung und JavaScript. Isolierter Sync-Test: keine Schreibzugriffe beim Laden, getrennte Betriebe, Lade-/Schreibfehler und konkurrierende Erst-/Folgeschreibvorgänge.
