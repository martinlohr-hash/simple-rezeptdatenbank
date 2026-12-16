-- Bildad-Warteliste: Schema `bildad` im Supabase-Projekt Simple-recipebase (edtstcwavqaekjsyhtbv).
-- Rekonstruiert aus dem Live-Schema (Stand 16.12.2026). Das Schema ist NICHT per Data API freigegeben;
-- Zugriff nur serverseitig über die Edge Function bildad-waitlist (SUPABASE_DB_URL).
create schema if not exists bildad;
create table if not exists bildad.waitlist (
  id              uuid primary key default gen_random_uuid(),
  email           text not null,
  business_type   text,            -- restaurant | qsr | other
  country         text,            -- DE | AT | CH
  role            text,            -- owner | kitchen | operations | other
  consent_version text not null,   -- aktuell waitlist-2026-12-16-v3
  consent_text    text not null,
  consent_at      timestamptz not null default now(),
  confirm_token   uuid not null default gen_random_uuid(),
  confirm_sent_at timestamptz,
  confirmed_at    timestamptz,     -- erst damit steht jemand auf der Warteliste (Double-Opt-in)
  unsubscribed_at timestamptz,
  created_at      timestamptz not null default now()
);
-- Bestätigte Anmeldungen:
-- select * from bildad.waitlist where confirmed_at is not null and unsubscribed_at is null;
