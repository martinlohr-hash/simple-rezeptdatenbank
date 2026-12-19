-- Bildad · Mail bei neuem Feedback (19.12.2026)
-- Trigger ruft nach jedem Insert in app_feedback die Edge Function bildad-feedback-mail (pg_net, asynchron).
-- Die Function liest die Zeile selbst und markiert sie mit mail_gesendet_at, damit nie doppelt gemailt wird.
create extension if not exists pg_net;
alter table public.app_feedback add column mail_gesendet_at timestamptz;
grant update (mail_gesendet_at) on public.app_feedback to service_role;

create or replace function public.app_feedback_mail() returns trigger
language plpgsql security definer set search_path = public, net as $$
begin
  -- Mailversand läuft asynchron über die Edge Function; ein Fehler hier darf das Speichern des Feedbacks nie verhindern
  begin
    perform net.http_post(
      url := 'https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-feedback-mail',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('id', new.id));
  exception when others then null;
  end;
  return new;
end $$;

create trigger app_feedback_mail after insert on public.app_feedback
  for each row execute function public.app_feedback_mail();
