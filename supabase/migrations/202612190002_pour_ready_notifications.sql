create table public.bourbon_pour_notifications (
 event_id uuid not null references public.bourbon_events(id) on delete cascade,
 recipient_id uuid not null references public.bourbon_profiles(id) on delete cascade,
 claimed_at timestamptz,
 sent_at timestamptz,
 primary key(event_id,recipient_id)
);
alter table public.bourbon_pour_notifications enable row level security;
revoke all on public.bourbon_pour_notifications from public,anon,authenticated;
grant select,insert,update,delete on public.bourbon_pour_notifications to service_role;
