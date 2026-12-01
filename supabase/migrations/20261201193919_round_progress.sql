create table public.bourbon_round_progress (
  event_id uuid not null references public.bourbon_events(id) on delete cascade,
  group_id uuid not null,
  participant_id uuid not null,
  started_at timestamptz not null default now(),
  primary key (event_id, group_id, participant_id)
);
alter table public.bourbon_round_progress enable row level security;
revoke all on public.bourbon_round_progress from public, anon, authenticated;
grant select, insert on public.bourbon_round_progress to service_role;
