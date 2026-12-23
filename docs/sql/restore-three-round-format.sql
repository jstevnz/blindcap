-- Only unopened Bourbon Tasting events are eligible. Do not touch any roster,
-- invitation, bottle, drop-off, prepared cup, host or blind-access fields.
with eligible as materialized (
 select id, revision, state from public.bourbon_events
 where state->>'phase'='setup'
   and coalesce(state->>'eventType','bourbon-tasting')='bourbon-tasting'
   and state->>'scoringVersion'='2'
   and state->>'roundFormat'='head-to-head'
   and state->>'startedAt' is null
   and coalesce(state#>>'{icebreaker,status}','waiting')='waiting'
   and not exists (
     select 1 from jsonb_array_elements(coalesce(state->'groups','[]'::jsonb)) g
     where g->>'stage'<>'opening' or g->>'status'<>'waiting'
       or jsonb_array_length(coalesce(g->'ballots','[]'::jsonb))>0
   )
 for update
), changed as (
 update public.bourbon_events e
 set state=jsonb_set(jsonb_set(e.state,'{roundFormat}','"three-round"'::jsonb),'{revision}',to_jsonb(e.revision+1)),
     revision=e.revision+1
 from eligible old where e.id=old.id and e.revision=old.revision
 returning e.id,e.state,e.revision,old.state as previous_state
)
select id,state->>'title' as title,state->>'roundFormat' as round_format,revision,
 (state-'roundFormat'-'revision')=(previous_state-'roundFormat'-'revision') as all_other_event_data_preserved,
 jsonb_array_length(coalesce(state->'participants','[]'::jsonb)) as participants,
 jsonb_array_length(coalesce(state->'bottles','[]'::jsonb)) as bottles
from changed;
