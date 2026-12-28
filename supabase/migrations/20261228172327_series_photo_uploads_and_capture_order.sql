-- Files remain private. All writes go through the authenticated series backend.
alter table public.bourbon_series_photos
 add column thumbnail_path text unique,
 add column captured_at timestamp without time zone,
 add column captured_source text not null default 'unknown' check(captured_source in ('metadata','manual','unknown')),
 add column uploaded_by uuid references public.bourbon_profiles(id) on delete set null,
 add column width integer check(width between 1 and 1600),
 add column height integer check(height between 1 and 1600),
 add constraint photo_thumbnail_series check(thumbnail_path is null or thumbnail_path like series_id::text||'/%');
create index bourbon_series_photos_capture_order on public.bourbon_series_photos(series_id,year desc,captured_at asc nulls last,sort_order,id);
-- Existing general/curated photos keep their URLs and order when timestamps are unknown.
