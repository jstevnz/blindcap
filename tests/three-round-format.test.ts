import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createEvent,applyCommand,snapshot,results,isDecisionRound,type Event,type Group} from '../lib/engine';
import {tournamentPlan,threeBottleLabel,championshipLabel,competitionBand,competitionScore} from '../lib/tournament';
import {eventRounds} from '../lib/rounds';
import {tasteProfile} from '../lib/taste-profile';
import {historyFor} from '../lib/community';
import {presenceFromUnknown} from '../lib/active-event-return';
import BourbonRules from '../app/event/[id]/rules/BourbonRules';
import EventSteps from '../app/components/EventSteps';
const host={id:'host',email:'host@example.test'};
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
const expected:Record<number,number[]>={2:[2,2],3:[3,2],4:[4,2],5:[5,3,2],6:[6,3,2],7:[7,4,2],8:[8,4,2],9:[9,5,3],10:[10,5,3],11:[11,6,3],12:[12,6,3],13:[13,7,4],14:[14,7,4],15:[15,8,4],16:[16,8,4]};
function setup(n:number){let e=createEvent(host.id,'Three round',n);e.scoringVersion=2;e.roundFormat='three-round';e.cupNumbering='round';e=applyCommand(e,host,{type:'setup',participants:Array.from({length:n},(_,i)=>({name:`Taster ${i}`,email:`t${i}@example.test`})),bottles:Array.from({length:n},(_,i)=>({name:`SECRET BOURBON ${i}`,ownerIndex:i}))});e.workflowVersion=2;e.rosterInvited=true;e.participants.forEach((p,i)=>{p.accountId=`u${i}`;p.bottleDroppedOffAt=new Date().toISOString();});e.bottles.forEach(b=>{b.proof=100;b.distillery='SECRET DISTILLERY';});return applyCommand(e,host,{type:'start'});}
function actor(e:Event,i:number){const p=e.participants[i];return {id:p.accountId!,email:p.email,guestParticipantId:p.id};}
function ballot(e:Event,g:Group,i:number){const order=[...g.bottleIds].sort((a,b)=>e.bottles.find(row=>row.id===a)!.number-e.bottles.find(row=>row.id===b)!.number);return g.bottleIds.map(id=>{const bottle=e.bottles.find(b=>b.id===id)!,sum=4+bottle.number;let remain=sum-4;const profile=Array.from({length:4},()=>{const add=Math.min(4,remain);remain-=add;return 1+add;});return {bottleId:g.publicIds![id],rank:order.indexOf(id)+1,anotherRound:i>=bottle.number-1,aroma:g.stage==='opening'?profile[0]:0,flavor:g.stage==='opening'?profile[1]:0,smoothness:g.stage==='opening'?profile[2]:0,enjoyment:g.stage==='opening'?profile[3]:0};});}
function close(e:Event,g:Group){e=applyCommand(e,host,{type:'open',groupId:g.id});for(let i=0;i<e.participants.length;i++)e=applyCommand(e,actor(e,i),{type:'ballot',groupId:g.id,entries:ballot(e,g,i)});return applyCommand(e,host,{type:'close',groupId:g.id});}
test('2–16 full events: decisions in larger intermediate rounds, unique three-bottle rankings, carried profiles, all championship finalists strictly above every elimination',()=>{
 for(let n=2;n<=16;n++){let e=setup(n);const counts:number[]=[];let guard=0;while(e.phase!=='complete'){assert.ok(++guard<15);const g=e.groups.find(g=>g.status==='waiting')!;counts.push(g.bottleIds.length);assert.equal(isDecisionRound(g),g.stage==='opening'||g.stage!=='final'&&g.bottleIds.length!==3);assert.deepEqual(Object.values(g.cupNumbers!).sort((a,b)=>a-b),Array.from({length:g.bottleIds.length},(_,i)=>i+1));e=close(e,g);const actual=e.groups.find(x=>x.id===g.id)!;if(g.stage!=='opening')for(const b of actual.ballots)for(const entry of b.entries){const original=e.groups[0].ballots.find(x=>x.participantId===b.participantId)!.entries.find(x=>x.bottleId===entry.bottleId)!;assert.equal(entry.aroma,original.aroma);assert.equal(entry.flavor,original.flavor);assert.equal(entry.smoothness,original.smoothness);assert.equal(entry.enjoyment,original.enjoyment);}if(g.stage!=='final')assert.ok(snapshot(e,actor(e,0)).groups.find(x=>x.id===g.id)!.recap);else assert.equal(snapshot(e,actor(e,0)).groups.find(x=>x.id===g.id)!.recap,null);e=applyCommand(e,host,{type:g.stage==='final'?'finish':'advance'});}
 assert.deepEqual(counts,expected[n]);const standings=results(e);assert.equal(standings.filter(r=>r.tier==='final').length,tournamentPlan(n,2,'three-round').final);assert.deepEqual(standings.map(r=>r.place),Array.from({length:n},(_,i)=>i+1));assert.ok(standings.every(r=>r.score>=0&&r.score<=100));const finalists=tournamentPlan(n,2,'three-round').final;if(n>finalists)assert.ok(standings[finalists-1].score>Math.max(...standings.slice(finalists).map(r=>r.score)));assert.ok(standings.slice(0,tournamentPlan(n,2,'three-round').final).every(r=>r.scoreBand?.[0]===(counts.length===4?75:counts.length===3?67:50)));
 e=applyCommand(e,host,{type:'reveal'});const journal=historyFor(e,actor(e,0))!;assert.equal(tasteProfile([journal]).rounds,counts.length);assert.equal(tasteProfile([journal]).bottles.reduce((sum,b)=>sum+b.observations,0),counts.reduce((a,b)=>a+b,0));assert.ok(snapshot(e,actor(e,0)).groups.every(g=>g.recap?.cups.every(c=>!!c.bottle)));
 }
});
test('all field sizes stop at their championship; menus, rules and score bands reflect at most three rounds',()=>{
 for(let n=2;n<=16;n++){
  const plan=tournamentPlan(n,2,'three-round');assert.deepEqual([...plan.opening,...plan.semifinal,plan.final],expected[n]);assert.ok(!plan.contender?.length);
  const rounds=eventRounds({plan});assert.equal(rounds.length,expected[n].length);
  const html=renderToStaticMarkup(createElement(BourbonRules,{eventId:'x',title:'Night',winnerAward:'Tumbler',swillAward:'Swill',scoringVersion:2,tasterCount:n,roundFormat:'three-round',cupNumbering:'round'}));
  assert.match(html,new RegExp(`Round ${rounds.length} of ${rounds.length}`));assert.doesNotMatch(html,/Round 4 of 4|75–100|always head-to-head/);
  if(n===12){assert.match(html,/67–100/);assert.match(html,/3 bottles/);assert.match(html,/Choose Another Round/);}
 }
 for(const band of [[0,33],[34,66],[67,100]] as [number,number][])assert.ok(competitionScore(0,band)>=0&&competitionScore(100,band)<=100);
 assert.ok(competitionScore(0,[67,100])>competitionScore(100,[34,66]));assert.ok(competitionScore(0,[34,66])>competitionScore(100,[0,33]));
});
test('pre-start SQL conversion preserves every existing detail and cup assignment and skips started or completed events',async()=>{
 const db=new PGlite();try{
  await db.exec('create table bourbon_events(id text primary key,revision integer,state jsonb);');
  let e=setup(12);e.phase='setup';delete e.startedAt;e.groups.forEach(g=>{g.status='waiting';g.ballots=[];});e.roundFormat='head-to-head';e.revision=15;
  e.preparedCupNumbers=structuredClone(e.groups[0].cupNumbers);e.blindParticipantIds=['jeff'];e.hostInvitations=[{recipientId:'kim',invitedBy:'jeff',createdAt:'2026-12-01'}];e.icebreaker={status:'waiting'} as Event['icebreaker'];
  const before=structuredClone(e);
  for(const [id,overrides] of Object.entries({eligible:{},started:{startedAt:123},active:{phase:'opening'},revealed:{phase:'complete',revealed:true},already:{roundFormat:'three-round'},icebreaker:{icebreaker:{status:'open'}}}))await db.query('insert into bourbon_events values($1,15,$2)',[id,{...e,...overrides}]);
  const sql=await readFile('docs/sql/restore-three-round-format.sql','utf8');const changed=await db.query<{id:string;all_other_event_data_preserved:boolean}>(sql);assert.equal(changed.rows.length,1);assert.equal(changed.rows[0].id,'eligible');assert.equal(changed.rows[0].all_other_event_data_preserved,true);
  const after=(await db.query<{state:Event}>('select state from bourbon_events where id=$1',['eligible'])).rows[0].state;
  assert.deepEqual(after,{...before,roundFormat:'three-round',revision:16});assert.deepEqual(after.groups,before.groups);assert.deepEqual(after.bottles,before.bottles);assert.deepEqual(after.participants,before.participants);
  assert.deepEqual(tournamentPlan(12,2,after.roundFormat).final,3);assert.equal((await db.query(sql)).rows.length,0);
  for(const id of ['started','active','revealed','icebreaker'])assert.equal((await db.query<{state:Event}>('select state from bourbon_events where id=$1',[id])).rows[0].state.roundFormat,'head-to-head');
 }finally{await db.close();}
});
