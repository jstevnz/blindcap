import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {simulationClient} from './helpers/simulation-db';
import {applyCommand,snapshot,isEventAdmin,type Actor,type Event,type Command} from '../lib/engine';
import {seriesAction} from '../supabase/functions/bourbon-api/series';
import {communityAction,send} from '../supabase/functions/bourbon-api/community';
import {emailEnrollment,enrollmentAction} from '../supabase/functions/bourbon-api/enrollment';
import {hostInvitationAction,hostWelcome} from '../supabase/functions/bourbon-api/host-invitation-service';
import {notifyPourReady} from '../supabase/functions/bourbon-api/pour-ready';
import {assertEventCanStart} from '../supabase/functions/bourbon-api/preparation-service';
import {recordTastingStart,attachRoundProgress} from '../supabase/functions/bourbon-api/round-progress';
import {nightNotesAction} from '../supabase/functions/bourbon-api/night-notes';
import {postEventAccess} from '../lib/post-event-access';
import {eventPostEventAccess} from '../supabase/functions/bourbon-api/post-event-access-service';
import PostEventTools from '../app/components/PostEventTools';
import {postEventRecap} from '../supabase/functions/bourbon-api/post-event-recap';
import {publishedYearRecaps} from '../supabase/functions/bourbon-api/published-recap';
import {emptyNightNotes,appendNightStory} from '../lib/night-notes';
import {eventTiming,eventElapsedSeconds} from '../lib/event-timing';
import {recordedRoundTimings} from '../lib/round-timing';
import {historyFor} from '../supabase/functions/bourbon-api/community-shared';
import {tasteProfile} from '../lib/taste-profile';
import {seriesInsights} from '../lib/series-insights';
import {eventSummary} from '../lib/event-management';
import {eventReturn} from '../lib/portal-events';
import {preparationProgress} from '../lib/preparation-progress';
import {portalHistoryStats} from '../lib/portal-history-stats';
import {portalRecentReveals} from '../lib/portal-recent-reveals';
import PreparationProgress from '../app/components/PreparationProgress';
import HostFinalStandings from '../app/components/HostFinalStandings';
import HistoryStandings from '../app/components/HistoryStandings';

const names=['Jeff Stevens','Steve Barth','Mark Fink','Brad Wagner','Nick Tarbuk','Bill Shepardson','Nick Reed','Matt Poling','Kevin Fisher','Brendan Madden','Brian Vierra','John Brennan'];
const details={date:'2026-12-27',location:'4405 Yorktown Dr., McDonald, PA 15057',dropOffBefore:'2026-12-24',bourbonOnly:true};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

