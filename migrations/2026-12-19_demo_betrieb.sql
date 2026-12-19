-- Bildad · Demo-Betriebe für Outreach (19.12.2026)
-- Ein Demo-Betrieb gehört genau einem Interessenten (slug), läuft zeitlich begrenzt und wird nur von der
-- Edge Function bildad-demo-seed (Service-Key) angelegt. demo_slug IS NOT NULL = Demo; demo_bis = Ablauf.
alter table public.betrieb
  add column demo_slug text unique,
  add column demo_bis timestamptz;
