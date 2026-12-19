-- Historical people remain separate from login accounts; only a verified owner may link them.
create or replace function public.bourbon_link_historical_profile(p_actor uuid,p_person uuid,p_profile uuid,p_email text)
returns void language plpgsql security invoker set search_path='' as $$
declare sid uuid; previous uuid; target_person uuid;
begin
 if not exists(select 1 from public.bourbon_profiles where id=p_actor and role='owner' and status='active') then
  raise exception 'Community owner required';
 end if;
 select series_id into sid from public.bourbon_series_people where id=p_person;
 if sid is null then raise exception 'Historical profile missing'; end if;
 perform 1 from public.bourbon_series where id=sid for update;
 select profile_id into previous from public.bourbon_series_people where id=p_person and series_id=sid for update;
 if not found or previous is not null then raise exception 'Historical profile changed'; end if;
 perform 1 from public.bourbon_profiles where id=p_profile and status='active' and email=lower(trim(p_email)) for share;
 if not found then raise exception 'Approved account and matching email required'; end if;
 select id into target_person from public.bourbon_series_people where series_id=sid and profile_id=p_profile;
 if target_person is not null then
  -- Refuse a merge that would assign two bottles in a single year to one member.
  if exists(select 1 from public.bourbon_editions e where e.series_id=sid and e.event_id is null
   and exists(select 1 from jsonb_array_elements(e.historical_entries) r where r->>'personId'=p_person::text)
   and exists(select 1 from jsonb_array_elements(e.historical_entries) r where r->>'personId'=target_person::text)) then
   raise exception 'Member already appears in this historical year';
  end if;
  update public.bourbon_editions e set historical_entries=(
   select jsonb_agg(case when r->>'personId'=p_person::text then jsonb_set(r,'{personId}',to_jsonb(target_person::text)) else r end order by ord)
   from jsonb_array_elements(e.historical_entries) with ordinality a(r,ord)
  ),revision=revision+1 where e.series_id=sid and e.event_id is null
   and exists(select 1 from jsonb_array_elements(e.historical_entries) r where r->>'personId'=p_person::text);
  delete from public.bourbon_series_people where id=p_person and profile_id is null;
 else
  update public.bourbon_series_people set profile_id=p_profile where id=p_person and profile_id is null;
  update public.bourbon_editions e set revision=revision+1 where e.series_id=sid and e.event_id is null
   and exists(select 1 from jsonb_array_elements(e.historical_entries) r where r->>'personId'=p_person::text);
 end if;
 insert into public.bourbon_series_members(series_id,user_id) values(sid,p_profile) on conflict do nothing;
end $$;
revoke all on function public.bourbon_link_historical_profile(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.bourbon_link_historical_profile(uuid,uuid,uuid,text) to service_role;
