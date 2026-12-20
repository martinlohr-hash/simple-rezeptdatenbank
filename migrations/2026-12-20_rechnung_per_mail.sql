-- Bildad · Rechnungen per Mail (20.12.2026)
-- Jeder Betrieb bekommt eine eigene Adresse <name>-<zufall>@rechnungen.getbildad.com. Mailgun (EU) nimmt die Mails an
-- und schickt sie an die Edge Function bildad-rechnung-mail. Die legt Anhänge im privaten Bucket „rechnungseingang“ ab,
-- liest sie mit der KI aus (zählt gegen das Scan-Kontingent, Tabelle ki_nutzung) und schreibt je Anhang eine Zeile
-- in rechnung_eingang. Die App zeigt den Eingang im Reiter „Rechnungen“; geprüft wird dort wie beim Hochladen.
-- Rein ergänzend: keine bestehende Tabelle wird geändert.

-- ── Adresse je Betrieb ──────────────────────────────────────────────────────
create table public.rechnung_postfach (
  betrieb_id uuid primary key references public.betrieb(id) on delete cascade,
  lokal text not null unique check (lokal ~ '^[a-z0-9][a-z0-9-]{2,60}$'),   -- Teil vor dem @
  created_at timestamptz not null default now()
);
alter table public.rechnung_postfach enable row level security;
create policy rechnung_postfach_lesen on public.rechnung_postfach for select to authenticated
  using (betrieb_id = public.aktueller_betrieb());
grant select on public.rechnung_postfach to authenticated;
grant select, insert, update on public.rechnung_postfach to service_role;

-- Lesbarer Teil aus dem Betriebsnamen + 6 Zufallszeichen ohne Verwechsler (0/o, 1/l/i)
create or replace function public.rechnung_postfach_lokal(p_name text) returns text
language plpgsql volatile set search_path = public as $$
declare
  basis text := lower(coalesce(p_name, ''));
  zeichen constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  zufall text := '';
begin
  basis := replace(replace(replace(replace(basis, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss');
  basis := translate(basis, 'àáâãåçèéêëìíîïñòóôõøùúûýÿ', 'aaaaaceeeeiiiinooooouuuyy');
  basis := trim(both '-' from regexp_replace(basis, '[^a-z0-9]+', '-', 'g'));
  basis := trim(both '-' from left(basis, 24));
  if length(basis) < 2 then basis := 'betrieb'; end if;
  for i in 1..6 loop
    zufall := zufall || substr(zeichen, 1 + floor(random() * length(zeichen))::int, 1);
  end loop;
  return basis || '-' || zufall;
end $$;

-- Adresse des eigenen Betriebs holen, beim ersten Mal anlegen. Demo-Betriebe bekommen keine (null).
-- p_neu = true (nur Inhaber): neue Adresse, die alte nimmt ab sofort nichts mehr an.
create or replace function public.rechnung_postfach(p_neu boolean default false) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  b uuid := public.aktueller_betrieb();
  bname text; demo text; l text; versuch int := 0;
begin
  if b is null then return null; end if;
  select name, demo_slug into bname, demo from public.betrieb where id = b;
  if demo is not null then return null; end if;
  if p_neu and not exists (select 1 from public.mitglied where betrieb_id = b and user_id = auth.uid() and rolle = 'inhaber') then
    raise exception 'Nur der Inhaber kann eine neue Adresse anlegen.';
  end if;
  select lokal into l from public.rechnung_postfach where betrieb_id = b;
  if l is not null and not p_neu then return l; end if;
  loop
    versuch := versuch + 1;
    begin
      l := public.rechnung_postfach_lokal(bname);
      insert into public.rechnung_postfach (betrieb_id, lokal) values (b, l)
        on conflict (betrieb_id) do update set lokal = excluded.lokal, created_at = now();
      return l;
    exception when unique_violation then
      if versuch >= 5 then raise; end if;   -- Zufallsteil schon vergeben → neu würfeln
    end;
  end loop;
end $$;
revoke all on function public.rechnung_postfach(boolean) from public, anon;
grant execute on function public.rechnung_postfach(boolean) to authenticated;
revoke all on function public.rechnung_postfach_lokal(text) from public, anon, authenticated;

-- ── Eingang: eine Zeile je Anhang (oder je Mail ohne verwertbaren Anhang) ──────
create table public.rechnung_eingang (
  id uuid primary key default gen_random_uuid(),
  betrieb_id uuid not null references public.betrieb(id) on delete cascade,
  empfangen_am timestamptz not null default now(),
  absender text not null default '',
  betreff text not null default '',
  message_id text not null default '',
  art text not null default 'rechnung' check (art in ('rechnung', 'bestaetigung', 'ohne_anhang')),
  datei_pfad text,                 -- Pfad im Bucket rechnungseingang: <betrieb_id>/<id>/<dateiname>
  datei_name text not null default '',
  media_type text,
  groesse int,
  status text not null default 'neu' check (status in ('neu', 'gelesen', 'fehler', 'kontingent', 'geprueft', 'ignoriert')),
  ergebnis jsonb,                  -- Antwort der KI (lieferant, datum, positionen) wie bei bildad-ki
  fehler text,
  hinweis jsonb,                   -- z. B. Gmail-Bestätigung: {"anbieter":"gmail","code":"…","link":"…"}
  text_auszug text                 -- Anfang des Mailtexts bei Mails ohne Anhang
);
-- dieselbe Mail zweimal (Mailgun wiederholt bei Fehlern) legt nichts doppelt an; ohne Message-Id vergibt die Function eine eigene
alter table public.rechnung_eingang add constraint rechnung_eingang_einmal unique (betrieb_id, message_id, datei_name);
create index rechnung_eingang_liste on public.rechnung_eingang (betrieb_id, empfangen_am desc);
alter table public.rechnung_eingang enable row level security;
create policy rechnung_eingang_lesen on public.rechnung_eingang for select to authenticated
  using (betrieb_id = public.aktueller_betrieb());
create policy rechnung_eingang_status on public.rechnung_eingang for update to authenticated
  using (betrieb_id = public.aktueller_betrieb()) with check (betrieb_id = public.aktueller_betrieb());
grant select on public.rechnung_eingang to authenticated;
grant update (status) on public.rechnung_eingang to authenticated;   -- App setzt nur „geprueft“/„ignoriert“
grant select, insert, update on public.rechnung_eingang to service_role;

-- ── Dateien: privater Bucket, je Betrieb ein Ordner ───────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rechnungseingang', 'rechnungseingang', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
create policy rechnungseingang_lesen on storage.objects for select to authenticated
  using (bucket_id = 'rechnungseingang' and (storage.foldername(name))[1] = public.aktueller_betrieb()::text);

-- Die Function schickt die Artikelliste des Betriebs zur KI-Zuordnung mit (nur Lesen von id, Name, Archiv)
grant select (betrieb_id, id, name, archiv) on public.articles to service_role;
