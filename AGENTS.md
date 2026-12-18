
## Bildad: Website, Warteliste, Mail, Preise

Alles zu getbildad.com (Vercel), Warteliste (Supabase `bildad.waitlist`, Edge Function `bildad-waitlist`), Mailversand über Google Workspace, Auth-URLs, Auth-Mailvorlagen, Admin-Dashboard /admin (Edge Function `bildad-admin`), Preisen und der Marken-Pflichtzeile steht in `docs/bildad-website-und-betrieb.md`. Die live ausgelieferte Website liegt in `website/`.

- Pflichtzeile, wo die Firma genannt wird: „Bildad ist eine Marke der Simple Sandwich Hamburg GmbH“.
- Keine Secrets ins Repo. Supabase-Projekt `edtstcwavqaekjsyhtbv` ist auch die operative DB von Simple Sandwich: vorsichtig mit Schemaänderungen.

## App-Veröffentlichung: verbindlicher Ablauf

- Die App `app.getbildad.com` und die Marketing-Website `getbildad.com` sind getrennte Vercel-Projekte. Ein Website-Branch darf niemals die App veröffentlichen.
- App ausschließlich aus sauberem `main`, identisch mit frisch abgerufenem `origin/main`, veröffentlichen. Keine Produktion aus Feature-Branches, Desktop-Kopien oder temporären Paketen per direktem `vercel deploy --prod`.
- Dafür ausschließlich `python3 scripts/deploy-app.py` verwenden. Der Ablauf prüft Git-Stand, Regressionstests und vorhandene Funktionen; veröffentlicht Commit-ID und HTML-Prüfsumme unter `/release.json` und prüft das tatsächlich ausgelieferte Ergebnis.
- Hat Live keinen Versionsnachweis oder enthält zusätzliche, noch nicht in main enthaltene Änderungen: erst Live sichern und Änderungen zusammenführen. `--expect-live-sha256` darf nur den konkret gesicherten und abgeglichenen Live-Stand bestätigen; nie unbekannte Änderungen damit übergehen.
- Marketing-Website weiter über `scripts/prepare-website-deploy.py` und ausschließlich das Projekt `bildad-landing` veröffentlichen.
