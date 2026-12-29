-- Compact server-only projection. Request-level access filters remain in bourbon-api.
-- Exclude ranking entries, cup mappings and bottle identities from catalog reads.
create or replace view public.bourbon_event_catalog with (security_invoker=true) as
select e.id,e.owner_id,e.admin_ids,e.member_emails,e.created_at,
 (e.state - 'groups' - 'bottles' - 'resolutions' - 'icebreaker' - 'preparedCupNumbers' - 'rosterChanges')
 || jsonb_build_object(
  'groups',coalesce((select jsonb_agg(jsonb_build_object(
   'status',g->'status','openedAt',g->'openedAt','closedAt',g->'closedAt',
   'ballots',case when jsonb_array_length(coalesce(g->'ballots','[]'::jsonb))>0 then '[{}]'::jsonb else '[]'::jsonb end))
   from jsonb_array_elements(coalesce(e.state->'groups','[]'::jsonb)) g),'[]'::jsonb),
  'bottles',coalesce((select jsonb_agg(jsonb_build_object(
   'ownerId',b->'ownerId','name',case when coalesce(b->>'name','')<>'' then 'submitted' else '' end,
   'distillery',case when coalesce(b->>'distillery','')<>'' then 'submitted' else '' end,
   'proof',b->'proof','bourbonConfirmed',b->'bourbonConfirmed'))
   from jsonb_array_elements(coalesce(e.state->'bottles','[]'::jsonb)) b),'[]'::jsonb))
 || case when jsonb_typeof(e.state->'icebreaker')='object' then jsonb_build_object('icebreaker',jsonb_build_object(
   'status',e.state->'icebreaker'->'status','openedAt',e.state->'icebreaker'->'openedAt',
   'ballots',case when jsonb_array_length(coalesce(e.state->'icebreaker'->'ballots','[]'::jsonb))>0 then '[{}]'::jsonb else '[]'::jsonb end,
   'startedIds',case when jsonb_array_length(coalesce(e.state->'icebreaker'->'startedIds','[]'::jsonb))>0 then '["started"]'::jsonb else '[]'::jsonb end)) else '{}'::jsonb end as state
from public.bourbon_events e;
revoke all on public.bourbon_event_catalog from public,anon,authenticated;
grant select on public.bourbon_event_catalog to service_role;
comment on view public.bourbon_event_catalog is 'Server-only event list; compact progress flags, no ballots, cup assignments or bottle identities. Not used for event commands or full history.';
