-- Curated photos are published by an administrator; no public or member uploads.
create table public.bourbon_series_photos (
 id uuid primary key default gen_random_uuid(),
 series_id uuid not null references public.bourbon_series(id) on delete cascade,
 year integer check (year between 1900 and 2200),
 storage_path text not null unique,
 caption text not null default '' check (char_length(caption)<=500),
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 check (storage_path like series_id::text || '/%')
);
create index bourbon_series_photos_album on public.bourbon_series_photos(series_id,year,sort_order,id);
alter table public.bourbon_series_photos enable row level security;
revoke all on public.bourbon_series_photos from public,anon,authenticated;
grant select,insert,update,delete on public.bourbon_series_photos to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bourbon-series-photos','bourbon-series-photos',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
