-- Bildad · Feedback-Mail entfernt (19.12.2026)
-- Feedback steht stattdessen im Admin-Dashboard (getbildad.com/admin). Trigger und Funktion der Mail fallen weg;
-- die Spalte mail_gesendet_at bleibt (leer, unschädlich). Die Edge Function bildad-feedback-mail im Dashboard löschen.
drop trigger if exists app_feedback_mail on public.app_feedback;
drop function if exists public.app_feedback_mail();
