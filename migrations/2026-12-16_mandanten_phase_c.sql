-- Bildad · Mandanten Phase C (16.12.2026)
-- Offenen Zugang schließen: ab jetzt nur noch angemeldete Mitglieder, nur der eigene Betrieb.
-- Schreiber mit Service-Key (Claude-Tasks) sind nicht betroffen und landen weiter bei Simple Sandwich (betrieb_default).
do $$ declare t text; begin
  foreach t in array array['articles','artikel_zuordnung','bestand_artikel','bestand_bewegung','haccp_log','inventurplan',
    'lagerort','preis_vorschlaege','price_log','recipe_versions','recipes','rezept_verbrauch','settings','spotcheck',
    'spotcheck_ignoriert','suppliers','verkauf','vorprodukte'] loop
    execute format('drop policy if exists allow_all on public.%I', t);
  end loop;
end $$;
revoke select on public.recipe_versions from anon;   -- Übergangsrecht aus Phase A
