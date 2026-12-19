-- Bildad · Demo läuft ab → Tarifwahl (19.12.2026)
-- Täglich 03:00 UTC: abgelaufene Demos ohne Stripe-Abo bekommen abo_status 'offen'. Die App zeigt dann
-- „Deine Demo ist abgelaufen“ (Konto anlegen) und danach die Tarifwahl. Daten bleiben erhalten.
-- Löschen nicht gekaufter Demos nach 30 weiteren Tagen ist noch nicht automatisiert (19 Tabellen, keine Cascades).
create extension if not exists pg_cron;
select cron.schedule('demo-ablauf', '0 3 * * *', $$
  update public.betrieb set abo_status = 'offen'
  where demo_slug is not null and demo_bis < now() and abo_status is null and stripe_subscription_id is null
$$);
