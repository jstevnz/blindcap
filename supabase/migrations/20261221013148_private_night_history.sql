create table public.bourbon_year_notes (
 edition_id uuid primary key references public.bourbon_editions(id) on delete cascade,
 notes jsonb not null check(jsonb_typeof(notes)='object'),
 revision integer not null default 1 check(revision>0),
 updated_by uuid references public.bourbon_profiles(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table public.bourbon_year_notes enable row level security;
revoke all on public.bourbon_year_notes from public,anon,authenticated;
grant select,insert,update,delete on public.bourbon_year_notes to service_role;
alter table public.bourbon_recap_campaigns add column published_at timestamptz;
-- No historical years are backfilled or published by this release.
