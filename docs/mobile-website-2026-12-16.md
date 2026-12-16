# Mobile Website · 16.12.2026

## Umsetzung

- Kompakter Header und natives Dialog-Burgermenü auf Start-, Funktions- und Preisseite. Escape, Fokusbindung und Fokusrückgabe; Schließen bei Navigation und Wechsel auf Desktop.
- Neuer Küchen-Hero mit getrennt gesetzter Beispielkalkulation. Zahlen ausdrücklich fiktiv; Betriebskosten erklärt.
- Kürzerer Einstieg, neuer Rezeptabschnitt mit echter App-Ansicht und gekürzte Funktionsbeschreibung.
- Mobil zeigt jeder Einstiegsschritt seine eigene vergrößerbare App-Ansicht. Desktop behält die bestehende Scroll-Präsentation.
- Corporate-Design-Tokens aus dem vorhandenen Bildad-CD-Manual übernommen.

## Bildproduktion

Erstellt mit dem integrierten Imagegen-Tool. Kein Kundenfoto, keine echte Kundenkalkulation. Die App-Bilder stammen unverändert aus dem bestehenden Repository; der Zuschnitt erfolgt responsiv per CSS.

Ausgelieferte neue Motive:
- `website/media/kueche-anrichten-720.webp` (45 KB)
- `website/media/kueche-anrichten-1440.webp` (128 KB)

Finaler Generierungsprompt:

> Use case: photorealistic-natural. Asset type: premium editorial hero photograph for Bildad, a German restaurant recipe-costing product. Create a landscape photograph, 3:2 ratio. A real-feeling small contemporary European restaurant kitchen during prep, close three-quarter view of a chef's hands in a dark forest-green apron finishing a handmade ceramic plate of golden roasted cauliflower, silky white bean puree, fresh herbs and brown butter. The appetizing plated food is the primary subject in lower center, hands enter naturally from upper edge, understated stainless steel kitchen and a warm window blurred in background. Honest working kitchen, not luxury hotel, not staged stock photography. Soft directional daylight, tactile ceramic, rich greens, warm appetizing food, sophisticated documentary photography with subtle grain. Tight intimate composition that also works cropped square on mobile. No text, no numbers, no interface, no logos, no watermark. Do not depict an identifiable face.

## Prüfung

- Browser: 390 × 844 und 320 × 740; kein horizontaler Seitenüberlauf auf der Startseite. Funktions- und Preisseite bei 390 px ohne Seitenüberlauf. Desktop-Einstieg visuell geprüft.
- Menü: öffnen/schließen, Escape, Fokus zurück zum Auslöser, Ankernavigation, Wechsel Funktionen → Preise.
- App-Ansicht vergrößern und schließen.
- Rechner bei 9 EUR/kg: 2,80 EUR Wareneinsatz, 7,20 EUR Deckungsbeitrag.
- Formular ausschließlich über lokalen Mock: Bestätigungszustand erscheint, keine Anmeldung und keine E-Mail im Produktivsystem.
- `node --check` für Navigation, Landingpage und Common-Bundle.
- Acht bestehende Wartelisten-Tests erfolgreich.
- `git diff --check` erfolgreich.

## Build und Veröffentlichung

`python3 scripts/prepare-website-deploy.py` aktualisiert die Assets und erstellt das öffentliche Deploy-Paket. Dieses Paket gehört ausschließlich zum Vercel-Projekt `bildad-landing`; App und Datenbank werden dadurch nicht geändert.
