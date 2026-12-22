import test from 'node:test';
import assert from 'node:assert/strict';
import {createEvent,applyCommand,snapshot,authorized,rosterCanChange,type Event} from '../lib/engine';
import {newIcebreaker} from '../lib/icebreaker';
import {tournamentPlan} from '../lib/tournament';
const host={id:'11111111-1111-4111-8111-111111111111',email:'host@example.com'};
function setup(n=12,ready=true){let e=createEvent(host.id,'Contingency',n);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='round';e.icebreaker=newIcebreaker();for(let slot=0;slot<n;slot++)e=applyCommand(e,host,{type:'roster-seat',slot,firstName:'Taster',lastName:String(slot),email:`t${slot}@example.com`,accountId:`22222222-2222-4222-8222-${String(slot).padStart(12,'0')}`});e=applyCommand(e,host,{type:'invite-roster'});if(ready)for(const p of e.participants)e=applyCommand(e,host,{type:'bottle-entry',participantId:p.id,name:`Bourbon ${p.slot}`,distillery:'Distillery',proof:100});if(ready)for(const p of e.participants)e=applyCommand(e,host,{type:"bottle-dropoff",participantId:p.id,delivered:true,confirmed:true});return e;}
function adjust(e:Event,participantIds:string[],mode='remove',actor=host){return applyCommand(e,actor,{type:'roster-adjust',participantIds,mode,confirmed:true});}
test('one withdrawal changes 12 to 11 without changing the surviving seats, bottles or cup assignments',()=>{
 const e=setup(),departing=e.participants[5],before=e.groups[0].cupNumbers!;
 const next=adjust(e,[departing.id]);assert.equal(next.tasterCount,11);assert.equal(next.participants.length,11);assert.equal(next.bottles.length,11);assert.equal(next.rosterInvited,true);assert.equal(next.phase,'setup');assert.equal(next.revision,e.revision+1);
 for(const b of next.bottles){assert.equal(next.groups[0].cupNumbers![b.id],before[b.id]);assert.deepEqual(b,e.bottles.find(x=>x.id===b.id));}
 assert.deepEqual(next.participants.map(p=>p.id),e.participants.filter(p=>p.id!==departing.id).map(p=>p.id));assert.deepEqual(next.participants.map(p=>p.slot),Array.from({length:11},(_,i)=>i));
 assert.equal(authorized(next,{id:departing.accountId!,email:departing.email,guestParticipantId:departing.id}),false);
 assert.deepEqual(snapshot(next,host).plan,tournamentPlan(11,2));assert.equal(snapshot(next,host).canAdjustRoster,true);
});
test('batch withdrawals before or after preparation use the new plan and can cross round-count thresholds',()=>{
 for(const ready of [false,true])for(const n of [3,5,12,16])for(let remaining=2;remaining<n;remaining++){
  const e=setup(n,ready),next=adjust(e,e.participants.slice(remaining).map(p=>p.id));assert.equal(next.tasterCount,remaining);assert.equal(next.participants.length,remaining);assert.equal(next.bottles.length,ready?remaining:0);assert.deepEqual(snapshot(next,host).plan,tournamentPlan(remaining,2));
 }
 const e=applyCommand(setup(5),host,{type:'start'}),next=adjust(e,[e.participants[0].id]);assert.equal(next.phase,'setup');assert.equal(snapshot(next,host).plan.semifinal.length,0);assert.equal(next.icebreaker?.status,'waiting');
});
test('multiple replacement seats keep count, revoke old seats and allocate available cups without moving remaining bottles',()=>{
 let e=setup(4);const old=e.participants.slice(1,3),removedBottles=e.bottles.filter(b=>old.some(p=>p.id===b.ownerId)),before={...e.groups[0].cupNumbers};
 e=adjust(e,old.map(p=>p.id),'replace');assert.equal(e.tasterCount,4);assert.equal(e.participants.length,2);assert.equal(e.bottles.length,2);assert.equal(e.groups.length,0);assert.throws(()=>applyCommand(e,host,{type:'start'}));
 for(const [i,p] of old.entries()){e=applyCommand(e,host,{type:'roster-seat',slot:p.slot,firstName:'Replacement',lastName:String(i),email:`replacement${i}@example.com`});const replacement=e.participants.find(x=>x.slot===p.slot)!;assert.notEqual(replacement.id,p.id);e=applyCommand(e,host,{type:'bottle-entry',participantId:replacement.id,name:'Replacement bottle',distillery:'New',proof:110});}
 assert.equal(e.participants.length,4);assert.equal(e.groups.length,1);assert.equal(new Set(Object.values(e.groups[0].cupNumbers!)).size,4);
 for(const b of e.bottles.filter(b=>before[b.id]))assert.equal(e.groups[0].cupNumbers![b.id],before[b.id]);
 assert.ok(removedBottles.every(b=>!e.bottles.some(x=>x.id===b.id)));
});
test('withdrawals require host authorization, explicit confirmation, valid unique selections and at least two tasters',()=>{
 const e=setup(3),p=e.participants[0],actor={id:p.accountId!,email:p.email,guestParticipantId:p.id};
 assert.throws(()=>adjust(e,[p.id],'remove',actor),/admin/);assert.throws(()=>adjust(e,[p.id,p.id]),/distinct/);assert.throws(()=>adjust(e,[]),/distinct/);assert.throws(()=>adjust(e,['missing']),/distinct/);assert.throws(()=>adjust(e,[p.id],'bad'),/Choose fewer/);assert.throws(()=>applyCommand(e,host,{type:'roster-adjust',participantIds:[p.id],mode:'remove'}),/Confirm/);assert.throws(()=>adjust(e,e.participants.slice(0,2).map(p=>p.id)),/at least two/);
 const blind={...e,blindParticipantIds:[host.id]};assert.throws(()=>adjust(blind,[p.id]),/not invited/);
 const two=setup(2),replace=adjust(two,two.participants.map(p=>p.id),'replace');assert.equal(replace.tasterCount,2);assert.equal(replace.participants.length,0);
});
test('all roster changes lock as soon as either the Ice Breaker or a bourbon round starts',()=>{
 let e=applyCommand(setup(3),host,{type:'start'}),ids=[e.participants[0].id];
 const ice=applyCommand(e,host,{type:'icebreaker-start'});assert.equal(rosterCanChange(ice),false);assert.throws(()=>adjust(ice,ids),/lock once/);
 delete e.icebreaker;e=applyCommand(e,host,{type:'open',groupId:e.groups[0].id});assert.equal(rosterCanChange(e),false);assert.throws(()=>adjust(e,ids,'replace'),/lock once/);
});
test('every supported reduced field can complete all rounds with one final ranking per remaining bottle',()=>{
 for(let count=2;count<=15;count++){
  let e=setup(count+1);e=adjust(e,[e.participants.at(-1)!.id]);delete e.icebreaker;e=applyCommand(e,host,{type:'start'});
  while(e.phase!=='complete'){
   const g=e.groups.find(g=>g.status==='waiting')!;assert.ok(g);e=applyCommand(e,host,{type:'open',groupId:g.id});
   for(const p of e.participants){const actor={id:p.accountId!,email:p.email,guestParticipantId:p.id},view=snapshot(e,actor).groups.find(x=>x.id===g.id)!;e=applyCommand(e,actor,{type:'ballot',groupId:g.id,entries:view.bottleIds.map((bottleId,index)=>({bottleId,rank:index+1,anotherRound:true,aroma:1+Math.min(4,index),flavor:1+Math.min(4,Math.max(0,index-4)),smoothness:1+Math.min(4,Math.max(0,index-8)),enjoyment:1+Math.min(4,Math.max(0,index-12))}))});}
   e=applyCommand(e,host,{type:'close',groupId:g.id});
   if(g.stage==='final')e=applyCommand(e,host,{type:'finish'});else e=applyCommand(e,host,{type:'advance'});
  }
  e=applyCommand(e,host,{type:'reveal'});const results=snapshot(e,host).results!;assert.equal(results.length,count);assert.deepEqual(results.map(r=>r.place),Array.from({length:count},(_,i)=>i+1));assert.ok(results.every(r=>r.score>=0&&r.score<=100));
 }
});
test('the existing atomic save preserves accepted invitations and revokes only withdrawn seats, including guest and reserved access',async()=>{
 const {PGlite}=await import('@electric-sql/pglite'),{readFile}=await import('node:fs/promises');const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const name of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql'])await db.exec(await readFile(`supabase/migrations/${name}`,'utf8'));
  await db.exec('alter table bourbon_profiles add column first_name text,add column last_name text,add column full_name text;');
  await db.exec(await readFile('supabase/migrations/20261110045257_participant_enrollment.sql','utf8'));
  let e=setup(4);const original=structuredClone(e),survivor=e.participants[0],withdrawn=e.participants[1],reserved=e.participants[2],other=e.participants[3];delete reserved.accountId;
  for(const [i,p] of [{accountId:host.id,email:host.email},...original.participants].entries()){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[p.accountId,p.email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,first_name,last_name) values($1,$2,$2,$3,'active','Test','Person')",[p.accountId,`person${i}`,p.email]);
  }
  await db.query('insert into bourbon_events(id,owner_id,state,revision,member_emails) values($1,$2,$3,$4,$5)',[e.id,host.id,JSON.stringify(e),e.revision,e.participants.map(p=>p.email)]);
  for(const p of e.participants.filter(p=>p.accountId))await db.query("insert into bourbon_member_invites(event_id,participant_id,invitee_id,invited_by,status,email_sent_at) values($1,$2,$3,$4,'accepted','2026-12-01')",[e.id,p.id,p.accountId,host.id]);
  await db.query("insert into bourbon_reserved_participants(event_id,participant_id,email,first_name,last_name) values($1,$2,$3,'Reserved','Person')",[e.id,reserved.id,reserved.email]);
  await db.query('insert into bourbon_guest_access(event_id,participant_id,auth_user_id) values($1,$2,$3)',[e.id,withdrawn.id,withdrawn.accountId]);
  const before=(await db.query('select * from bourbon_member_invites where participant_id in ($1,$2) order by participant_id',[survivor.id,other.id])).rows;
  async function save(next:Event){const result=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(result.rows[0].saved,true);e=next;}
  await save(adjust(e,[withdrawn.id,reserved.id]));assert.equal(e.tasterCount,2);
  assert.deepEqual((await db.query('select * from bourbon_member_invites order by participant_id')).rows,before);
  assert.equal((await db.query('select * from bourbon_reserved_participants')).rows.length,0);assert.equal((await db.query('select * from bourbon_guest_access')).rows.length,0);
  assert.equal((await db.query('select * from bourbon_profiles')).rows.length,5);
  await save(adjust(e,[survivor.id],'replace'));
  await save(applyCommand(e,host,{type:'roster-seat',slot:survivor.slot,firstName:'Replacement',lastName:'Person',email:withdrawn.email,accountId:withdrawn.accountId}));
  const invites=(await db.query<{participant_id:string;status:string;email_sent_at:string|null}>('select participant_id,status,email_sent_at from bourbon_member_invites')).rows;
  assert.equal(invites.find(i=>i.participant_id===other.id)?.status,'accepted');const replacement=invites.find(i=>i.participant_id!==other.id)!;assert.equal(replacement.status,'pending');assert.equal(replacement.email_sent_at,null);assert.notEqual(replacement.participant_id,survivor.id);
  const stale=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,original.revision,JSON.stringify(original),original.participants.map(p=>p.email)]);assert.equal(stale.rows[0].saved,false);
 }finally{await db.close();}
});
