import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createEvent,applyCommand,snapshot,authorized,type Event,type Actor} from '../lib/engine';
import {newIcebreaker} from '../lib/icebreaker';
import {replacementPours} from '../lib/replacement-pours';

const host:Actor={id:'11111111-1111-4111-8111-111111111111',email:'host@example.test'};
const profileId=(n:number)=>`22222222-2222-4222-8222-${String(n).padStart(12,'0')}`;

test('12 accepted tasters → three withdrawals → one replacement → all rounds and reveal, preserving the other nine original records',async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');");
  for(const file of ['202611070001_events.sql','202611070002_guest_invites.sql','20261108201018_community_accounts.sql'])await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
  await db.exec('alter table bourbon_profiles add column first_name text,add column last_name text,add column full_name text;');
  await db.exec(await readFile('supabase/migrations/20261110045257_participant_enrollment.sql','utf8'));
  for(let n=0;n<=13;n++){
   const id=n===0?host.id:profileId(n),email=n===0?host.email:`taster${n}@example.test`;
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email]);
   await db.query("insert into bourbon_profiles(id,username,display_name,email,status,first_name,last_name) values($1,$2,$3,$4,'active',$3,'Test')",[id,`testperson${n}`,n===13?'Replacement':`Taster ${n}`,email]);
  }
  let e=createEvent(host.id,'Isolated 12-taster contingency verification',12);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='round';e.icebreaker=newIcebreaker();
  await db.query('insert into bourbon_events(id,owner_id,state,revision) values($1,$2,$3,$4)',[e.id,host.id,JSON.stringify(e),e.revision]);
  async function save(next:Event){const result=await db.query<{saved:boolean}>('select save_bourbon_enrollment_event($1,$2,$3,$4) as saved',[e.id,e.revision,JSON.stringify(next),next.participants.map(p=>p.email)]);assert.equal(result.rows[0].saved,true);e=(await db.query<{state:Event}>('select state from bourbon_events where id=$1',[e.id])).rows[0].state;}
  async function command(c:Parameters<typeof applyCommand>[2],actor=host){await save(applyCommand(e,actor,c));}
  async function accept(seatId:string,userId:string){const result=await db.query<{accepted:boolean}>('select bourbon_accept_member_invite($1,$2,$3) as accepted',[e.id,seatId,userId]);assert.equal(result.rows[0].accepted,true);}
  async function actorFor(userId:string,email:string):Promise<Actor>{const grant=(await db.query<{participant_id:string}>('select participant_id from bourbon_guest_access where event_id=$1 and auth_user_id=$2',[e.id,userId])).rows[0];return {id:userId,email,...(grant?{guestParticipantId:grant.participant_id}:{})};}
  async function invitations(){return (await db.query<{participant_id:string;status:string;email_sent_at:Date|null}>('select * from bourbon_member_invites where event_id=$1 order by participant_id',[e.id])).rows;}
  async function grants(){return (await db.query<{participant_id:string;auth_user_id:string}>('select * from bourbon_guest_access where event_id=$1 order by participant_id',[e.id])).rows;}
  await command({type:'roster-save',seats:Array.from({length:12},(_,i)=>({firstName:`Taster ${i+1}`,lastName:'Test',email:`taster${i+1}@example.test`,accountId:profileId(i+1)}))});
  await command({type:'invite-roster'});
  // A fixed sent marker stands in for delivery; no provider or real recipients are contacted.
  await db.query("update bourbon_member_invites set email_sent_at='2026-12-01T12:00:00Z' where event_id=$1",[e.id]);
  for(const p of e.participants){await accept(p.id,p.accountId!);await command({type:'bottle-entry',name:`Original Bourbon ${p.slot!+1}`,distillery:`Distillery ${p.slot!+1}`,proof:90+p.slot!},await actorFor(p.accountId!,p.email));await command({type:'bottle-dropoff',delivered:true,confirmed:true},await actorFor(p.accountId!,p.email));}
  assert.equal(e.groups.length,1);assert.equal(e.participants.length,12);assert.equal((await invitations()).filter(i=>i.status==='accepted').length,12);
  await command({type:'start'}); // Ready screen/pour sheet; nothing has opened yet.
  assert.ok(e.groups.every(g=>g.status==='waiting'));assert.equal(e.icebreaker?.status,'waiting');
  const baseline=structuredClone(e),baselineInvites=await invitations(),baselineGrants=await grants(),baselineCups={...e.groups[0].cupNumbers};
  const withdrawn=[baseline.participants[1],baseline.participants[5],baseline.participants[9]],withdrawnIds=new Set(withdrawn.map(p=>p.id));
  const survivors=baseline.participants.filter(p=>!withdrawnIds.has(p.id));
  async function verifySurvivors(stage:string){
   const invites=await invitations(),currentGrants=await grants();
   for(const original of survivors){
    const current=e.participants.find(p=>p.id===original.id)!;assert.ok(current,`${stage}: existing participant missing`);assert.deepEqual({...current,slot:original.slot},original,`${stage}: participant identity changed`);
    const bottle=baseline.bottles.find(b=>b.ownerId===original.id)!;assert.deepEqual(e.bottles.find(b=>b.id===bottle.id),bottle,`${stage}: bottle changed`);
    assert.equal(snapshot(e,host).rosterCupNumbers![original.id],baselineCups[bottle.id],`${stage}: Cup # changed`);
    assert.deepEqual(invites.find(i=>i.participant_id===original.id),baselineInvites.find(i=>i.participant_id===original.id),`${stage}: invitation/status/sent marker changed`);
    assert.deepEqual(currentGrants.find(g=>g.participant_id===original.id),baselineGrants.find(g=>g.participant_id===original.id),`${stage}: accepted access changed`);
    assert.equal(authorized(e,await actorFor(current.accountId!,current.email)),true);
   }
  }
  // Two withdrawals reduce the planned size; the third retains one replacement seat.
  await command({type:'roster-adjust',participantIds:withdrawn.slice(0,2).map(p=>p.id),mode:'remove',confirmed:true});
  await verifySurvivors('After permanent withdrawals');assert.equal(e.tasterCount,10);
  const replacementSlot=e.participants.find(p=>p.id===withdrawn[2].id)!.slot;
  await command({type:'roster-adjust',participantIds:[withdrawn[2].id],mode:'replace',confirmed:true});
  await verifySurvivors('After opening replacement seat');assert.equal(e.participants.length,9);assert.equal(e.bottles.length,9);assert.equal(e.tasterCount,10);assert.throws(()=>applyCommand(e,host,{type:'start'}));
  for(const person of withdrawn){assert.ok(!(await invitations()).some(i=>i.participant_id===person.id));assert.equal(authorized(e,await actorFor(person.accountId!,person.email)),false);assert.ok(!e.bottles.some(b=>b.ownerId===person.id));}
  const replacementId=profileId(13);
  await command({type:'roster-seat',slot:replacementSlot,firstName:'Replacement',lastName:'Test',email:'taster13@example.test',accountId:replacementId});
  let replacement=e.participants.find(p=>p.accountId===replacementId)!;
  assert.equal((await invitations()).find(i=>i.participant_id===replacement.id)?.status,'pending');
  assert.equal((await invitations()).find(i=>i.participant_id===replacement.id)?.email_sent_at,null);
  await db.query('update bourbon_member_invites set email_sent_at=now() where event_id=$1 and participant_id=$2',[e.id,replacement.id]);
  await accept(replacement.id,replacementId);
  await verifySurvivors('After replacement accepts');
  await command({type:'bottle-entry',name:'Replacement Bourbon',distillery:'Replacement Distillery',proof:110},await actorFor(replacementId,replacement.email));
  await command({type:'bottle-dropoff',delivered:true,confirmed:true},await actorFor(replacementId,replacement.email));
  await verifySurvivors('After replacement bottle submission');assert.equal(e.bottles.length,10);assert.equal(e.groups.length,1);
  const replacementNotice=replacementPours(snapshot(e,host));assert.equal(replacementNotice.length,1);const replacementCup=replacementNotice[0].cup;
  assert.equal(replacementNotice[0].name,'Replacement Test');assert.equal(replacementNotice[0].bottle,'Replacement Bourbon');assert.ok(snapshot(e,host).withdrawnPours.some(p=>p.cup===replacementCup));
  assert.equal((await invitations()).filter(i=>i.status==='accepted').length,10);
  assert.equal((await db.query('select * from bourbon_profiles')).rows.length,14);
  const startCheck=await db.query<{count:number}>("select count(*)::integer as count from bourbon_member_invites where event_id=$1 and status='accepted'",[e.id]);assert.equal(startCheck.rows[0].count,10);
  await command({type:'start'});await verifySurvivors('After preparation restarts');
  await command({type:'icebreaker-start'});
  for(const person of e.participants)await command({type:'icebreaker-ballot',guesses:[...e.icebreaker!.cups]},await actorFor(person.accountId!,person.email));
  await command({type:'icebreaker-reveal'});assert.equal(e.icebreaker?.ballots.length,10);
  let completedRounds=0;
  while(e.phase!=='complete'){
   const group=e.groups.find(g=>g.status==='waiting')!;assert.ok(group);await command({type:'open',groupId:group.id});
   for(const person of e.participants){const actor=await actorFor(person.accountId!,person.email),flight=snapshot(e,actor).groups.find(g=>g.id===group.id)!;await command({type:'ballot',groupId:group.id,entries:flight.bottleIds.map((bottleId,index)=>({bottleId,rank:index+1,anotherRound:true,aroma:1+Math.min(4,index),flavor:1+Math.min(4,Math.max(0,index-4)),smoothness:1+Math.min(4,Math.max(0,index-8)),enjoyment:1+Math.min(4,Math.max(0,index-12))}))},actor);}
   assert.equal(e.groups.find(g=>g.id===group.id)!.ballots.length,10);await command({type:'close',groupId:group.id});completedRounds++;
   await command({type:group.stage==='final'?'finish':'advance'});
  }
  assert.equal(completedRounds,3);assert.equal(e.revealed,false);await command({type:'reveal'});
  const final=snapshot(e,host).results!;assert.equal(final.length,10);assert.deepEqual(final.map(r=>r.place),Array.from({length:10},(_,i)=>i+1));assert.ok(final.every(r=>r.score>=0&&r.score<=100));
  await verifySurvivors('After final reveal');
  for(const group of e.groups.filter(g=>!g.runoffKey))if(group.stage!=="opening")assert.deepEqual(Object.values(group.cupNumbers!).sort((a,b)=>a-b),Array.from({length:group.bottleIds.length},(_,i)=>i+1));
  const report={scenario:'12 tasters, 3 withdrawals (2 removed + 1 replacement seat), 1 replacement, 10 final tasters',database:'isolated PGlite using existing production SQL migrations',originalSurvivorsVerified:9,checks:['accepted invitation rows and email-sent markers unchanged','guest/access grants unchanged for survivors; removed for withdrawn tasters','participant IDs, profile IDs and bottle submissions unchanged','all surviving Cup #s unchanged through final reveal','replacement gets fresh pending invitation, accepts and submits a new bottle','replacement assigned a freed Cup # with refill instructions','Ice Breaker and three bourbon rounds complete with 10 submissions each','final places 1–10; all final scores within 0–100'],survivorCups:survivors.map(p=>{const bottle=baseline.bottles.find(b=>b.ownerId===p.id)!;return {taster:p.name,cupBefore:baselineCups[bottle.id],cupAfter:snapshot(e,host).rosterCupNumbers![p.id]};}),replacement:{name:replacement.name,bottle:'Replacement Bourbon',cup:replacementCup},liveDataChanged:false,realEmailsSent:0};
  await mkdir('work',{recursive:true});
  await writeFile('work/twelve-taster-contingency-report.json',JSON.stringify(report,null,2)+'\n');
 }finally{await db.close();}
});
