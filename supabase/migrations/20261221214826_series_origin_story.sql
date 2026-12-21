-- A series origin story is separate from year-specific rules and plans.
alter table public.bourbon_series add column origin_story text not null default '' check (char_length(origin_story)<=4000);
comment on column public.bourbon_series.origin_story is 'Plain-text series origin story shared through authorized series access; editable by series managers.';
