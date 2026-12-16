
## Bildad: Website, Warteliste, Mail, Preise

Alles zu getbildad.com (Vercel), Warteliste (Supabase `bildad.waitlist`, Edge Function `bildad-waitlist`), Mailversand über Google Workspace, Auth-URLs, Auth-Mailvorlagen, Admin-Dashboard /admin (Edge Function `bildad-admin`), Preisen und der Marken-Pflichtzeile steht in `docs/bildad-website-und-betrieb.md`. Die live ausgelieferte Website liegt in `website/`.

- Pflichtzeile, wo die Firma genannt wird: „Bildad ist eine Marke der Simple Sandwich Hamburg GmbH“.
- Keine Secrets ins Repo. Supabase-Projekt `edtstcwavqaekjsyhtbv` ist auch die operative DB von Simple Sandwich: vorsichtig mit Schemaänderungen.
