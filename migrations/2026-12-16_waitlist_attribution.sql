-- Kampagnenherkunft für Wartelisten-Anmeldungen. Vor Ausführung Freigabe und Sicherung.
-- Nur neue optionale Felder; bestehende Einträge und Einwilligungen bleiben erhalten.
BEGIN;
ALTER TABLE bildad.waitlist
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text;
COMMENT ON COLUMN bildad.waitlist.utm_source IS 'Kampagnenquelle beim Eintrag; ohne Tracking-Cookies';
COMMENT ON COLUMN bildad.waitlist.utm_medium IS 'Kampagnenmedium beim Eintrag';
COMMENT ON COLUMN bildad.waitlist.utm_campaign IS 'Kampagnenname beim Eintrag';
COMMIT;
-- Auswertung ohne E-Mail-Adressen oder personenbezogene Einzelansichten:
-- SELECT coalesce(utm_source, 'direkt / unbekannt') AS quelle,
--        utm_medium, utm_campaign, count(*) AS anmeldungen,
--        count(*) FILTER (WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL) AS bestaetigt
-- FROM bildad.waitlist GROUP BY 1, 2, 3 ORDER BY anmeldungen DESC;
