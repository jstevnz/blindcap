import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createEvent,applyCommand,snapshot,isEventAdmin,type Actor,type Event,type Command} from '../lib/engine';
import {blindAccessChange} from '../lib/blind-access';
import {addHostInvitation,acceptHostInvitation} from '../lib/host-invitation';
import {eventSummary} from '../lib/event-management';
import {preparationProgress} from '../lib/preparation-progress';
import {communityAction} from '../supabase/functions/bourbon-api/community';
import {enrollmentAction} from '../supabase/functions/bourbon-api/enrollment';
import {assertEventCanStart} from '../supabase/functions/bourbon-api/preparation-service';
import ParticipantEnrollment from '../app/components/ParticipantEnrollment';
import IcebreakerPanel from '../app/components/IcebreakerPanel';
import PreparationProgress from '../app/components/PreparationProgress';
import {hostFocus} from '../lib/host-view';

const jeff:Actor={id:'11111111-1111-4111-8111-111111111111',email:'jeff@example.test'},kim:Actor={id:'22222222-2222-4222-8222-222222222222',email:'kim@example.test'};
const tasters=[{...jeff,firstName:'Jeff',lastName:'Test'},...Array.from({length:11},(_,i)=>({id:`33333333-3333-4333-8333-${String(i+1).padStart(12,'0')}`,email:`taster${i+1}@example.test`,firstName:`Taster${i+1}`,lastName:'Test'}))];

