import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {simulationClient} from './helpers/simulation-db';
import {createEvent,applyCommand,snapshot,isEventAdmin,canArrangeRoster,type Event,type Command} from '../lib/engine';
import {blindAccessChange} from '../lib/blind-access';
import {addHostInvitation,acceptHostInvitation} from '../lib/host-invitation';
import {communityAction} from '../supabase/functions/bourbon-api/community';
import {deliverHostInvitation} from '../supabase/functions/bourbon-api/host-invitation-service';
import {enrollmentAction} from '../supabase/functions/bourbon-api/enrollment';
import ParticipantEnrollment from '../app/components/ParticipantEnrollment';

for(const count of [3,12])test(`blind creator arranges ${count} tasters before host acceptance; acceptance and private submissions proceed in parallel`,async()=>{
 const sql=new PGlite();try{
  await sql.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const name of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql','20261108214337_membership_applications.sql','20261110030659_profile_first_and_last_names.sql','20261110024409_mailing_addresses_and_coadmins.sql','20261110045257_participant_enrollment.sql'])await sql.exec(await readFile(`supabase/migrations/${name}`,'utf8'));
  await sql.exec('alter table bourbon_profiles add column avatar_path text;create table bourbon_editions(event_id uuid,series_id uuid,year integer);');
  const people=['Jeff Organizer','Kim Host','Roxy Taster','Zoe Taster',...Array.from({length:count-3},(_,i)=>`Taster${i+4} Example`)].map((name,i)=>({id:randomUUID(),email:`blind-arrange-${i}@example.test`,name})),[jeff,kim,roxy,zoe]=people;
  for(const [i,p] of people.entries()){await sql.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.id,p.email]);await sql.query("insert into bourbon_profiles(id,username,display_name,email,status,role,first_name,last_name,full_name) values($1,$2,$3,$4,'active',$5,$6,$7,$3)",[p.id,`arranger${i}`,p.name,p.email,i===0?'owner':'member',p.name.split(' ')[0],p.name.split(' ').slice(1).join(' ')]);}
  const participants=people.filter(p=>p.id!==kim.id);const db=simulationClient(sql);let e=createEvent(jeff.id,'Parallel invitations',count);e.workflowVersion=2;e.scoringVersion=2;e.roundFormat='head-to-head';e.cupNumbering='round';
  await sql.query('insert into bourbon_events(id,owner_id,revision,state,member_emails) values($1,$2,0,$3,\'{}\')',[e.id,jeff.id,JSON.stringify(e)]);
  async function save(next:Event){const result=await sql.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(result.rows[0].saved,true);e=(await sql.query<{state:Event}>('select state from bourbon_events where id=$1',[e.id])).rows[0].state;}
  async function command(c:Command,who=jeff){await save(applyCommand(e,who,c));}
  await save(addHostInvitation(blindAccessChange(e,jeff,{status:'active',role:'owner'},{operation:'lock',revision:e.revision,title:e.title,confirmed:true,coordinatorId:kim.id},new Date().toISOString()),kim.id,jeff.id,new Date().toISOString()));
  assert.equal(isEventAdmin(e,jeff),false);assert.equal(canArrangeRoster(e,jeff),true);assert.equal(e.hostInvitations![0].acceptedAt,undefined);
  const captured:any[]=[];const deliver=async(...args:any[])=>{captured.push(args);};await deliverHostInvitation(db,e,kim.id,deliver);assert.equal(captured.length,1);assert.equal(captured[0][0],kim.email);
  const seats=participants.map(p=>({firstName:p.name.split(' ')[0],lastName:p.name.split(' ')[1],email:p.email,accountId:p.id}));await command({type:'roster-save',seats});await command({type:'invite-roster'});
  const sent:any=await enrollmentAction({operation:'send'},db,e,jeff,deliver);assert.equal(sent.sent,count);assert.equal(captured.length,count+1);assert.equal(e.hostInvitations![0].acceptedAt,undefined);for(const mail of captured.slice(1)){assert.match(mail[2],/YOUR NEXT STEPS/);assert.match(mail[2],/Accept your event invitation/);assert.match(mail[2],/Bottle identities stay hidden/);}
  for(const p of participants){const seat=e.participants.find(s=>s.accountId===p.id)!;await communityAction({operation:'accept',eventId:e.id,participantId:seat.id},db,p,new Request('https://blindcap.net/api/community'));await command({type:'bottle-entry',name:`SECRET_BOTTLE_${p.name}`,distillery:'SECRET_DISTILLERY',proof:123},{...p,guestParticipantId:seat.id} as any);await command({type:'bottle-dropoff',delivered:true,confirmed:true},{...p,guestParticipantId:seat.id} as any);}
  const jeffSeat=e.participants.find(s=>s.accountId===jeff.id)!,jeffActor={...jeff,guestParticipantId:jeffSeat.id};const progress:any=await enrollmentAction({operation:'progress'},db,e,jeffActor,deliver);assert.equal(progress.preparationProgress.ready,true);assert.equal(e.hostInvitations![0].acceptedAt,undefined);
  const view={...snapshot(e,jeffActor),preparationProgress:progress.preparationProgress};assert.equal(view.admin,false);assert.equal(view.canArrangeParticipants,true);for(const b of e.bottles.filter(b=>b.ownerId!==jeffSeat.id))assert.ok(!JSON.stringify(view).includes(b.name));assert.ok(view.groups.every(g=>!g.pourGuide));assert.equal(view.results,null);
  const html=renderToStaticMarkup(createElement(ParticipantEnrollment,{e:view,send:async()=>{},refresh:async()=>{},busy:false,rosterOnly:true}));assert.match(html,/Edit participants/);assert.match(html,/Retry unsent invitations/);assert.doesNotMatch(html,/SECRET_|Start Event|Participant bottle details|Physical mailing list|pour sheets/);
  const anotherSeat=e.participants.find(p=>p.accountId===roxy.id)!;assert.throws(()=>applyCommand(e,jeffActor,{type:'bottle-entry',participantId:anotherSeat.id,name:'Tamper',distillery:'x',proof:100}),/own|participant/i);assert.throws(()=>applyCommand(e,jeffActor,{type:'bottle-dropoff',participantId:anotherSeat.id,delivered:true,confirmed:true}),/own/i);
  for(const type of ['start','open','reveal','event-details','setup','roster-adjust'])assert.throws(()=>applyCommand(e,jeffActor,{type}),/Only the event admin/);
  await assert.rejects(enrollmentAction({operation:'host-accept',participantId:jeffSeat.id,confirmed:true},db,e,jeffActor,deliver),/Only event admins/);
  await assert.rejects(enrollmentAction({operation:'send'},db,e,{...roxy,guestParticipantId:e.participants.find(p=>p.accountId===roxy.id)!.id},deliver),/Only event admins/);
  const before=structuredClone(e.bottles),cups=structuredClone(e.groups[0].cupNumbers);await command({type:'roster-save',seats});assert.deepEqual(e.bottles,before);assert.deepEqual(e.groups[0].cupNumbers,cups);const invites=(await sql.query<{status:string}>('select status from bourbon_member_invites where event_id=$1',[e.id])).rows;assert.ok(invites.every(i=>i.status==='accepted'));const retry:any=await enrollmentAction({operation:'send'},db,e,jeffActor,deliver);assert.equal(retry.sent,count);assert.equal(captured.length,count+1);
  await save(acceptHostInvitation(e,kim,e.revision,true,new Date().toISOString()));await command({type:'start'},kim);assert.equal(canArrangeRoster(e,jeff),false);assert.throws(()=>applyCommand(e,jeffActor,{type:'roster-save',seats}),/Only the event admin/);assert.equal(snapshot(e,jeffActor).admin,false);
 }finally{await sql.close();}
});
