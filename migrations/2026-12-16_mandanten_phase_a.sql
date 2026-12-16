-- Bildad · Mandanten Phase A (16.12.2026)
-- Ergänzend: Betriebe + Mitglieder, betrieb_id in allen App-Tabellen, Schlüssel „Betrieb + ID“,
-- Zugriffsregeln für angemeldete Nutzer. allow_all bleibt bis Phase C → die App merkt davon nichts.
-- Bestehende Daten gehören danach „Simple Sandwich“.

-- ── Betriebe und Mitglieder ─────────────────────────────────────────────────
create table public.betrieb (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
insert into public.betrieb (id, name) values ('5a1e0000-0000-4000-8000-000000000001', 'Simple Sandwich');

create table public.mitglied (
  betrieb_id uuid not null references public.betrieb(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rolle text not null default 'mitarbeiter' check (rolle in ('inhaber','mitarbeiter')),
  email text,
  aktiv boolean not null default true,   -- welcher Betrieb gerade gewählt ist (bei mehreren Mitgliedschaften)
  created_at timestamptz not null default now(),
  primary key (betrieb_id, user_id)
);
alter table public.betrieb enable row level security;
alter table public.mitglied enable row level security;

-- Betrieb des angemeldeten Nutzers (null ohne Login oder ohne Mitgliedschaft)
create or replace function public.aktueller_betrieb() returns uuid
language sql stable security definer set search_path = public as $$
  select betrieb_id from public.mitglied where user_id = auth.uid() order by aktiv desc, created_at limit 1
$$;

-- shortcut: Schreiber ohne Login (Claude-Tasks per Service-Key, anon bis Phase C) landen bei Simple Sandwich;
-- ablösen, sobald ein zweiter Betrieb Importe ohne Login bekommt. Angemeldet ohne Mitgliedschaft → null → Speichern scheitert.
create or replace function public.betrieb_default() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(public.aktueller_betrieb(),
                  case when auth.uid() is null then '5a1e0000-0000-4000-8000-000000000001'::uuid end)
$$;

-- ── betrieb_id in allen App-Tabellen (bestehende Zeilen → Simple Sandwich) ──
do $$ declare t text; begin
  foreach t in array array['articles','artikel_zuordnung','bestand_artikel','bestand_bewegung','haccp_log','inventurplan',
    'lagerort','preis_vorschlaege','price_log','recipe_versions','recipes','rezept_verbrauch','settings','spotcheck',
    'spotcheck_ignoriert','suppliers','verkauf','vorprodukte'] loop
    execute format('alter table public.%I add column betrieb_id uuid not null default public.betrieb_default() references public.betrieb(id)', t);
  end loop;
end $$;

-- ── Schlüssel „Betrieb + ID“ (IDs wie A010 dürfen sich zwischen Betrieben wiederholen) ──
alter table public.bestand_artikel     drop constraint bestand_artikel_article_id_fkey;
alter table public.rezept_verbrauch    drop constraint rezept_verbrauch_article_id_fkey, drop constraint rezept_verbrauch_recipe_id_fkey;
alter table public.bestand_bewegung    drop constraint bestand_bewegung_article_id_fkey, drop constraint bestand_bewegung_spotcheck_id_fkey;
alter table public.verkauf             drop constraint verkauf_recipe_id_fkey;
alter table public.spotcheck           drop constraint spotcheck_article_id_fkey;
alter table public.spotcheck_ignoriert drop constraint spotcheck_ignoriert_article_id_fkey;

alter table public.articles            drop constraint articles_pkey,            add primary key (betrieb_id, id);
alter table public.recipes             drop constraint recipes_pkey,             add primary key (betrieb_id, id);
alter table public.vorprodukte         drop constraint vorprodukte_pkey,         add primary key (betrieb_id, id);
alter table public.price_log           drop constraint price_log_pkey,           add primary key (betrieb_id, id);
alter table public.settings            drop constraint settings_pkey,            add primary key (betrieb_id, id);
alter table public.suppliers           drop constraint suppliers_pkey,           add primary key (betrieb_id, id);
alter table public.preis_vorschlaege   drop constraint preis_vorschlaege_pkey,   add primary key (betrieb_id, id);
alter table public.haccp_log           drop constraint haccp_log_pkey,           add primary key (betrieb_id, id);
alter table public.spotcheck           drop constraint spotcheck_pkey,           add primary key (betrieb_id, id);
alter table public.inventurplan        drop constraint inventurplan_pkey,        add primary key (betrieb_id, id);
alter table public.lagerort            drop constraint lagerort_pkey,            add primary key (betrieb_id, id);
alter table public.bestand_artikel     drop constraint bestand_artikel_pkey,     add primary key (betrieb_id, article_id);
alter table public.spotcheck_ignoriert drop constraint spotcheck_ignoriert_pkey, add primary key (betrieb_id, article_id);
alter table public.rezept_verbrauch    drop constraint rezept_verbrauch_pkey,    add primary key (betrieb_id, recipe_id, article_id);
alter table public.verkauf             drop constraint verkauf_pkey,             add primary key (betrieb_id, datum, recipe_id, quelle);
-- artikel_zuordnung, bestand_bewegung, recipe_versions: Zahlen-IDs, bleiben eindeutig

alter table public.bestand_artikel     add foreign key (betrieb_id, article_id)   references public.articles(betrieb_id, id);
alter table public.rezept_verbrauch    add foreign key (betrieb_id, article_id)   references public.bestand_artikel(betrieb_id, article_id),
                                       add foreign key (betrieb_id, recipe_id)    references public.recipes(betrieb_id, id);
alter table public.bestand_bewegung    add foreign key (betrieb_id, article_id)   references public.bestand_artikel(betrieb_id, article_id),
                                       add foreign key (betrieb_id, spotcheck_id) references public.spotcheck(betrieb_id, id) on delete set null (spotcheck_id);
alter table public.verkauf             add foreign key (betrieb_id, recipe_id)    references public.recipes(betrieb_id, id);
alter table public.spotcheck           add foreign key (betrieb_id, article_id)   references public.articles(betrieb_id, id);
alter table public.spotcheck_ignoriert add foreign key (betrieb_id, article_id)   references public.articles(betrieb_id, id) on delete cascade;

-- ── Rezeptversionen: Betrieb mitnehmen; als Definer, weil der App-Rolle das Schreiben in recipe_versions fehlte ──
create or replace function public.recipes_save_version() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (old.zutaten, old.name, old."vkBrutto", old."vkUber", old.anzahl, old.mwst, old.kanal, old.brot)
     is distinct from
     (new.zutaten, new.name, new."vkBrutto", new."vkUber", new.anzahl, new.mwst, new.kanal, new.brot) then
    insert into public.recipe_versions(betrieb_id, recipe_id, daten) values (old.betrieb_id, old.id, to_jsonb(old) - 'created_at');
  end if;
  return new;
end $$;

-- ── Views prüfen die Rechte des Aufrufers (sonst sähe jeder alle Betriebe) ──
alter view public.bestand_aktuell          set (security_invoker = true);
alter view public.rezept_artikel_verbrauch set (security_invoker = true);
alter view public.verkauf_effektiv         set (security_invoker = true);
alter view public.preis_vorschlaege_offen  set (security_invoker = true);

-- ── Rechte + Regeln für angemeldete Nutzer: nur der eigene (gewählte) Betrieb ──
do $$ declare t text; begin
  foreach t in array array['articles','artikel_zuordnung','bestand_artikel','bestand_bewegung','haccp_log','inventurplan',
    'lagerort','preis_vorschlaege','price_log','recipe_versions','recipes','rezept_verbrauch','settings','spotcheck',
    'spotcheck_ignoriert','suppliers','verkauf','vorprodukte'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy betrieb_zugriff on public.%I for all to authenticated using (betrieb_id = public.aktueller_betrieb()) with check (betrieb_id = public.aktueller_betrieb())', t);
  end loop;
end $$;
grant select on public.bestand_aktuell, public.rezept_artikel_verbrauch, public.verkauf_effektiv, public.preis_vorschlaege_offen to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on public.recipe_versions to anon;   -- Verlauf-Karte las bisher ins Leere

grant select on public.betrieb, public.mitglied to authenticated;
create policy eigene_betriebe on public.betrieb for select to authenticated
  using (id in (select betrieb_id from public.mitglied where user_id = auth.uid()));
create policy team on public.mitglied for select to authenticated
  using (user_id = auth.uid() or betrieb_id = public.aktueller_betrieb());
-- Mitglieder anlegen/ändern nur über die Einladungs-Funktion (Service-Key), nicht direkt aus dem Browser