test('12 tasters including a blind site owner see shared statuses only; assigned host cannot start until all three requirements are complete',async()=>{
 const db=new PGlite(),stages:string[]=[];let emailsSent=0;
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const file of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  await db.exec('alter table bourbon_profiles add column first_name text,add column last_name text,add column full_name text,add column avatar_path text;');
  await db.exec(await readFile('supabase/migrations/20261110045257_participant_enrollment.sql','utf8'));
  await db.exec('create table bourbon_editions(event_id uuid,series_id uuid);');
  for(const [i,p] of [...tasters,{...kim,firstName:'Kim',lastName:'Test'}].entries()){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.id,p.email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,role,first_name,last_name) values($1,$2,$3,$4,'active',$5,$3,'Test')",[p.id,`blindtest${i}`,p.firstName,p.email,p.id===jeff.id?'owner':'member']);
  }
  let e=createEvent(jeff.id,'Isolated blind-admin preparation test',12);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='round';
  await db.query('insert into bourbon_events(id,owner_id,state,revision) values($1,$2,$3,$4)',[e.id,jeff.id,JSON.stringify(e),0]);
  async function reload(){e=(await db.query<{state:Event}>('select state from bourbon_events where id=$1',[e.id])).rows[0].state;}
  async function save(next:Event){const result=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(result.rows[0].saved,true);await reload();}
  async function command(c:Command,a=kim){await save(applyCommand(e,a,c));}
  async function actorFor(person:Actor):Promise<Actor>{const grant=(await db.query<{participant_id:string}>('select participant_id from bourbon_guest_access where event_id=$1 and auth_user_id=$2',[e.id,person.id])).rows[0];return {...person,...(grant?{guestParticipantId:grant.participant_id}:{})};}
  const adapter={async rpc(name:string,args:{p_event:string;p_seat:string;p_user:string}){assert.equal(name,'bourbon_accept_member_invite');const result=await db.query<{accepted:boolean}>('select bourbon_accept_member_invite($1,$2,$3) as accepted',[args.p_event,args.p_seat,args.p_user]);return {data:result.rows[0].accepted,error:null};},from(table:string){assert.ok(['bourbon_profiles','bourbon_member_invites','bourbon_editions'].includes(table));let columns='*';const filters:{key:string;value:unknown;many?:boolean}[]=[];const q={select(value:string){assert.ok(value==='*'||/^[a-z_,]+$/.test(value));columns=value;return q;},eq(key:string,value:unknown){assert.match(key,/^[a-z_]+$/);filters.push({key,value});return q;},in(key:string,value:unknown[]){assert.match(key,/^[a-z_]+$/);filters.push({key,value,many:true});return q;},async result(){const where=filters.map((f,i)=>f.many?`${f.key}=any($${i+1})`:`${f.key}=$${i+1}`).join(' and ');return {data:(await db.query(`select ${columns} from ${table}${where?' where '+where:''}`,filters.map(f=>f.value))).rows,error:null};},async maybeSingle(){const result=await q.result();assert.ok(result.data.length<=1);return {data:result.data[0]??null,error:null};},then(onFulfilled:unknown,onRejected:unknown):unknown{return q.result().then(onFulfilled as (v:unknown)=>unknown,onRejected as (v:unknown)=>unknown);}};return q;}} as unknown as SupabaseClient;
  async function welcome(person:Actor){const data=await enrollmentAction({operation:'welcome'},adapter,e,await actorFor(person),async()=>{emailsSent++;throw Error('No email should be sent');});assert.ok('preparationProgress' in data&&data.preparationProgress);return data as Extract<Awaited<ReturnType<typeof enrollmentAction>>,{canConfirmDropoff:boolean}>;}
  async function accept(person:Actor){const seat=e.participants.find(p=>p.accountId===person.id)!;const result=await communityAction({operation:'accept',eventId:e.id,participantId:seat.id},adapter,person,new Request('https://blindcap.net/api/community'));assert.ok('accepted' in result&&result.accepted===true);}
  async function checkEveryone(stage:string){
   const hostWelcome=await welcome(kim),shared=hostWelcome.preparationProgress;assert.equal(shared.rows.length,12);
   for(const person of tasters){
    const data=await welcome(person);
    const status=await enrollmentAction({operation:'progress'},adapter,e,await actorFor(person),async()=>{throw Error('No emails');});assert.ok('preparationProgress' in status&&status.preparationProgress);assert.ok(!('ownBottle' in status));assert.ok(!('bottles' in status));assert.deepEqual(status.preparationProgress.rows.map(row=>[row.participantId,row.accepted,row.bottleSubmitted,row.droppedOff]),data.preparationProgress.rows.map(row=>[row.participantId,row.accepted,row.bottleSubmitted,row.droppedOff]));for(const bottle of e.bottles)assert.ok(!JSON.stringify(status).includes(bottle.name));
    assert.equal(data.admin,false);assert.deepEqual(data.preparationProgress,shared,`${stage}: ${person.firstName} sees a different progress list`);
    const publicHtml=renderToStaticMarkup(createElement(PreparationProgress,{progress:data.preparationProgress}));for(const name of ['Jeff Test','Taster1 Test','Taster11 Test'])assert.ok(publicHtml.includes(name));
    const publicJSON=JSON.stringify(data.preparationProgress);for(const bottle of e.bottles){assert.ok(!publicJSON.includes(bottle.name));assert.ok(!publicJSON.includes(bottle.distillery!));assert.ok(!publicJSON.includes(bottle.id));assert.ok(!publicHtml.includes(bottle.name));}
    assert.ok(!publicJSON.includes('bottleDroppedOffAt'));assert.ok(!publicJSON.includes('@example.test'));
    for(const bottle of e.bottles.filter(b=>e.participants.find(p=>p.id===b.ownerId)?.accountId!==person.id))assert.ok(!JSON.stringify(data).includes(bottle.name),`${stage}: another bottle leaked to ${person.firstName}`);
    if(data.accepted){const view=snapshot(e,await actorFor(person));assert.equal(view.admin,false);assert.equal(view.results,null);assert.ok(view.groups.every(g=>!g.pourGuide));assert.equal(view.icebreaker?.pourGuide??null,null);for(const bottle of e.bottles.filter(b=>e.participants.find(p=>p.id===b.ownerId)?.accountId!==person.id))assert.ok(!JSON.stringify(view).includes(bottle.name));}
   }
   const jeffActor=await actorFor(jeff),card=eventSummary(e,'2026-12-01','Kim Test',jeffActor,{status:'active',role:'owner'});assert.equal(isEventAdmin(e,jeffActor),false);assert.equal(card.managing,false);assert.equal(card.blindParticipation,'blind');assert.equal(card.canDelete,false);assert.equal(card.canUnlockBlind,true);
   const hostView={...snapshot(e,kim),preparationProgress:shared,enrollmentProgress:{confirmed:shared.accepted,complete:shared.submitted}};assert.equal(hostView.admin,true);for(const bottle of e.bottles)assert.ok(JSON.stringify(hostView).includes(bottle.name));
   if(e.phase==='setup'){
    const html=renderToStaticMarkup(createElement(ParticipantEnrollment,{e:hostView,send:async()=>{},refresh:async()=>{},busy:false}));
    const buttons=[...html.matchAll(/<button[^>]*>Start Event →<\/button>/g)];assert.equal(buttons.length,2,`${stage}: start controls must appear above and below preparation`);for(const button of buttons)assert.equal(button[0].includes('disabled'),!shared.ready,`${stage}: start control readiness incorrect`);
    assert.ok(html.indexOf('id="host-pour-sheets"') < html.indexOf('Start Event →'));
    if(html.includes('Your pour sheets are ready'))assert.ok(html.indexOf('Start Event →') < html.indexOf('Your pour sheets are ready'),`${stage}: primary action must precede long pour sheets`);
    if(shared.accepted===12 && shared.submitted===12){
     for(const label of ['Participants &amp; invitation tools','Bottle details &amp; corrections']){const tag=html.match(new RegExp(`<details[^>]*><summary>${label}</summary>`));assert.ok(tag);assert.ok(!tag[0].includes('open='));}
     assert.ok(html.includes('Retry unsent invitations'),'retry remains available inside collapsed tools');
    }
   }else if(e.icebreaker?.status==='waiting'){
    const html=renderToStaticMarkup(createElement(IcebreakerPanel,{event:hostView,busy:false,send:async()=>{},refresh:async()=>{}}));const buttons=[...html.matchAll(/<button[^>]*>START Ice Breaker<\/button>/g)];assert.equal(buttons.length,2);for(const button of buttons)assert.equal(button[0].includes('disabled'),!shared.ready);
    assert.ok(html.indexOf('START Ice Breaker') < html.indexOf('Taster progress'));
    assert.ok(html.lastIndexOf('START Ice Breaker') > html.indexOf('Host-only Ice Breaker pour sheet'));
    assert.equal(hostFocus(hostView),'icebreaker');
   }
   stages.push(stage);return shared;
  }
  async function expectBlocked(stage:string){const progress=await checkEveryone(stage);assert.equal(progress.ready,false);await assert.rejects(assertEventCanStart(adapter,e),/Every taster/);}
  // Explicitly test the real handoff, not a pre-populated blind flag.
  await save(addHostInvitation(blindAccessChange(e,jeff,{status:'active',role:'owner'},{operation:'lock',revision:e.revision,title:e.title,confirmed:true,coordinatorId:kim.id},new Date().toISOString()),kim.id,jeff.id,new Date().toISOString()));
  assert.equal(isEventAdmin(e,jeff),false);assert.equal(isEventAdmin(e,kim),true);assert.equal(snapshot(e,jeff).admin,false);assert.equal(snapshot(e,jeff).canArrangeParticipants,true);
  await save(acceptHostInvitation(e,kim,e.revision,true,new Date().toISOString()));
  await command({type:'icebreaker-config',enabled:true});
  await command({type:'roster-save',seats:tasters.map(p=>({firstName:p.firstName,lastName:p.lastName,email:p.email,accountId:p.id}))});await command({type:'invite-roster'});
  await expectBlocked('All 12 invited, acceptance and submissions pending');
  for(const [i,person] of tasters.slice(0,11).entries()){
   await accept(person);await command({type:'bottle-entry',name:`SECRET_BOURBON_${String(i).padStart(2,'0')}`,distillery:`SECRET_DISTILLER_${String(i).padStart(2,'0')}`,proof:100+i/10},await actorFor(person));await command({type:'bottle-dropoff',delivered:true,confirmed:true},await actorFor(person));
  }
  await expectBlocked('11 complete, final taster has not accepted');
  const last=tasters[11],pendingSeat=e.participants.find(p=>p.accountId===last.id)!;
  const hostAccept=()=>enrollmentAction({operation:'host-accept',participantId:pendingSeat.id,confirmed:true},adapter,e,kim,async()=>{throw Error('No email');});
  await assert.rejects(enrollmentAction({operation:'host-accept',participantId:pendingSeat.id,confirmed:true},adapter,e,await actorFor(jeff),async()=>{}),/Only event admins/);
  await assert.rejects(enrollmentAction({operation:'host-accept',participantId:pendingSeat.id},adapter,e,kim,async()=>{}),/Confirm this participant/);
  await db.query("update bourbon_profiles set status='pending' where id=$1",[last.id]);await assert.rejects(hostAccept(),/active profile/);await db.query("update bourbon_profiles set status='active' where id=$1",[last.id]);
  assert.deepEqual(await hostAccept(),{accepted:true});assert.deepEqual(await hostAccept(),{accepted:true});
  assert.ok((await welcome(last)).accepted);await expectBlocked('Host accepts final participant, bottle submission still required');
  await command({type:'bottle-entry',name:'SECRET_BOURBON_11',distillery:'SECRET_DISTILLER_11',proof:111.1},await actorFor(last));
  await expectBlocked('All accepted and submitted, final physical drop-off pending');
  assert.throws(()=>applyCommand(e,kim,{type:'start'}),/drop-off/);
  const lastSeat=e.participants.find(p=>p.accountId===last.id)!;await command({type:'bottle-dropoff',participantId:lastSeat.id,delivered:true,confirmed:true});
  let progress=await checkEveryone('Host confirms final receipt: all 12 have all required checks');assert.equal(progress.ready,true);await assertEventCanStart(adapter,e);
  // Acceptance alone must remain authoritative even if other checks are already green.
  await db.query("update bourbon_member_invites set status='pending' where event_id=$1 and invitee_id=$2",[e.id,last.id]);await expectBlocked('Acceptance independently pending while bottle and drop-off stay complete');await accept(last);await assertEventCanStart(adapter,e);
  const acceptedRows=await db.query<{participant_id:string;invitee_id:string;status:string}>('select participant_id,invitee_id,status from bourbon_member_invites where event_id=$1',[e.id]);assert.equal(preparationProgress(e,acceptedRows.rows).ready,true);
  const beforeCups=structuredClone(e.groups[0].cupNumbers);await command({type:'start'});await checkEveryone('Start Event routes directly to Ice Breaker with top and bottom start controls');
  await command({type:'bottle-dropoff',delivered:false,confirmed:true},await actorFor(last));await expectBlocked('Delivery undone on prepared screen blocks actual Ice Breaker start');assert.throws(()=>applyCommand(e,kim,{type:'icebreaker-start'}),/drop-off/);
  await command({type:'bottle-dropoff',delivered:true,confirmed:true},await actorFor(last));await assertEventCanStart(adapter,e);await command({type:'icebreaker-start'});
  await assert.rejects(hostAccept(),/before tasting starts/);
  assert.equal(e.icebreaker?.status,'open');assert.deepEqual(e.groups[0].cupNumbers,beforeCups);assert.equal((await welcome(jeff)).admin,false);const blindActor=await actorFor(jeff);assert.throws(()=>applyCommand(e,blindActor,{type:'start'}),/admin/);
  await checkEveryone('Ice Breaker started only after all checks; bourbon details remain blind');assert.equal(emailsSent,0);
  await mkdir('work',{recursive:true});
  await writeFile('work/blind-admin-group-preparation-report.json',JSON.stringify({result:'PASS',tasters:12,siteOwnerMarkedBlind:true,separateHostAssignedAndAccepted:true,stagesChecked:stages,everyTasterSeesSameStatusList:true,otherBottleDetailsHidden:true,blindSiteOwnerHasNoHostControls:true,hostSeesBottleDetails:true,requiredStartChecks:['accepted invitation','complete bottle submission','physical drop-off confirmation'],actualStartGuardTested:true,renderedStartButtonsVerified:true,hostAndTasterDropoffBothTested:true,cupAssignmentsUnchanged:true,liveRecordsChanged:false,realEmailsSent:emailsSent,browserAutomation:false},null,2)+'\n');
 }finally{await db.close();}
});
