create table public.bourbon_recap_campaigns (
 id uuid primary key,
 edition_id uuid not null unique references public.bourbon_editions(id) on delete cascade,
 created_by uuid references public.bourbon_profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 revision integer not null default 1 check(revision>0),
 status text not null default 'draft' check(status in ('draft','sending','sent')),
 subject text not null check(length(subject) between 1 and 200 and subject !~ E'[\r\n]'),
 message text not null check(length(message) between 1 and 16000),
 model jsonb not null check(jsonb_typeof(model)='object'),
 source text not null,
 recipients jsonb not null check(jsonb_typeof(recipients)='array'),
 missing jsonb not null check(jsonb_typeof(missing)='array'),
 started_at timestamptz,
 sent_at timestamptz
);
create table public.bourbon_recap_deliveries (
 campaign_id uuid not null references public.bourbon_recap_campaigns(id) on delete cascade,
 email text not null,
 name text not null,
 status text not null default 'pending' check(status in ('pending','sending','sent','unconfirmed')),
 sent_at timestamptz,
 primary key(campaign_id,email)
);
alter table public.bourbon_recap_campaigns enable row level security;
alter table public.bourbon_recap_deliveries enable row level security;
revoke all on public.bourbon_recap_campaigns,public.bourbon_recap_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.bourbon_recap_campaigns,public.bourbon_recap_deliveries to service_role;
