-- Bildad · öffentliche Probe-Demo (19.12.2026)
-- Besucher von getbildad.com starten per Knopf eine eigene Demo (Betrieb mit demo_slug 'probe-…', 3 Tage, ohne E-Mail).
-- 1) Tabelle für das Limit je IP (nur die Edge Function bildad-demo-probe schreibt, per direkter DB-Verbindung)
create table if not exists bildad.demo_probe_start (
  id bigserial primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists demo_probe_start_ip on bildad.demo_probe_start (ip_hash, created_at);
alter table bildad.demo_probe_start enable row level security;

-- 2) Aufräumen: abgelaufene, nicht übernommene Probe-Demos samt Konto löschen (keine Cascades, deshalb mehrere Durchgänge)
create or replace function public.demo_probe_aufraeumen() returns integer
language plpgsql security definer set search_path = public as $$
declare
  ids uuid[]; uids uuid[]; t text; pass int; n int;
begin
  select coalesce(array_agg(id), '{}') into ids from public.betrieb
   where demo_slug like 'probe-%' and demo_bis < now() and stripe_customer_id is null;
  -- übernommene Demos (eigene E-Mail statt demo-…@getbildad.com) bleiben
  select coalesce(array_agg(b.id), '{}') into ids from public.betrieb b
   where b.id = any(ids) and not exists (select 1 from public.mitglied m where m.betrieb_id = b.id and m.email !~* '^demo-.+@getbildad\.com$');
  n := coalesce(array_length(ids, 1), 0);
  if n = 0 then return 0; end if;
  select coalesce(array_agg(user_id), '{}') into uids from public.mitglied where betrieb_id = any(ids);
  for pass in 1..4 loop
    for t in select c.table_name from information_schema.columns c
             join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
             where c.table_schema = 'public' and c.column_name = 'betrieb_id' and c.table_name <> 'mitglied' loop
      begin execute format('delete from public.%I where betrieb_id = any($1)', t) using ids;
      exception when others then null; end;
    end loop;
  end loop;
  delete from public.mitglied where betrieb_id = any(ids);
  delete from public.betrieb where id = any(ids);
  delete from auth.users where id = any(uids);
  delete from bildad.demo_probe_start where created_at < now() - interval '2 days';
  return n;
end $$;
revoke all on function public.demo_probe_aufraeumen() from public, anon, authenticated;
select cron.schedule('demo-probe-aufraeumen', '30 3 * * *', $$ select public.demo_probe_aufraeumen() $$);
