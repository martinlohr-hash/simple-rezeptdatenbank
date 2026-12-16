-- Bildad · Edge Functions (Service-Key) dürfen betrieb/mitglied lesen und schreiben (16.12.2026)
-- Fehlte seit Mandanten Phase A → bildad-einladen und stripe-checkout liefen in „permission denied“ (403).
grant select, insert, update on public.betrieb, public.mitglied to service_role;
