-- One-time data repair: unwrap the JSON string saved by bildad-betrieb v1.
-- Only business_profile rows with a JSON object encoded as a string are changed.
-- Existing values are preserved verbatim. Compare the original value before update.
with candidates as (
  select betrieb_id,data as previous,(data #>> '{}')::jsonb as normalized
  from public.settings
  where id='business_profile' and jsonb_typeof(data)='string'
)
update public.settings s set data=c.normalized
from candidates c
where s.betrieb_id=c.betrieb_id and s.id='business_profile'
  and s.data=c.previous and jsonb_typeof(c.normalized)='object'
returning s.betrieb_id,jsonb_typeof(s.data) as stored_type,
  s.data->>'address' is not null as address_preserved,
  s.data->>'email' is not null as email_preserved;
