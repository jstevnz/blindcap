import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {simulationClient} from './helpers/simulation-db';
import {createEvent,applyCommand,snapshot,isEventAdmin,type Event} from '../lib/engine';
import {setCoAdmins,eventTeam} from '../supabase/functions/bourbon-api/event-team';
import {changeBlindAccess} from '../supabase/functions/bourbon-api/blind-access-service';
import {addHostInvitation} from '../lib/host-invitation';
import {communityAction} from '../supabase/functions/bourbon-api/community';
import {hostInvitationAction} from '../supabase/functions/bourbon-api/host-invitation-service';
import {enrollmentAction} from '../supabase/functions/bourbon-api/enrollment';
import BlindParticipationDialog from '../app/components/BlindParticipationDialog';

test('setup-screen co-admin → saved three-taster roster → explicit inline blind handoff preserves all saved records and seals immediately',async()=>{
 const sql=new PGlite();try{
  await sql.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const name of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql','20261108214337_membership_applications.sql','20261110030659_profile_first_and_last_names.sql','20261110024409_mailing_addresses_and_coadmins.sql','20261110045257_participant_enrollment.sql'])await sql.exec(await readFile(`supabase/migrations/${name}`,'utf8'));
  await sql.exec('alter table bourbon_profiles add column avatar_path text;create table bourbon_editions(event_id uuid,series_id uuid,year integer);');
  const people=['Jeff Stevens','Zoe Host','Roxy Stevens','Tester McTesty'].map((name,i)=>({id:randomUUID(),email:`inline${i}@example.test`,name}));const [jeff,zoe,roxy,tester]=people;
  for(const [i,p] of people.entries()){await sql.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.id,p.email]);await sql.query("insert into bourbon_profiles(id,username,display_name,email,status,role,first_name,last_name,full_name) values($1,$2,$3,$4,'active',$5,$6,$7,$3)",[p.id,`inline${i}`,p.name,p.email,i===0?'owner':'member',p.name.split(' ')[0],p.name.split(' ').slice(1).join(' ')]);}
  const db=simulationClient(sql),membership=(await db.from('bourbon_profiles').select('*').eq('id',jeff.id).single()).data as any;
  let e=createEvent(jeff.id,'Three-person test',3);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='round';
  await sql.query('insert into bourbon_events(id,owner_id,state,revision) values($1,$2,$3,$4)',[e.id,jeff.id,JSON.stringify(e),e.revision]);
  const id=e.id;async function reload(){e=(await sql.query<{state:Event}>('select state from bourbon_events where id=$1',[id])).rows[0].state;}
  async function persist(next:Event){const result=await sql.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(result.rows[0].saved,true);await reload();}
  e=setCoAdmins(e,jeff,membership,[zoe.id],e.revision);e=addHostInvitation(e,zoe.id,jeff.id,new Date().toISOString());await sql.query('update bourbon_events set state=$1,revision=$2 where id=$3',[JSON.stringify(e),e.revision,id]);
  const oldTeam=await eventTeam(db,e,jeff,membership);assert.ok(oldTeam.blindHandoff);assert.equal(isEventAdmin(e,jeff),true); // Co-admin selection alone has never sealed access.
  const tasters=[jeff,roxy,tester];await persist(applyCommand(e,jeff,{type:'roster-save',seats:tasters.map(p=>({accountId:p.id,email:p.email,firstName:p.name.split(' ')[0],lastName:p.name.split(' ').slice(1).join(' ')}))}));await persist(applyCommand(e,jeff,{type:'invite-roster'}));
  // One taster has already accepted and submitted; preservation is checked against actual SQL rows.
  const rSeat=e.participants.find(p=>p.accountId===roxy.id)!;
  await communityAction({operation:'accept',eventId:id,participantId:rSeat.id},db,roxy,new Request('https://blindcap.net'));
  await persist(applyCommand(e,{...roxy,guestParticipantId:rSeat.id},{type:'bottle-entry',name:'OTHER TASTER PRIVATE BOURBON',distillery:'Private distillery',proof:110}));
  const before=structuredClone(e),invites=(await sql.query('select * from bourbon_member_invites where event_id=$1 order by participant_id',[id])).rows,grants=(await sql.query('select * from bourbon_guest_access where event_id=$1 order by participant_id',[id])).rows;
  const sent:any[]=[];const deliver=async(...args:any[])=>{sent.push(args);};
  await assert.rejects(changeBlindAccess(db,e,jeff,membership,{operation:'lock',revision:oldTeam.revision,title:e.title,confirmed:true,coordinatorId:zoe.id},deliver),/Review this event/);assert.equal(sent.length,0);
  const team=await eventTeam(db,e,jeff,membership);assert.equal(team.blindHandoff!.revision,e.revision);
  const html=renderToStaticMarkup(createElement(BlindParticipationDialog,{event:team.blindHandoff!,initialCoordinator:{id:zoe.id,name:zoe.name},mode:'lock',busy:false,error:'',onCancel:()=>{},onConfirm:()=>{}}));assert.match(html,/Zoe Host/);assert.match(html,/saved participants and invitations stay intact/);assert.match(html,/Assign host &amp; seal my access/);
  const sealed=await changeBlindAccess(db,e,jeff,membership,{operation:'lock',revision:e.revision,title:e.title,confirmed:true,coordinatorId:zoe.id},deliver);assert.equal(sealed.hostEmailWarning,undefined);assert.equal(sealed.blindParticipation,'blind');assert.equal(sealed.nextUrl,`/event/${id}?participants=1`);await reload();
  assert.equal(isEventAdmin(e,jeff),false);assert.equal(isEventAdmin(e,zoe),true);assert.deepEqual(e.participants,before.participants);assert.deepEqual(e.bottles,before.bottles);assert.deepEqual(e.groups,before.groups);assert.deepEqual(e.preparedCupNumbers,before.preparedCupNumbers);
  assert.deepEqual((await sql.query('select * from bourbon_member_invites where event_id=$1 order by participant_id',[id])).rows,invites);assert.deepEqual((await sql.query('select * from bourbon_guest_access where event_id=$1 order by participant_id',[id])).rows,grants);
  assert.equal(sent.length,1);assert.equal(sent[0][0],zoe.email);assert.match(sent[0][2],/Jeff Stevens.*sealed/);assert.equal(e.hostInvitations!.find(i=>i.recipientId===zoe.id)!.acceptedAt,undefined);
  await assert.rejects(eventTeam(db,e,jeff,membership),/Only event admins/);
  const jSeat=e.participants.find(p=>p.accountId===jeff.id)!;const pending:any=await enrollmentAction({operation:'welcome'},db,e,jeff,deliver);assert.equal(pending.accepted,false);assert.doesNotMatch(JSON.stringify(pending),/OTHER TASTER PRIVATE BOURBON|Private distillery/);
  await communityAction({operation:'accept',eventId:id,participantId:jSeat.id},db,jeff,new Request('https://blindcap.net'));
  const blind={...jeff,guestParticipantId:jSeat.id};const view=snapshot(e,blind);assert.equal(view.admin,false);assert.equal(view.blindParticipation,'blind');assert.doesNotMatch(JSON.stringify(view),/OTHER TASTER PRIVATE BOURBON/);assert.throws(()=>applyCommand(e,blind,{type:'event-details',eventDetails:{}}),/Only the event admin/);
  await hostInvitationAction(db,e,zoe,{operation:'accept',revision:e.revision,confirmed:true});await reload();assert.equal(isEventAdmin(e,jeff),false);assert.ok(e.hostInvitations?.find(i=>i.recipientId===zoe.id)?.acceptedAt);assert.match(JSON.stringify(snapshot(e,zoe)),/OTHER TASTER PRIVATE BOURBON/);
 }finally{await sql.close();}
});
