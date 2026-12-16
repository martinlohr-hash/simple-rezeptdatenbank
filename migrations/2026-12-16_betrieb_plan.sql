-- Bildad · Plan je Betrieb (16.12.2026)
-- Rangfolge basis < pro < business. Ändern nur per SQL/Admin (betrieb hat für Nutzer nur eine Lese-Regel).
-- Teammitglieder einladen: ab pro (Prüfung in Edge Function bildad-einladen + Anzeige in der App).
alter table public.betrieb add column plan text not null default 'basis' check (plan in ('basis','pro','business'));
