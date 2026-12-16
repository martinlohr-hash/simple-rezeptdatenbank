-- Migration bildad_waitlist_invite_status (16.12.2026), additiv
alter table bildad.waitlist
  add column if not exists invited_at timestamptz,
  add column if not exists invited_betrieb_id uuid references public.betrieb(id) on delete set null,
  add column if not exists invited_user_id uuid,
  add column if not exists invite_error text;
