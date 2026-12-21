import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createEvent,applyCommand,type Actor} from '../lib/engine';
import {communityAction} from '../supabase/functions/bourbon-api/community';
import {seriesAction} from '../supabase/functions/bourbon-api/series';
import {seriesInsights} from '../lib/series-insights';
import {portalRecentReveals} from '../lib/portal-recent-reveals';
import {portalHistoryStats} from '../lib/portal-history-stats';

test('new Yorktown invite acceptance grants shared history without inherited attendance, results or awards',async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
  for(const file of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  await db.exec('alter table bourbon_profiles add column first_name text,add column last_name text,add column full_name text;');
  for(const file of ['20261110024409_mailing_addresses_and_coadmins.sql','20261110014929_event_series_and_photos.sql','20261110022410_series_logos.sql','20261110035943_event_types.sql','20261110045257_participant_enrollment.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  const host:Actor={id:randomUUID(),email:'host@example.test'},newcomer:Actor={id:randomUUID(),email:'newcomer@example.test'},other:Actor={id:randomUUID(),email:'other@example.test'};
  for(const [i,a] of [host,newcomer,other].entries()){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[a.id,a.email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,first_name,last_name) values($1,$2,$3,$4,'active',$3,'Test')",[a.id,`newmember${i}`,['Host','Newcomer','Other'][i],a.email]);
  }
  const fixture=JSON.parse(await readFile('tests/fixtures/yorktown-series-history.json','utf8')),seriesId=randomUUID(),logo='https://example.test/yorktown-logo.png';
  await db.query('insert into bourbon_series(id,owner_id,title,winner_award,swill_award,logo_path) values($1,$2,$3,$4,$5,$6)',[seriesId,host.id,fixture.title,fixture.winnerAward??'The Yorktown Tumbler',fixture.swillAward??'The Swill Award','isolated-test-logo']);
  const persons=new Map<string,string>();
  for(const year of fixture.years){
   const entries=[];
   for(const entry of year.entries){let personId=persons.get(entry.name);if(!personId){personId=randomUUID();persons.set(entry.name,personId);await db.query('insert into bourbon_series_people(id,series_id,name) values($1,$2,$3)',[personId,seriesId,entry.name]);}entries.push({...entry,personId});}
   await db.query('insert into bourbon_editions(series_id,year,historical_entries) values($1,$2,$3)',[seriesId,year.year,JSON.stringify(entries)]);
  }
  const original=(await db.query('select year,historical_entries from bourbon_editions order by year')).rows;
  const allowed=['bourbon_profiles','bourbon_series','bourbon_series_members','bourbon_member_invites','bourbon_guest_access','bourbon_events','bourbon_editions','bourbon_series_people'];
  const adapter={storage:{from(){return {async createSignedUrl(){return {data:{signedUrl:logo},error:null};}};}},async rpc(name:string,args:{p_event:string;p_seat:string;p_user:string}){assert.equal(name,'bourbon_accept_member_invite');return {data:(await db.query<{accepted:boolean}>('select bourbon_accept_member_invite($1,$2,$3) as accepted',[args.p_event,args.p_seat,args.p_user])).rows[0].accepted,error:null};},from(table:string){assert.ok(allowed.includes(table));let columns='*',order='';const filters:{key:string;value:unknown;kind:string}[]=[];const q={select(value:string){assert.ok(value==='*'||/^[a-z_,]+$/.test(value));columns=value;return q;},eq(key:string,value:unknown){filters.push({key,value,kind:'eq'});return q;},in(key:string,value:unknown[]){filters.push({key,value,kind:'in'});return q;},contains(key:string,value:unknown[]){filters.push({key,value,kind:'contains'});return q;},order(key:string,opts:{ascending:boolean}){assert.match(key,/^[a-z_]+$/);order=` order by ${key} ${opts.ascending?'asc':'desc'}`;return q;},async result(){const where=filters.map((f,i)=>{assert.match(f.key,/^[a-z_]+$/);return f.kind==='in'?`${f.key}=any($${i+1})`:f.kind==='contains'?`${f.key} @> $${i+1}::uuid[]`:`${f.key}=$${i+1}`;}).join(' and ');return {data:(await db.query(`select ${columns} from ${table}${where?' where '+where:''}${order}`,filters.map(f=>f.value))).rows,error:null};},async maybeSingle(){const r=await q.result();assert.ok(r.data.length<=1);return {data:r.data[0]??null,error:null};},then(resolve:any,reject:any):any{return q.result().then(resolve,reject);}};return q;}} as unknown as SupabaseClient;
  const action=(operation:string)=>seriesAction({operation,seriesId},adapter,newcomer) as Promise<any>;
  assert.deepEqual((await action('list')).series,[]);await assert.rejects(action('detail'),/not invited/);
  let event=createEvent(host.id,'Yorktown Bourbon Night 2026',2);event.workflowVersion=2;event.scoringVersion=2;event.cupNumbering='fixed';
  await db.query('insert into bourbon_events(id,owner_id,state,revision) values($1,$2,$3,$4)',[event.id,host.id,JSON.stringify(event),event.revision]);
  await db.query('insert into bourbon_editions(series_id,year,event_id) values($1,2026,$2)',[seriesId,event.id]);
  for(const command of [{type:'roster-save',seats:[{firstName:'Newcomer',lastName:'Test',accountId:newcomer.id,email:newcomer.email},{firstName:'Other',lastName:'Test',accountId:other.id,email:other.email}]},{type:'invite-roster'}] as const){const next=applyCommand(event,host,command as any);const saved=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[event.id,event.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(saved.rows[0].saved,true);event=next;}
  const seat=event.participants.find(p=>p.accountId===newcomer.id)!;
  const accepted=await communityAction({operation:'accept',eventId:event.id,participantId:seat.id},adapter,newcomer,new Request('https://blindcap.net/api/community'));
  assert.equal((accepted as any).accepted,true);
  assert.equal((await db.query<{status:string}>('select status from bourbon_member_invites where event_id=$1 and invitee_id=$2',[event.id,newcomer.id])).rows[0].status,'accepted');
  for(let reload=0;reload<2;reload++){
   const detail=await action('detail');assert.equal(detail.canManage,false);assert.equal(detail.logoUrl,logo);assert.equal(detail.editions.length,6);assert.equal(detail.editions.find((e:any)=>e.year===2026).entries,null);
   const stats=seriesInsights(detail.editions);assert.equal(stats.years,5);assert.equal(stats.bottles,44);assert.deepEqual(stats,seriesInsights([...fixture.years].sort((a:any,b:any)=>b.year-a.year).map((y:any)=>({...y,revealed:true}))));
   assert.ok(detail.leaderboard.every((row:any)=>row.profileId!==newcomer.id&&row.name!=='Newcomer Test'));
   const history=await action('personal-history');assert.deepEqual(history.records,[]);assert.equal(history.seriesHistory.length,5);
   for(const year of history.seriesHistory){assert.equal(year.own,null);assert.equal(year.participating,false);assert.equal(year.host,false);assert.ok(year.entries.length>=7);assert.equal(year.logoUrl,logo);}
   const recent=portalRecentReveals([],history.seriesHistory,[]).slice(0,2);assert.deepEqual(recent.map(r=>r.year),[2025,2024]);
   for(const card of recent){assert.equal(card.title,'Yorktown Bourbon Night');assert.equal(card.logoUrl,logo);assert.equal(card.seriesHistory,true);assert.equal(card.bottle,undefined);assert.equal(card.place,undefined);assert.equal(card.score,undefined);assert.equal(card.href,`/events?series=${seriesId}&year=${card.year}`);}
   assert.deepEqual(portalHistoryStats([],history.seriesHistory),{tasted:0,hosted:0,averagePlace:null,bestFinish:null});
   assert.deepEqual(await action('achievements'),{achievements:[],awards:[]});
  }
  assert.deepEqual((await db.query('select year,historical_entries from bourbon_editions where event_id is null order by year')).rows,original);
  await mkdir('work',{recursive:true});
  await writeFile('work/new-series-member-flow-report.json',JSON.stringify({result:'PASS',method:'Isolated PostgreSQL-compatible database, published application handlers, real invitation-acceptance function and homepage data helpers',historicalYears:[2021,2022,2023,2024,2025],historicalBottles:44,recentYears:[2025,2024],personalHistoricalAttendance:0,personalHistoricalResults:0,awards:0,averagePlace:null,currentEventBottlesHidden:true,reloadChecked:true,liveRecordsChanged:false,realEmailsSent:0,browserAutomation:false},null,2)+'\n');
 }finally{await db.close();}
});
