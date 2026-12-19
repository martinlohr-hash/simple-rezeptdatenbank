-- Bildad · KI-Nutzung je Betrieb (19.12.2026)
-- Zählt Dokumente, die die Edge Function bildad-ki mit dem Bildad-Schlüssel auslesen lässt (Kontingent je Betrieb).
-- Nur die Function (Service-Key) schreibt und liest; RLS an, keine Policy für Nutzer.
create table public.ki_nutzung (
  id bigint generated always as identity primary key,
  betrieb_id uuid not null references public.betrieb(id),
  task text not null,
  created_at timestamptz not null default now()
);
create index on public.ki_nutzung (betrieb_id, created_at);
alter table public.ki_nutzung enable row level security;
grant select, insert on public.ki_nutzung to service_role;
