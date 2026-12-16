-- Bildad · Tarif und Stripe-Abo je Betrieb (16.12.2026)
-- Tarife basic < pro < multistore (= Pro mit mehr als einem Standort). Geschrieben nur vom Stripe-Webhook
-- (Edge Function stripe-webhook, Service-Key) oder per SQL – betrieb hat für Nutzer nur eine Lese-Regel.
-- abo_status: Stripe-Status des Abos; NULL = ohne Stripe freigeschaltet (Simple Sandwich), 'offen' = muss erst zahlen.
-- preisliste: 'warteliste' bekommt dauerhaft den Jahrespreis bei monatlicher Zahlung.
alter table public.betrieb
  add column plan text not null default 'basic' check (plan in ('basic','pro','multistore')),
  add column standorte int not null default 1 check (standorte >= 1),
  add column preisliste text not null default 'warteliste' check (preisliste in ('warteliste','regulaer')),
  add column abo_status text default 'offen',
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique;

-- Simple Sandwich nutzt Bildad ohne Abo mit allen Pro-Funktionen
update public.betrieb set plan = 'pro', abo_status = null where id = '5a1e0000-0000-4000-8000-000000000001';
