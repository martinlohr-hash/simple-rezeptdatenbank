-- Bildad · Feedback aus der App (19.12.2026)
-- Demo-Betriebe werden nach 7 Tagen um Feedback gebeten. Jeder Betrieb sieht und schreibt nur sein eigenes Feedback;
-- gelesen wird es im Supabase-Dashboard (Tabelle app_feedback) oder per Service-Key.
create table public.app_feedback (
  id bigint generated always as identity primary key,
  betrieb_id uuid not null references public.betrieb(id),
  user_id uuid not null default auth.uid(),
  bewertung smallint check (bewertung between 1 and 5),
  text text not null default '',
  created_at timestamptz not null default now()
);
alter table public.app_feedback enable row level security;
create policy app_feedback_eigener_betrieb on public.app_feedback for all to authenticated
  using (betrieb_id = public.aktueller_betrieb()) with check (betrieb_id = public.aktueller_betrieb());
grant select, insert on public.app_feedback to authenticated;
grant select on public.app_feedback to service_role;