test('isolated Yorktown 2026: 12 registered tasters, blind owner, assigned host, all communications, Ice Breaker, 12→6→3, reveal, awards, edited recap and cleanup',async()=>{
 const db=new PGlite(),originalFetch=globalThis.fetch;
 const mail:{to:string;subject:string;text:string;html?:string;key:string;status:number;attachments?:any[]}[]=[],stages:{step:string;result:string}[]=[];
 const profiles=names.map((name,i)=>({id:randomUUID(),email:`simulation${i+1}@example.test`,name})),creator:Actor=profiles[0],host={id:randomUUID(),email:'simulation-host@example.test',name:'Zoe Simulation Host'};
 const req=new Request('https://blindcap.net/api/simulation',{headers:{'x-blindcap-email-key':'SIMULATION-NOT-A-REAL-KEY'}});
 let failedOnce=false,clock=Date.now(),networkAttempts=0;const realNow=Date.now;
 globalThis.fetch=async(url,options)=>{
  // This is the only fetch implementation available in this test. No request leaves the process.
  networkAttempts++;assert.equal(String(url),'https://api.resend.com/emails');
  const body=JSON.parse(String(options?.body));assert.equal(body.to.length,1);assert.match(body.to[0],/@example\.test$/);
  const status=!failedOnce&&body.subject.startsWith('Your seat is reserved:')?(failedOnce=true,503):200;
  mail.push({...body,to:body.to[0],key:new Headers(options?.headers).get('Idempotency-Key')!,status});
  return new Response(status===200?'{"id":"simulated-provider-id"}':'temporary failure',{status});
 };
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
  for(const file of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql','20261108214337_membership_applications.sql','20261110030659_profile_first_and_last_names.sql','20261110024409_mailing_addresses_and_coadmins.sql','20261110014929_event_series_and_photos.sql','20261110022410_series_logos.sql','20261110035943_event_types.sql','20261110045257_participant_enrollment.sql','20261108211509_confirmed_event_deletion.sql','20261110133516_series_event_deletion.sql','20261201193919_round_progress.sql','202612190002_pour_ready_notifications.sql','20261221011729_post_event_recaps.sql','20261221013148_private_night_history.sql','20261221214052_optional_series_edition_plans.sql','20261221214826_series_origin_story.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  for(const [i,p] of [...profiles,host].entries()){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.id,p.email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,role,first_name,last_name,full_name) values($1,$2,$3,$4,'active',$5,$6,$7,$3)",[p.id,`simulation${i}`,p.name,p.email,i===0?'owner':'member',p.name.split(' ')[0],p.name.split(' ').slice(1).join(' ')]);
  }
  const client=simulationClient(db),seriesId=randomUUID(),historical=JSON.parse(await readFile('tests/fixtures/yorktown-series-history.json','utf8'));
  await db.query('insert into bourbon_series(id,owner_id,title,winner_award,swill_award,logo_path,planned_editions) values($1,$2,$3,$4,$5,$6,$7)',[seriesId,creator.id,'Yorktown Bourbon Night','The Yorktown Tumbler','The Swill Award','simulation-logo.png',JSON.stringify({'2026':details})]);
  const persons=new Map<string,string>();for(const year of historical.years){const entries=[];for(const entry of year.entries){let id=persons.get(entry.name);if(!id){id=randomUUID();persons.set(entry.name,id);await db.query('insert into bourbon_series_people(id,series_id,name,profile_id) values($1,$2,$3,$4)',[id,seriesId,entry.name,profiles.find(p=>p.name===entry.name)?.id??null]);}entries.push({...entry,personId:id});}await db.query('insert into bourbon_editions(series_id,year,historical_entries) values($1,$2,$3)',[seriesId,year.year,JSON.stringify(entries)]);}
  const originalHistory=(await db.query('select year,historical_entries from bourbon_editions order by year')).rows;
  const action=async(operation:string,a:Actor=creator,input:Record<string,any>={})=>await seriesAction({operation,seriesId,...input},client,a) as any;
  const baselineAwards=await action('achievements');
  const baselineStats=seriesInsights((await action('detail')).editions);
  const deliver=(to:string,subject:string,text:string,key:string,presentation?:any)=>send(client,req,to,subject,text,key,presentation);
  const created:any=await seriesAction({operation:'create-edition',seriesId,year:2026,tasterCount:12,coordinatorId:host.id,blindConfirmed:true,icebreaker:true},client,creator,deliver);
  assert.equal(created.hostEmailWarning,undefined);let eventId=created.eventId,e:Event;
  async function reload(){e=(await db.query<{state:Event}>('select state from bourbon_events where id=$1',[eventId])).rows[0].state;}
  await reload();assert.deepEqual(e!.eventDetails,details);assert.equal(isEventAdmin(e!,creator),false);assert.equal(isEventAdmin(e!,host),true);
  assert.equal(mail.length,1);assert.equal(mail[0].to,host.email);assert.match(mail[0].text,/Jeff Stevens/);assert.match(mail[0].text,/sealed/);assert.match(mail[0].text,/before Christmas Eve/);assert.ok(mail[0].attachments?.length);
  await assert.rejects(hostWelcome(client,e!,creator),/assigned/);
  await hostInvitationAction(client,e!,host,{operation:'accept',revision:e!.revision,confirmed:true});await reload();assert.ok(e!.hostInvitations?.[0].acceptedAt);
  stages.push({step:'Host assignment and acceptance',result:'Host invitation captured; Jeff sealed blind before host acceptance; host accepted.'});
  async function save(next:Event){const r=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[eventId,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(r.rows[0].saved,true);await reload();}
  async function command(c:Command,a:Actor=host){await save(applyCommand(e,a,c));}
  async function actorFor(p:typeof profiles[number]):Promise<Actor>{const grant=(await db.query<{participant_id:string}>('select participant_id from bourbon_guest_access where event_id=$1 and auth_user_id=$2',[eventId,p.id])).rows[0];return {id:p.id,email:p.email,...(grant?{guestParticipantId:grant.participant_id}:{})};}
  async function invitations(){return (await db.query('select participant_id,invitee_id,status from bourbon_member_invites where event_id=$1',[eventId])).rows as any[];}
  async function checkBlinds(){for(const p of profiles){const a=await actorFor(p),v=snapshot(e,a),own=e.participants.find(seat=>seat.accountId===p.id);assert.equal(v.admin,false);assert.deepEqual(v.tasterPace,[]);assert.equal(v.results,null);for(const bottle of e.bottles.filter(b=>b.ownerId!==own?.id))assert.ok(!JSON.stringify(v).includes(bottle.name));assert.ok(v.groups.every(g=>g.pourGuide===undefined));}const hidden=await action('detail');assert.equal(hidden.editions.find((ed:any)=>ed.year===2026).entries,null);}
  await command({type:'roster-save',seats:profiles.map(p=>({accountId:p.id,email:p.email,firstName:p.name.split(' ')[0],lastName:p.name.split(' ').slice(1).join(' ')}))});await command({type:'invite-roster'});
  const first=await emailEnrollment(client,e!,deliver);assert.equal(first.sent,11);assert.equal(first.failed,1);
  const retry=await emailEnrollment(client,e!,deliver);assert.equal(retry.sent,12);
  const invitationMessages=mail.filter(m=>m.subject.startsWith('Your seat is reserved:')&&m.status===200);assert.equal(invitationMessages.length,12);assert.equal(new Set(invitationMessages.map(m=>m.to)).size,12);
  for(const m of invitationMessages){assert.match(m.text,/Sunday, December 27, 2026/);assert.match(m.text,/4405 Yorktown Dr., McDonald, PA 15057/);assert.match(m.text,/before Christmas Eve/);assert.match(m.text,/Bourbon only/);assert.match(m.text,/both the bottle and the bag/);assert.match(m.text,/event\/[a-f0-9-]+\/welcome/);assert.ok(m.attachments?.length);}
  assert.match(invitationMessages.find(m=>m.to===profiles[8].email)!.text,/Congratulations again/);assert.match(invitationMessages.find(m=>m.to===profiles[7].email)!.text,/wear your Swill medal/);
  await assert.rejects(assertEventCanStart(client,e!),/Every taster/);
  for(const [index,p] of profiles.entries()){
   const seat=e!.participants.find(s=>s.accountId===p.id)!;
   const before:any=await enrollmentAction({operation:'welcome'},client,e!,await actorFor(p),deliver);assert.equal(before.accepted,false);assert.deepEqual(before.eventDetails,details);
   const accept:any=await communityAction({operation:'accept',eventId,participantId:seat.id},client,p,req);assert.equal(accept.accepted,true);await reload();
   let a=await actorFor(p);assert.equal(eventReturn(eventSummary(e!,new Date().toISOString(),host.name,a,{status:'active',role:index===0?'owner':'member'})).action,'Submit your bottle');
   assert.throws(()=>applyCommand(e!,a,{type:'bottle-entry',name:`SIMULATION Bourbon ${index+1}`,distillery:'Simulation Distillery',proof:100}),/Confirm that your bottle is bourbon/);
   await command({type:'bottle-entry',name:`SIMULATION Bourbon ${String(index+1).padStart(2,'0')}`,distillery:index%2?'Willett':'Buffalo Trace',proof:90+index*2,bourbonConfirmed:true},a);
   assert.equal(eventReturn(eventSummary(e!,new Date().toISOString(),host.name,a,{status:'active',role:'member'})).action,'Confirm bottle drop-off');
   if(index===0)await assert.rejects(assertEventCanStart(client,e!),/Every taster/);
  }
  await checkBlinds();assert.equal(preparationProgress(e!,await invitations()).submitted,12);await assert.rejects(assertEventCanStart(client,e!),/Every taster/);
  // Host learns that Round 1 and optional Ice Breaker can be prepared before physical delivery is complete.
  await notifyPourReady(client,e!,deliver);await notifyPourReady(client,e!,deliver);
  const readyMail=mail.filter(m=>m.subject.startsWith('Pour sheets ready:'));assert.equal(readyMail.length,1);assert.equal(readyMail[0].to,host.email);assert.doesNotMatch(readyMail[0].text,/SIMULATION Bourbon|Cup [0-9]/);assert.match(readyMail[0].text,/pourSheet=1/);
  for(const [index,p] of profiles.entries()){const a=await actorFor(p),seat=e!.participants.find(s=>s.accountId===p.id)!;await command({type:'bottle-dropoff',participantId:seat.id,delivered:true,confirmed:true},index%2?host:a);if(index<11)await assert.rejects(assertEventCanStart(client,e!),/Every taster/);}
  await reload();await assertEventCanStart(client,e!);const progress=preparationProgress(e!,await invitations());assert.equal(progress.ready,true);assert.equal(progress.droppedOff,12);
  const progressHtml=renderToStaticMarkup(createElement(PreparationProgress,{progress}));assert.match(progressHtml,/12\/12 accepted/);assert.doesNotMatch(progressHtml,/SIMULATION Bourbon/);
  for(const p of profiles){const welcome:any=await enrollmentAction({operation:'welcome'},client,e!,await actorFor(p),deliver);assert.equal(welcome.accepted,true);assert.ok(welcome.bottleDroppedOffAt);assert.equal(welcome.preparationProgress.ready,true);assert.match(eventReturn(eventSummary(e!,new Date().toISOString(),host.name,await actorFor(p),{status:'active',role:'member'})).status,/Ready/);}
  stages.push({step:'Invitations, acceptance, bottle submission and drop-off',result:'12 unique invitations, one simulated delivery failure recovered without duplicates, 12 acceptances, 12 bourbon acknowledgments and 12 drop-offs; shared progress remains blind.'});
  const edition=(await db.query<{id:string}>('select id from bourbon_editions where event_id=$1',[eventId])).rows[0];
  const notes=emptyNightNotes();notes.happyHour={text:'SIMULATION: Happy Hour with the group.',include:true};notes.dinner={text:'SIMULATION: Thank you to Mark for dinner at Ditka’s.',include:true};notes.other={text:'PRIVATE SIMULATION PLANNING NOTE — do not publish',include:false};await nightNotesAction({operation:'save',editionId:edition.id,revision:0,notes},client,host);
  await assert.rejects(postEventRecap({operation:'preview',editionId:edition.id},client,await actorFor(profiles[0]),req),/Reveal/);
  const cups=structuredClone(e!.groups[0].cupNumbers);Date.now=()=>clock;await command({type:'start'});const eventStart=e!.startedAt;assert.equal(eventStart,clock);
  await command({type:'icebreaker-start'});assert.throws(()=>applyCommand(e!,host,{type:'icebreaker-reveal'}),/Every taster/);
  const iceCups=[...e!.icebreaker!.cups];
  for(const [index,p] of profiles.entries()){clock+=1500;const guesses=index===0||index===2?iceCups:[...iceCups.slice(1),iceCups[0]];if(index===1)assert.throws(()=>applyCommand(e!,awaitActor(p),{type:'icebreaker-ballot',guesses:[iceCups[0],iceCups[0],iceCups[2]]}),/exactly one cup/);await command({type:'icebreaker-ballot',guesses},await actorFor(p));}
  function awaitActor(p:typeof profiles[number]){return {...p,guestParticipantId:e!.participants.find(s=>s.accountId===p.id)!.id};}
  await command({type:'icebreaker-reveal'});assert.equal(snapshot(e!,await actorFor(profiles[1])).icebreaker?.results?.find(r=>r.participantId===e!.participants[1].id)?.correct,0);assert.equal(snapshot(e!,host).icebreaker?.results?.filter(r=>r.place===1).length,2);
  stages.push({step:'Ice Breaker',result:'12 submissions; duplicates rejected; two tied winners; Steve intentionally missed Pepsi for award verification; host-controlled reveal.'});
  const roundCounts:number[]=[];
  while(e!.phase!=='complete'){
   const g=e!.groups.find(g=>g.status==='waiting')!;assert.ok(g);roundCounts.push(g.bottleIds.length);clock+=1000;await command({type:'open',groupId:g.id});
   assert.throws(()=>applyCommand(e!,host,{type:'close',groupId:g.id}),/Every taster|Submit|submitted|Missing/i);
   for(const [index,p] of profiles.entries()){
    const a=await actorFor(p);await recordTastingStart(client,e!,a,g.id);let hostView=snapshot(e!,host);await attachRoundProgress(client,e!,host,hostView);assert.ok(hostView.groups.find(x=>x.id===g.id)!.startedIds!.includes(e!.participants[index].id));
    const order=[...g.bottleIds].sort((a,b)=>e!.bottles.find(bottle=>bottle.id===a)!.number-e!.bottles.find(bottle=>bottle.id===b)!.number);
    const entries=order.map((realId,j)=>{const bottle=e!.bottles.find(b=>b.id===realId)!,sum=21-bottle.number;let remain=sum-4;const scores=Array.from({length:4},()=>{const add=Math.min(4,remain);remain-=add;return 1+add;});return {bottleId:g.publicIds![realId],rank:g.stage==='final'&&index===1?order.length-j:j+1,anotherRound:bottle.number<=6,aroma:scores[0],flavor:scores[1],smoothness:scores[2],enjoyment:scores[3]};});
    if(!g.decisionRound&&g.stage!=='opening'&&index===0){const duplicate=entries.map((entry,j)=>({...entry,rank:j===1?1:entry.rank}));assert.throws(()=>applyCommand(e!,a,{type:'ballot',groupId:g.id,entries:duplicate}),/unique/);}
    clock+=1000+index*250;await command({type:'ballot',groupId:g.id,entries},a);
    if(index===0)await command({type:'ballot',groupId:g.id,entries},a); // Editing replaces the ballot, retaining its first timestamp.
   }
   assert.equal(e!.groups.find(x=>x.id===g.id)!.ballots.length,12);await command({type:'close',groupId:g.id});
   for(const p of profiles){const a=await actorFor(p),view=snapshot(e!,a),flight=view.groups.find(x=>x.id===g.id)!;assert.throws(()=>applyCommand(e!,a,{type:'ballot',groupId:g.id,entries:flight.myBallot!.entries}),/not open/);if(g.stage==='final')assert.equal(flight.recap,null);else {assert.ok(flight.recap);assert.equal(flight.recap.rankings.length,12);assert.equal(flight.recap.cups.length,g.bottleIds.length);}}
   if(g.stage==='opening'){
    let branch=structuredClone(e!);const opening=branch.groups.find(x=>x.id===g.id)!;
    const byNumber=[...opening.bottleIds].sort((a,b)=>branch.bottles.find(x=>x.id===a)!.number-branch.bottles.find(x=>x.id===b)!.number);
    for(const ballot of opening.ballots){const source=ballot.entries.find(x=>x.bottleId===byNumber[5])!,target=ballot.entries.find(x=>x.bottleId===byNumber[6])!;Object.assign(target,{...source,bottleId:target.bottleId});}
    branch=applyCommand(branch,host,{type:'advance'});const runoff=branch.groups.find(x=>x.runoffKey)!;assert.ok(runoff);assert.equal(runoff.bottleIds.length,2);assert.equal(branch.phase,'opening');
    branch=applyCommand(branch,host,{type:'open',groupId:runoff.id});
    for(const p of profiles)branch=applyCommand(branch,await actorFor(p),{type:'ballot',groupId:runoff.id,entries:runoff.bottleIds.map((id,j)=>({bottleId:runoff.publicIds![id],rank:j+1,aroma:1,flavor:1,smoothness:1,enjoyment:1}))});
    branch=applyCommand(branch,host,{type:'close',groupId:runoff.id});branch=applyCommand(branch,host,{type:'advance'});assert.equal(branch.phase,'semifinal');assert.equal(branch.groups.find(x=>x.stage==='semifinal')!.bottleIds.length,6);
    for(const id of runoff.bottleIds)assert.equal(runoff.cupNumbers![id],cups![id]);
   }
   await command({type:g.stage==='final'?'finish':'advance'});
  }
  Date.now=realNow;assert.equal(e!.startedAt,eventStart);assert.equal(e!.revealedAt,undefined);assert.deepEqual(roundCounts,[12,6,3]);await checkBlinds();assert.deepEqual(e!.groups[0].cupNumbers,cups);
  const hostView=snapshot(e!,host);assert.equal(hostView.results?.length,12);assert.ok(hostView.results!.every(r=>r.score>=0&&r.score<=100));assert.deepEqual(hostView.results!.map(r=>r.place),Array.from({length:12},(_,i)=>i+1));
  const hostHtml=renderToStaticMarkup(createElement(HostFinalStandings,{event:hostView,busy:false,onReveal:()=>{},onResults:()=>{}}));assert.match(hostHtml,/PRIVATE HOST PREVIEW/);assert.match(hostHtml,/all 12 bourbons/);
  assert.equal(snapshot(e!,await actorFor(profiles[0])).results,null);assert.equal(historyFor(e!,await actorFor(profiles[0])),null);clock+=60000;Date.now=()=>clock;await command({type:'reveal'});Date.now=realNow;assert.equal(e!.revealedAt,clock);const overall=eventTiming(e!)!;assert.equal(eventElapsedSeconds(overall,clock+600000),Math.floor((clock-eventStart!)/1000));
  const final=await action('detail');const year=final.editions.find((y:any)=>y.year===2026);assert.equal(seriesInsights(final.editions).bottles,56);assert.equal(seriesInsights(final.editions).years,6);assert.equal(year.eventTiming.startedAt,eventStart);assert.equal(year.eventTiming.endedAt,clock);assert.equal(year.entries.length,12);assert.equal(year.entries.filter((r:any)=>r.award==='winner').length,1);assert.equal(year.entries.filter((r:any)=>r.award==='swill').length,1);
  for(const g of e!.groups.filter(g=>!g.runoffKey))assert.deepEqual(Object.values(g.cupNumbers!).sort((a,b)=>a-b),Array.from({length:g.bottleIds.length},(_,i)=>i+1));
  assert.equal(e!.cupNumbering,"round");assert.ok(hostView.results!.every(r=>r.cupNumber===undefined));
  for(const p of profiles){const v=snapshot(e!,await actorFor(p));assert.equal(v.tasterPace.length,12);assert.ok(v.tasterPace.every(r=>r.complete&&r.rounds.length===3));assert.equal(v.results!.length,12);assert.ok(v.groups.find(g=>g.stage==='final')!.recap);const history=await action('personal-history',p);const own=history.records.find((r:any)=>r.year===2026);assert.ok(own);assert.equal(own.own.profileId,p.id);const awards=await action('achievements',p);assert.equal(awards.awards.filter((r:any)=>r.year===2026&&r.kind==='winner').length,Number(own.own.award==='winner'));assert.equal(awards.awards.filter((r:any)=>r.year===2026&&r.kind==='swill').length,Number(own.own.award==='swill'));}
  for(const p of profiles){const journal=historyFor(e!,await actorFor(p))!;assert.equal(journal.ballots.length,3);const personal=tasteProfile([journal]);assert.equal(personal.tastings,1);assert.equal(personal.rounds,3);assert.equal(personal.bottles.length,12);assert.equal(personal.bottles.reduce((sum,b)=>sum+b.observations,0),21);assert.ok(personal.proof!>=90&&personal.proof!<=112);}
  const hostJournal=historyFor(e!,host)!;assert.equal(hostJournal.participating,false);assert.equal(tasteProfile([hostJournal]).tastings,0);
  const steveAwards=await action('achievements',profiles[1]);assert.equal(steveAwards.awards.filter((a:any)=>a.kind==='pepsi-miss'&&a.year===2026).length,1);
  const standingsHtml=renderToStaticMarkup(createElement(HistoryStandings,{entries:year.entries,seriesId,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award'}));assert.match(standingsHtml,/SIMULATION Bourbon/);
  const timings=recordedRoundTimings(e!);assert.equal(timings.length,4);assert.ok(timings.every(t=>t.timing.timedCount===12&&t.timing.averageSeconds!>0));
  stages.push({step:'Bourbon rounds and final reveal',result:'12 → 6 → 3 pours, all 12 tasters each round; duplicate ranks rejected; edits replace ballots while open and are rejected after close; final comparisons hidden until Reveal; qualification-tie branch resolved by a blind runoff; round-local cup permutations preserved; 1–12 standings and trophy cases verified; each taste profile uses all three rounds.'});
  const organizerProfile={status:'active',role:'owner'};
  const adminAccess=postEventAccess(e!,await actorFor(profiles[0]),organizerProfile,{id:edition.id,year:2026},{owner_id:creator.id});assert.ok(adminAccess);assert.equal(snapshot(e!,await actorFor(profiles[0])).admin,true);assert.equal(historyFor(e!,await actorFor(profiles[0]))?.host,false);
  assert.deepEqual(await eventPostEventAccess(client,e!,await actorFor(profiles[0]),organizerProfile),adminAccess);
  assert.equal(await eventPostEventAccess(client,e!,await actorFor(profiles[1]),{status:'active',role:'member'}),null);
  assert.match(renderToStaticMarkup(createElement(PostEventTools,{access:adminAccess})),/Preview &amp; send wrap-up email/);
  const mailBeforePreview=mail.length;
  await assert.rejects(postEventRecap({operation:'preview',editionId:edition.id},client,host,req),/Only the site administrator/);
  await assert.rejects(postEventRecap({operation:'send',editionId:edition.id,confirmed:true},client,host,req),/Only the site administrator/);
  const preview=await postEventRecap({operation:'preview',editionId:edition.id},client,await actorFor(profiles[0]),req);assert.equal(mail.length,mailBeforePreview);assert.equal(preview.recipients.length,12);assert.deepEqual(preview.missing,[]);assert.equal(preview.hostName,'Zoe Simulation Host');assert.match(preview.message,/THE PACE OF THE POUR/);assert.match(preview.message,/Fastest/);assert.match(preview.message,/Slowest/);assert.match(preview.message,/A huge thank you to Zoe Simulation Host for pouring/);assert.doesNotMatch(preview.message,/thank-you|thank you to Jeff/);assert.ok(preview.nightStory.includes('Happy Hour'));assert.ok(!preview.nightStory.includes('PRIVATE SIMULATION'));
  const edited=await postEventRecap({operation:'preview',editionId:edition.id,revision:preview.revision,subject:preview.subject,message:appendNightStory(preview.message,preview.nightStory)},client,await actorFor(profiles[0]),req);assert.equal(mail.length,mailBeforePreview);
  await assert.rejects(postEventRecap({operation:'send',editionId:edition.id,revision:edited.revision},client,await actorFor(profiles[0]),req),/confirm/);
  const sent=await postEventRecap({operation:'send',editionId:edition.id,revision:edited.revision,confirmed:true},client,await actorFor(profiles[0]),req);assert.equal(sent.status,'sent');assert.equal(sent.deliveries!.length,12);assert.ok(sent.deliveries!.every(d=>d.status==='sent'));
  const closedAccess=await eventPostEventAccess(client,e!,await actorFor(profiles[0]),organizerProfile);assert.equal(new Date(closedAccess!.wrapUpSentAt!).getTime(),new Date(sent.sentAt!).getTime());assert.ok(closedAccess?.wrapUpSentAt);
  assert.equal(mail.length,mailBeforePreview+12);await postEventRecap({operation:'send',editionId:edition.id,revision:edited.revision,confirmed:true},client,await actorFor(profiles[0]),req);assert.equal(mail.length,mailBeforePreview+12);
  const published=(await publishedYearRecaps(client,[{id:edition.id,year:2026,eventId,revealed:true}])).get(edition.id);assert.ok(published);assert.match(published.html,/Happy Hour/);assert.doesNotMatch(JSON.stringify(published),/PRIVATE SIMULATION|@example\.test/);
  for(const m of mail.slice(-12)){assert.match(m.text,/Zoe Simulation Host/);assert.match(m.text,/Earlier editions averaged/);assert.match(m.text,/Happy Hour/);assert.match(m.text,/Swill/);assert.match(m.text,/Thanks to everyone/);assert.ok(m.html&&m.attachments?.length);assert.doesNotMatch(m.text,/PRIVATE SIMULATION/);}
  const participantHistory=await action('personal-history',profiles[0]);assert.ok(participantHistory.seriesHistory.find((y:any)=>y.year===2026).publishedRecap);
  const hostHistory=await action('personal-history',host);assert.equal(hostHistory.records.length,0);assert.equal(hostHistory.seriesHistory.find((y:any)=>y.year===2026).host,true);assert.equal(hostHistory.seriesHistory.find((y:any)=>y.year===2026).own,null);assert.equal(portalHistoryStats([],hostHistory.seriesHistory).tasted,0);assert.equal(portalRecentReveals([],hostHistory.seriesHistory,[])[0].host,true);
  stages.push({step:'Recap and preserved history',result:'Preview/edit did not send; 12 recap messages captured after explicit confirmation; repeats did not resend; blind site owner can preview, edit and send with normal admin access restored only after public Reveal; host thanked by name; selected evening notes, rankings and series comparisons included; private notes and email addresses excluded from shared history.'});
  const ranks=hostView.results!.map(r=>{const b=e!.bottles.find(b=>b.id===r.bottleId)!,p=e!.participants.find(p=>p.id===b.ownerId)!;return {place:r.place,cups:r.cups,name:p.name,bottle:b.name,proof:b.proof,score:r.score};});
  // Finally delete the simulated 2026 edition through the production deletion function.
  const removed=await db.query<{deleted:boolean}>('select delete_bourbon_event($1,$2,$3,$4) as deleted',[eventId,host.id,e!.revision,e!.title]);assert.equal(removed.rows[0].deleted,true);
  for(const table of ['bourbon_recap_campaigns','bourbon_recap_deliveries','bourbon_year_notes','bourbon_pour_notifications','bourbon_round_progress','bourbon_member_invites','bourbon_guest_access'])assert.equal((await db.query(`select * from ${table}`)).rows.length,0,table);
  assert.deepEqual((await db.query('select year,historical_entries from bourbon_editions order by year')).rows,originalHistory);assert.deepEqual(seriesInsights((await action('detail')).editions),baselineStats);assert.deepEqual(await action('achievements'),baselineAwards);
  stages.push({step:'Test-event deletion',result:'2026 event, invites, ballots, notifications, notes and recap outbox removed; five historical years, stats and existing awards restored exactly.'});
  const accepted=mail.filter(m=>m.status===200);assert.equal(accepted.length,26);assert.equal(new Set(accepted.map(m=>m.key)).size,26);
  const report={overallEventSeconds:eventElapsedSeconds(overall,clock),result:'PASS',method:'Isolated database with production migrations, application handlers and SSR component rendering; provider calls intercepted in-process; no browser or live service delivery',tasters:12,bottles:12,roundPours:roundCounts,host:'Zoe Simulation Host',creatorBlind:true,emailAttempts:networkAttempts,capturedAcceptedEmails:accepted.length,realEmailsSent:0,liveRecordsChanged:false,stages,timings,rankings:ranks};
  await mkdir('work',{recursive:true});await writeFile('work/yorktown-2026-full-simulation.json',JSON.stringify(report,null,2)+'\n');
  const mailHtml=accepted.map((m,i)=>{let visual=m.html??'';for(const logo of m.attachments??[])visual=visual.replaceAll(`cid:${logo.content_id}`,`data:${logo.content_type};base64,${logo.content}`);return `<details><summary>${i+1}. ${escape(m.subject)} · ${escape(m.to)}</summary><pre>${escape(m.text)}</pre>${visual?`<details><summary>Email design preview</summary><iframe sandbox="" style="width:100%;height:900px;border:0" title="Captured email design" srcdoc="${escape(visual)}"></iframe></details>`:''}</details>`;}).join('');
  await writeFile('work/yorktown-2026-full-simulation.html',`<!doctype html><html><head><meta charset="utf-8"><title>Blindcap · 2026 simulation</title><style>body{font:16px/1.6 system-ui;background:#f5f0e6;color:#193e32;max-width:1000px;margin:30px auto;padding:20px}section,details{background:#fff;padding:18px;border-radius:14px;margin:12px 0}h1,h2{font-family:Georgia}summary{cursor:pointer;font-weight:700}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:9px;text-align:left;border-bottom:1px solid #ddd}.notice{background:#ffe4a9;padding:16px;border-radius:12px}@media(max-width:600px){body{padding:10px}table{font-size:12px}}</style></head><body><h1>Blindcap · Yorktown 2026 simulation</h1><p class="notice">SIMULATED DATA ONLY. No real emails sent. No live profiles or events changed. Generated rankings are test inputs, not actual results.</p><section><h2>End-to-end result: PASS</h2><p>12 tasters · 12 bottles · Ice Breaker + 12 → 6 → 3 · 26 captured successful messages · one failed delivery retried safely.</p><p>Production handlers and SQL tested in isolation. Browser navigation, real email inbox delivery and real mobile-device rendering were not exercised.</p></section>${stages.map(s=>`<section><h2>✓ ${escape(s.step)}</h2><p>${escape(s.result)}</p></section>`).join('')}<section><h2>Simulated final results</h2><table><tr><th>Place</th><th>Cup</th><th>Taster</th><th>Bottle</th><th>Proof</th><th>Score</th></tr>${ranks.map(r=>`<tr><td>${r.place}</td><td>${Object.entries(r.cups??{}).map(([round,cup])=>`${round}: ${cup}`).join(' · ')}</td><td>${escape(r.name)}</td><td>${escape(r.bottle)}</td><td>${r.proof}</td><td>${r.score.toFixed(2)}</td></tr>`).join('')}</table></section><h2>Captured communications · nothing delivered</h2><p>Messages below are the actual generated text using isolated identities and historical fixture data. Logo attachment presence was verified with a test image.</p>${mailHtml}</body></html>`);
 }finally{Date.now=realNow;globalThis.fetch=originalFetch;await db.close();}
});
