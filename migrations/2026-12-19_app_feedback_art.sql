-- Bildad · Feedback-Art (19.12.2026): '7-tage' (automatische Frage), 'wunsch', 'fehler', 'sonstiges' (Knopf „Feedback“), sonst 'allgemein'
alter table public.app_feedback add column art text not null default 'allgemein';
