-- Optional defaults for future series years; existing events, permissions and scores are unchanged.
alter table public.bourbon_series add column planned_editions jsonb not null default '{}'::jsonb check (jsonb_typeof(planned_editions)='object');
comment on column public.bourbon_series.planned_editions is 'Optional date and location defaults keyed by annual edition year; only returned to series managers.';
