-- Simple Küchenkalkulation – Supabase Schema
-- Einmalig im SQL Editor bei supabase.com ausführen
-- Spaltennamen = exakt die JS-Feldnamen (kein snake_case-Mapping nötig)

CREATE TABLE IF NOT EXISTS articles (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  g           DECIMAL(10,4) DEFAULT 1,
  e           TEXT DEFAULT 'KG',
  ek          DECIMAL(10,4) DEFAULT 0,
  lief        TEXT DEFAULT '',
  datum       TEXT DEFAULT '',
  archiv      BOOLEAN DEFAULT false,
  varianten   JSONB DEFAULT '[]'::jsonb,
  "_vpId"     TEXT,
  kat         TEXT DEFAULT 'Food',
  allergene   JSONB,           -- EU-14-Codes (A..R); NULL = nicht erfasst, [] = keine
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipes (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  "vkBrutto"  DECIMAL(10,4) DEFAULT 0,
  "vkUber"    DECIMAL(10,4),
  "weEuro"    DECIMAL(10,4) DEFAULT 0,
  "wePct"     DECIMAL(10,4) DEFAULT 0,
  "dbNetto"   DECIMAL(10,4) DEFAULT 0,
  mwst        INTEGER DEFAULT 7,
  anzahl      INTEGER,
  brot        TEXT,
  kategorie   TEXT,
  personen    INTEGER,
  ernaehrung  TEXT DEFAULT 'Omnivore',
  kanal       TEXT DEFAULT 'laden',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vorprodukte (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  "outputKg"  DECIMAL(10,4) DEFAULT 0,
  kosten      DECIMAL(10,4) DEFAULT 0,
  "preisKg"   DECIMAL(10,4) DEFAULT 0,
  zutaten     JSONB DEFAULT '[]'::jsonb,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS price_log (
  id          TEXT PRIMARY KEY,
  datum       TEXT,
  typ         TEXT,
  produkt     TEXT,
  "altPreis"  DECIMAL(10,4),
  "neuPreis"  DECIMAL(10,4),
  quelle      TEXT,
  status      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security
ALTER TABLE articles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE vorprodukte  ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_log    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "allow_all" ON articles     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON recipes      FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON vorprodukte  FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON price_log    FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS suppliers (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  kdnr        TEXT DEFAULT '',
  url         TEXT DEFAULT '',
  notizen     TEXT DEFAULT '',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON suppliers FOR ALL USING (true) WITH CHECK (true);

GRANT ALL ON suppliers TO anon;

-- Auto updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

CREATE TRIGGER trg_articles_updated    BEFORE UPDATE ON articles    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_recipes_updated     BEFORE UPDATE ON recipes     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_vorprodukte_updated BEFORE UPDATE ON vorprodukte FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_suppliers_updated   BEFORE UPDATE ON suppliers   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Globale Einstellungen (geräteübergreifend) – eine Zeile id='global'
CREATE TABLE IF NOT EXISTS settings (
  id          TEXT PRIMARY KEY,
  data        JSONB DEFAULT '{}'::jsonb,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON settings FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON settings TO anon;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Migrationen für bestehende Datenbanken
ALTER TABLE recipes      ADD COLUMN IF NOT EXISTS archiv  BOOLEAN DEFAULT false;
ALTER TABLE vorprodukte  ADD COLUMN IF NOT EXISTS archiv  BOOLEAN DEFAULT false;
ALTER TABLE articles     ADD COLUMN IF NOT EXISTS kat     TEXT DEFAULT 'Food';
ALTER TABLE recipes      ADD COLUMN IF NOT EXISTS zutaten JSONB DEFAULT '[]'::jsonb;

-- HACCP-Temperaturkontrolle (tägliche Messungen, ein Eintrag pro Gerät und Tag)
CREATE TABLE IF NOT EXISTS haccp_log (
  id           TEXT PRIMARY KEY,          -- H-<YYYY-MM-DD>-<geraet>
  datum        TEXT NOT NULL,             -- Messtag YYYY-MM-DD
  geraet       TEXT NOT NULL,             -- Geräte-ID (tk, kueche, service, saladette, ...)
  temp         NUMERIC NOT NULL,          -- gemessene Temperatur °C
  zeit         TEXT,                      -- ISO-Zeitstempel der Erfassung
  nachgetragen BOOLEAN DEFAULT FALSE,     -- true = nachträglich erfasst
  massnahme    TEXT DEFAULT '',           -- Korrekturmaßnahme bei Abweichung
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE haccp_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON haccp_log FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON haccp_log TO anon;

-- ── Bestandskontrolle: Spotchecks (14.12.2026) ──────────────────────────────
-- Setzt die Pilot-Tabellen bestand_artikel, bestand_bewegung, verkauf, rezept_verbrauch und die Funktion kos_mult voraus.
CREATE TABLE IF NOT EXISTS spotcheck (
  id           TEXT PRIMARY KEY,
  article_id   TEXT NOT NULL REFERENCES articles(id),
  start        DATE NOT NULL,
  tage         INTEGER NOT NULL CHECK (tage BETWEEN 1 AND 60),
  toleranz_pct NUMERIC NOT NULL DEFAULT 10 CHECK (toleranz_pct >= 0),
  status       TEXT NOT NULL DEFAULT 'aktiv' CHECK (status IN ('aktiv','abgebrochen')),
  notiz        TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE spotcheck ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all" ON spotcheck;
CREATE POLICY "allow_all" ON spotcheck FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON spotcheck TO anon;

-- Zählungen bleiben normale Inventur-Buchungen, nur mit Verweis auf den Spotcheck
ALTER TABLE bestand_bewegung ADD COLUMN IF NOT EXISTS spotcheck_id TEXT REFERENCES spotcheck(id) ON DELETE SET NULL;

-- Soll-Verbrauch je Rezept und Bestandsartikel (in Zähleinheit):
-- Altbestand aus rezept_verbrauch (Pilot mit Sondereinheiten wie Dose/Packung), sonst direkt aus recipes.zutaten
CREATE OR REPLACE VIEW rezept_artikel_verbrauch AS
  SELECT recipe_id, article_id, menge FROM rezept_verbrauch
  UNION ALL
  SELECT r.id, b.article_id,
         sum((z->>'menge')::numeric * kos_mult(z->>'einheit')
             / (1 - LEAST(GREATEST(COALESCE(NULLIF(z->>'schwund','')::numeric,0),0),95)/100))
  FROM bestand_artikel b
  JOIN recipes r ON true
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(r.zutaten,'[]'::jsonb)) z
  WHERE z->>'art' = b.article_id
    AND NULLIF(z->>'menge','') IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM rezept_verbrauch rv WHERE rv.article_id = b.article_id)
  GROUP BY r.id, b.article_id;
GRANT SELECT ON rezept_artikel_verbrauch TO anon;

-- Handeintrag (manuell) zählt nur, solange für Tag + Rezept keine Lightspeed-Zahl da ist
CREATE OR REPLACE VIEW verkauf_effektiv AS
  SELECT v.datum, v.recipe_id, v.anzahl, v.quelle FROM verkauf v
  WHERE v.quelle <> 'manuell'
     OR NOT EXISTS (SELECT 1 FROM verkauf l WHERE l.quelle='lightspeed' AND l.datum=v.datum AND l.recipe_id=v.recipe_id);
GRANT SELECT ON verkauf_effektiv TO anon;
-- bestand_aktuell rechnet mit verkauf_effektiv × rezept_artikel_verbrauch (Definition siehe Supabase-Migration „verkauf_effektiv“)

-- „Nicht jetzt“ für Spotcheck-Vorschläge (B5): Artikel bis Datum ausblenden
CREATE TABLE IF NOT EXISTS spotcheck_ignoriert (
  article_id TEXT PRIMARY KEY REFERENCES articles(id) ON DELETE CASCADE,
  bis        DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE spotcheck_ignoriert ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON spotcheck_ignoriert FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON spotcheck_ignoriert TO anon;

-- Inventurpläne (B3): regelmäßige Zählung ausgewählter Bestandsartikel
CREATE TABLE IF NOT EXISTS inventurplan (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  artikel      JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [] = alle aktiven Bestandsartikel
  rhythmus     TEXT NOT NULL DEFAULT 'woche' CHECK (rhythmus IN ('woche','2wochen','monat')),
  wochentag    INTEGER NOT NULL DEFAULT 0 CHECK (wochentag BETWEEN 0 AND 6),   -- 0 = So
  zeitpunkt    TEXT NOT NULL DEFAULT 'nach' CHECK (zeitpunkt IN ('vor','nach')),
  toleranz_pct NUMERIC NOT NULL DEFAULT 10 CHECK (toleranz_pct >= 0),
  start        DATE NOT NULL DEFAULT CURRENT_DATE,
  aktiv        BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE inventurplan ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON inventurplan FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON inventurplan TO anon;

-- Lagerorte (B2): in der App pflegbar, Reihenfolge = Laufweg beim Zählen
CREATE TABLE IF NOT EXISTS lagerort (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  reihenfolge INTEGER NOT NULL DEFAULT 0,
  aktiv       BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE lagerort ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all" ON lagerort FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON lagerort TO anon;
ALTER TABLE bestand_artikel  ADD COLUMN IF NOT EXISTS lagerorte  JSONB NOT NULL DEFAULT '[]'::jsonb;  -- Liste von lagerort.id
ALTER TABLE bestand_bewegung ADD COLUMN IF NOT EXISTS aufteilung JSONB;                               -- {lagerortId: Menge} bei mehreren Orten

-- B1 (14.12.2026): Soll-Verbrauch nur noch aus recipes.zutaten. rezept_verbrauch bleibt als Archiv, wird nicht mehr gelesen.
ALTER TABLE bestand_artikel ADD COLUMN IF NOT EXISTS faktor NUMERIC NOT NULL DEFAULT 1 CHECK (faktor > 0);   -- Basiseinheit je Zähleinheit (Dose = 2,65 kg)
ALTER TABLE bestand_artikel ADD COLUMN IF NOT EXISTS auch_artikel JSONB NOT NULL DEFAULT '[]'::jsonb;       -- mitgezählte Artikel-IDs
-- View rezept_artikel_verbrauch: direkte Zutat + eine Ebene Vorprodukt ('AV'||vp.id), inkl. auch_artikel, ÷ faktor
-- (vollständige Definition: Supabase-Migration „rezept_artikel_verbrauch_aus_rezepten“); bestand_aktuell liefert faktor mit.

-- ── Lieferanten: Bestellrhythmus (14.12.2026) ─────────────────────────────────
alter table public.suppliers
  add column if not exists liefertage jsonb not null default '[]'::jsonb,   -- Wochentage 0=So … 6=Sa
  add column if not exists bestellschluss text,                            -- 'HH:MM', leer = Ende des Tages
  add column if not exists vorlauf_tage integer not null default 1,        -- Bestellung so viele Tage vor Lieferung
  add column if not exists mindestwert numeric,                            -- Mindestbestellwert netto €
  add column if not exists bestellweg text,                                -- online | email | telefon | whatsapp | laden
  add column if not exists kontakt text;                                   -- E-Mail oder Telefonnummer

-- ── Rezeptversionen (14.12.2026): alter Stand vor jeder inhaltlichen Änderung ──
create table if not exists public.recipe_versions (
  id bigserial primary key,
  recipe_id text not null,
  gueltig_bis timestamptz not null default now(),
  daten jsonb not null
);
create index if not exists recipe_versions_recipe_idx on public.recipe_versions(recipe_id, gueltig_bis desc);
alter table public.recipe_versions enable row level security;
drop policy if exists allow_all on public.recipe_versions;
create policy allow_all on public.recipe_versions for all using (true) with check (true);
create or replace function public.recipes_save_version() returns trigger language plpgsql as $$
begin
  if (old.zutaten, old.name, old."vkBrutto", old."vkUber", old.anzahl, old.mwst, old.kanal, old.brot)
     is distinct from
     (new.zutaten, new.name, new."vkBrutto", new."vkUber", new.anzahl, new.mwst, new.kanal, new.brot) then
    insert into public.recipe_versions(recipe_id, daten) values (old.id, to_jsonb(old) - 'created_at');
  end if;
  return new;
end $$;
drop trigger if exists recipes_version_trg on public.recipes;
create trigger recipes_version_trg before update on public.recipes
  for each row execute function public.recipes_save_version();
