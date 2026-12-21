import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createEvent,applyCommand,snapshot,type Event,type Actor,type Command} from '../lib/engine';
import {eventSummary} from '../lib/event-management';
import {eventReturn} from '../lib/portal-events';
import {assertEventCanStart} from '../supabase/functions/bourbon-api/preparation-service';
import {preparationProgress} from '../lib/preparation-progress';
import {communityAction} from '../supabase/functions/bourbon-api/community';
import {enrollmentAction} from '../supabase/functions/bourbon-api/enrollment';
import EventInMotion from '../app/components/EventInMotion';
import TasterPreparationSteps from '../app/components/TasterPreparationSteps';
import ParticipantEnrollment from '../app/components/ParticipantEnrollment';

const host:Actor={id:'11111111-1111-4111-8111-111111111111',email:'host@example.test'};
const people=['Avery','Blair','Casey'].map((firstName,i)=>({firstName,lastName:'Test',accountId:`22222222-2222-4222-8222-${String(i+1).padStart(12,'0')}`,email:`${firstName.toLowerCase()}@example.test`}));

test('accepted invitation → saved bottle → physical drop-off updates the rendered homepage and host view from persisted records',async()=>{
 const db=new PGlite();let emailsSent=0;
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const file of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  await db.exec('alter table bourbon_profiles add column first_name text,add column last_name text,add column full_name text,add column avatar_path text;');
  await db.exec(await readFile('supabase/migrations/20261110045257_participant_enrollment.sql','utf8'));
  // No series is linked; this fixture supports the welcome handler's optional series lookup.
  await db.exec('create table bourbon_editions(event_id uuid,series_id uuid);');
  for(const [i,p] of [{accountId:host.id,email:host.email,firstName:'Host',lastName:'Test'},...people].entries()){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.accountId,p.email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,first_name,last_name) values($1,$2,$3,$4,'active',$3,'Test')",[p.accountId,`flowtest${i}`,p.firstName,p.email]);
  }
  let e=createEvent(host.id,'Isolated taster preparation test',3);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='fixed';
  await db.query('insert into bourbon_events(id,owner_id,state,revision) values($1,$2,$3,$4)',[e.id,host.id,JSON.stringify(e),e.revision]);
  async function reload(){e=(await db.query<{state:Event}>('select state from bourbon_events where id=$1',[e.id])).rows[0].state;}
  async function actorFor(i:number):Promise<Actor>{const p=people[i],grant=(await db.query<{participant_id:string}>('select participant_id from bourbon_guest_access where event_id=$1 and auth_user_id=$2',[e.id,p.accountId])).rows[0];return {id:p.accountId,email:p.email,...(grant?{guestParticipantId:grant.participant_id}:{})};}
  async function command(c:Command,a=host){const next=applyCommand(e,a,c),saved=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(saved.rows[0].saved,true);await reload();}
  async function accept(i:number){const p=e.participants.find(p=>p.accountId===people[i].accountId)!;const result=await communityAction({operation:'accept',eventId:e.id,participantId:p.id},adapter,await actorFor(i),new Request('https://blindcap.net/api/community'));assert.ok('accepted' in result&&result.accepted===true);}
  // Query adapter executes real SQL for the unchanged production welcome handler.
  const adapter={async rpc(name:string,args:{p_event:string;p_seat:string;p_user:string}){assert.equal(name,'bourbon_accept_member_invite');const result=await db.query<{accepted:boolean}>('select bourbon_accept_member_invite($1,$2,$3) as accepted',[args.p_event,args.p_seat,args.p_user]);return {data:result.rows[0].accepted,error:null};},from(table:string){assert.ok(['bourbon_profiles','bourbon_member_invites','bourbon_editions'].includes(table));let columns='*';const filters:{key:string;value:unknown;many?:boolean}[]=[];const q={select(value:string){assert.ok(value==='*'||/^[a-z_,]+$/.test(value));columns=value;return q;},eq(key:string,value:unknown){assert.match(key,/^[a-z_]+$/);filters.push({key,value});return q;},in(key:string,value:unknown[]){filters.push({key,value,many:true});return q;},async result(){const where=filters.map((f,i)=>f.many?`${f.key}=any($${i+1})`:`${f.key}=$${i+1}`).join(' and ');return {data:(await db.query(`select ${columns} from ${table}${where?' where '+where:''}`,filters.map(f=>f.value))).rows,error:null};},async maybeSingle(){const result=await q.result();assert.ok(result.data.length<=1);return {data:result.data[0]??null,error:null};},then(onFulfilled:unknown,onRejected:unknown):unknown{return q.result().then(onFulfilled as (v:unknown)=>unknown,onRejected as (v:unknown)=>unknown);}};return q;}} as unknown as SupabaseClient;
  async function welcome(i=0){const result=await enrollmentAction({operation:'welcome'},adapter,e,await actorFor(i),async()=>{emailsSent++;throw Error('This test must not send emails');});assert.ok('canConfirmDropoff' in result&&typeof result.canConfirmDropoff==='boolean');return result as Extract<Awaited<ReturnType<typeof enrollmentAction>>,{canConfirmDropoff:boolean}>;}
  async function home(i=0){const row=eventSummary(e,'2026-12-01','Host Test',await actorFor(i),{status:'active',role:'member'});return {row,target:eventReturn(row),html:row.canOpen?renderToStaticMarkup(createElement(EventInMotion,{event:row})):''};}
  async function hostView(){const invites=(await db.query<{participant_id:string;invitee_id:string;status:string}>('select participant_id,invitee_id,status from bourbon_member_invites where event_id=$1',[e.id])).rows;const view={...snapshot(e,host),preparationProgress:preparationProgress(e,invites),enrollmentProgress:{confirmed:invites.filter(i=>i.status==='accepted').length,complete:e.bottles.length}};return {view,html:renderToStaticMarkup(createElement(ParticipantEnrollment,{e:view,send:async()=>{},refresh:async()=>{},busy:false}))};}
  await command({type:'roster-save',seats:people});await command({type:'invite-roster'});
  for(const i of [1,2]){await accept(i);await command({type:'bottle-entry',name:`Private bottle ${i}`,distillery:'Private distillery',proof:100+i},await actorFor(i));}
  const originalOthers=structuredClone(e.participants.slice(1)),originalOtherBottles=structuredClone(e.bottles);
  await assert.rejects(assertEventCanStart(adapter,e),/Every taster/);
  const beforeInvite=(await db.query<{participant_id:string;invitee_id:string;status:string}>('select participant_id,invitee_id,status from bourbon_member_invites where event_id=$1 and invitee_id=$2',[e.id,people[0].accountId])).rows[0];assert.equal(beforeInvite.status,'pending');
  let data=await welcome();assert.equal(data.accepted,false);assert.equal(data.ownBottle,null);assert.equal((await home()).row.canOpen,false);
  const checklist=renderToStaticMarkup(createElement(TasterPreparationSteps,{accepted:false,bottleSubmitted:false,bottleDroppedOff:false}));assert.match(checklist,/is-next[^>]*aria-current="step"[^>]*><span[^>]*>●<\/span><span>Accept invitation/);
  await accept(0);await reload();data=await welcome();let card=await home();assert.equal(data.accepted,true);assert.equal(data.ownBottle,null);assert.equal(card.target.action,'Submit your bottle');assert.match(card.target.href,/#submit-bottle$/);assert.match(card.html,/Next: submit your bottle/);assert.equal((card.html.match(/is-done/g)??[]).length,1);
  let hostScreen=await hostView();assert.match(hostScreen.html,/Drop-off not confirmed/);assert.ok(!hostScreen.html.includes('✓ Dropped off'));
  const acceptedActor=await actorFor(0);assert.throws(()=>applyCommand(e,acceptedActor,{type:'bottle-dropoff',delivered:true,confirmed:true}),/Submit your bottle/);
  await command({type:'bottle-entry',name:'Avery’s Test Bourbon',distillery:'Test Distillery',proof:110},await actorFor(0));
  await assert.rejects(assertEventCanStart(adapter,e),/Every taster/);
  data=await welcome();card=await home();assert.equal(data.ownBottle?.name,'Avery’s Test Bourbon');assert.equal(data.bottleDroppedOffAt,null);assert.equal(data.preparationProgress.rows.find(r=>r.name==='Avery Test')?.bottleSubmitted,true);assert.equal(data.preparationProgress.rows.find(r=>r.name==='Avery Test')?.droppedOff,false);assert.ok(!JSON.stringify(data.preparationProgress).includes('Private bottle'));assert.equal(card.target.action,'Confirm bottle drop-off');assert.match(card.target.href,/#bottle-drop-off$/);assert.equal((card.html.match(/is-done/g)??[]).length,2);assert.match(card.html,/Bottle details saved/);
  hostScreen=await hostView();assert.match(hostScreen.html,/Avery’s Test Bourbon/);assert.match(hostScreen.html,/Drop-off not confirmed/);assert.match(hostScreen.html,/0\/3 drop-offs confirmed/);
  const cups=structuredClone(e.groups[0].cupNumbers);
  await command({type:'bottle-dropoff',delivered:true,confirmed:true},await actorFor(0));
  data=await welcome();card=await home();assert.ok(data.bottleDroppedOffAt);assert.equal(data.preparationProgress.rows.find(r=>r.name==='Avery Test')?.droppedOff,true);assert.equal(data.preparationProgress.ready,false);assert.equal(card.target.action,'Open your event');assert.match(card.target.status,/Ready/);assert.equal((card.html.match(/is-done/g)??[]).length,3);assert.ok(!card.html.includes('aria-current="step"'));
  hostScreen=await hostView();assert.match(hostScreen.html,/Avery[^<]*Avery’s Test Bourbon[^<]*✓ Dropped off/);assert.match(hostScreen.html,/1\/3 drop-offs confirmed/);assert.equal(hostScreen.view.participants.filter(p=>'bottleDroppedOffAt' in p&&p.bottleDroppedOffAt).length,1);
  const timestamp=data.bottleDroppedOffAt;
  // Reconstruct the signed-in identity and reload all records, as when opening the app again.
  await reload();assert.equal((await welcome()).bottleDroppedOffAt,timestamp);assert.match((await home()).target.status,/Ready/);assert.match((await hostView()).html,/1\/3 drop-offs confirmed/);
  assert.deepEqual(e.groups[0].cupNumbers,cups);assert.deepEqual(e.participants.slice(1),originalOthers);for(const bottle of originalOtherBottles)assert.deepEqual(e.bottles.find(b=>b.id===bottle.id),bottle);
  const other=snapshot(e,await actorFor(1));assert.ok(other.participants.every(p=>!('bottleDroppedOffAt' in p)));assert.equal((await home(1)).row.preparation?.bottleDroppedOff,false);
  await command({type:'bottle-dropoff',delivered:false,confirmed:true},await actorFor(0));assert.equal((await home()).target.action,'Confirm bottle drop-off');assert.match((await hostView()).html,/0\/3 drop-offs confirmed/);
  await command({type:'bottle-dropoff',participantId:e.participants[0].id,delivered:true,confirmed:true});assert.match((await home()).target.status,/Ready/);assert.match((await hostView()).html,/1\/3 drop-offs confirmed/);
  assert.equal((await welcome()).preparationProgress.ready,false);assert.throws(()=>applyCommand(e,host,{type:'start'}),/drop-off/);for(const person of e.participants.filter(p=>!p.bottleDroppedOffAt))await command({type:'bottle-dropoff',participantId:person.id,delivered:true,confirmed:true});assert.equal((await welcome()).preparationProgress.ready,true);await assertEventCanStart(adapter,e);await db.query("update bourbon_member_invites set status='pending' where event_id=$1 and invitee_id=$2",[e.id,people[1].accountId]);await assert.rejects(assertEventCanStart(adapter,e),/Every taster/);await db.query("update bourbon_member_invites set status='accepted' where event_id=$1 and invitee_id=$2",[e.id,people[1].accountId]);await assertEventCanStart(adapter,e);await db.query("update bourbon_profiles set status='suspended' where id=$1",[people[1].accountId]);await assert.rejects(assertEventCanStart(adapter,e),/active approved profile/);await db.query("update bourbon_profiles set status='active' where id=$1",[people[1].accountId]);await assertEventCanStart(adapter,e);
  await command({type:'start'});await command({type:'open',groupId:e.groups[0].id});assert.equal((await home()).row.preparation,null);assert.match((await home()).target.href,/resume=current/);assert.equal((await welcome()).canConfirmDropoff,false);assert.equal(emailsSent,0);
  await mkdir('work',{recursive:true});
  await writeFile('work/taster-preparation-flow-report.json',JSON.stringify({result:'PASS',coverage:'Persisted invitation acceptance, production welcome handler, event commands, rendered homepage card/checklist and rendered host participant screen',steps:['Pending invitation → accept invitation','Accepted → Submit your bottle (one check)','Bottle saved → Confirm bottle drop-off (two checks)','Delivery confirmed → Ready / waiting for host (three checks)','Host shows the correct taster as dropped off and count 1/3','Reload retains confirmation and next step','Undo and host receipt confirmation update both views','Host starts Round 1 → homepage returns to live tasting'],unrelatedParticipantsChanged:false,cupNumbersChanged:false,realEmailsSent:emailsSent,liveRecordsChanged:false,browserAutomation:false},null,2)+'\n');
 }finally{await db.close();}
});
