import test from "node:test";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {createEvent,applyCommand,snapshot,type Event} from "../lib/engine";
import {newIcebreaker} from "../lib/icebreaker";
import {COLAS} from "../lib/colas";

const host={id:"host",email:"host@example.com"};
function prepared(count=3) {
 let e=createEvent(host.id,"Bourbon Night with warm-up",count);e.scoringVersion=2;e.workflowVersion=2;e.cupNumbering="round";
 e=applyCommand(e,host,{type:"icebreaker-config",enabled:true});
 for(let i=0;i<count;i++)e=applyCommand(e,host,{type:"roster-seat",slot:i,firstName:i===0?"Steve":"Taster",lastName:i===0?"Barth":String(i),email:`p${i}@example.com`,accountId:randomUUID()});
 for(const p of e.participants)e=applyCommand(e,host,{type:"bottle-entry",participantId:p.id,name:`Bourbon ${p.name}`,distillery:"Distillery",proof:100});
 e=applyCommand(e,host,{type:"invite-roster"});
 for(const p of e.participants)e=applyCommand(e,host,{type:"bottle-dropoff",participantId:p.id,delivered:true,confirmed:true});
 return applyCommand(e,host,{type:"start"});
}
const taster=(e:Event,i=0)=>({id:`p${i}`,email:`p${i}@example.com`,accountId:randomUUID(),guestParticipantId:e.participants[i].id});
test("cola key is a permutation and warm-up preserves the existing event and bourbon draw",()=>{
 for(let count=2;count<=16;count++){
  const e=prepared(count);assert.deepEqual([...e.icebreaker!.cups].sort(),[...COLAS].sort());assert.equal(e.groups[0].bottleIds.length,count);
  assert.throws(()=>applyCommand(e,host,{type:"open",groupId:e.groups[0].id}),/Reveal the icebreaker/);
 }
});
test("private cola key and others' guesses remain hidden until the host reveals",()=>{
 let e=prepared();const bourbonBefore=JSON.stringify({bottles:e.bottles,groups:e.groups});
 const seat=taster(e);assert.equal(snapshot(e,seat).icebreaker!.pourGuide,null);
 e=applyCommand(e,host,{type:"icebreaker-start"});
 assert.throws(()=>applyCommand(e,seat,{type:"icebreaker-reveal"}),/Only the host/);
 assert.throws(()=>applyCommand(e,host,{type:"icebreaker-reveal"}),/Every taster/);
 assert.throws(()=>applyCommand(e,host,{type:"icebreaker-config",enabled:false}),/before event preparation/);
 e=applyCommand(e,seat,{type:"icebreaker-progress"});assert.ok(snapshot(e,host).icebreaker!.startedIds.includes(e.participants[0].id));
 assert.throws(()=>applyCommand(e,seat,{type:"icebreaker-ballot",guesses:["Pepsi","Pepsi","RC Cola"]}),/exactly one cup/);
 assert.throws(()=>applyCommand(e,seat,{type:"icebreaker-ballot",guesses:["Fake","Pepsi","RC Cola"]}),/exactly one cup/);
 const key=[...e.icebreaker!.cups];
 e=applyCommand(e,seat,{type:"icebreaker-ballot",guesses:key});
 e=applyCommand(e,taster(e,1),{type:"icebreaker-ballot",guesses:[key[1],key[2],key[0]],participantId:e.participants[0].id});
 const blind=snapshot(e,taster(e,2)).icebreaker!;assert.equal(blind.results,null);assert.equal(blind.myGuesses,null);assert.equal(blind.pourGuide,null);assert.equal(e.icebreaker!.ballots[0].participantId,e.participants[0].id);
 e=applyCommand(e,taster(e,2),{type:"icebreaker-ballot",guesses:key});
 e=applyCommand(e,host,{type:"icebreaker-reveal"});
 const revealed=snapshot(e,taster(e,2)).icebreaker!;assert.deepEqual(revealed.results!.map(row=>row.correct),[3,3,0]);assert.deepEqual(revealed.results!.map(row=>row.place),[1,1,3]);assert.ok(revealed.results!.every(row=>row.picks.length===3));
 assert.equal(e.revealed,false);assert.equal(JSON.stringify({bottles:e.bottles,groups:e.groups}),bourbonBefore);
 assert.throws(()=>applyCommand(e,seat,{type:"icebreaker-ballot",guesses:key}),/while the icebreaker is open/);
 e=applyCommand(e,host,{type:"open",groupId:e.groups[0].id});assert.equal(e.groups[0].status,"open");assert.equal(e.phase,"opening");
});
test("icebreaker must be prepared and only authorized tasters can submit",()=>{
 let e=createEvent("host","No warm-up",2);assert.equal(snapshot(e,host).icebreaker,null);
 e=applyCommand(e,host,{type:"icebreaker-config",enabled:true});assert.throws(()=>applyCommand(e,host,{type:"icebreaker-start"}),/Prepare the event/);
 const ready=applyCommand(prepared(),host,{type:"icebreaker-start"});assert.throws(()=>applyCommand(ready,{id:"outsider",email:"outsider@example.com"},{type:"icebreaker-ballot",guesses:COLAS}),/not invited/);
 assert.throws(()=>applyCommand(ready,host,{type:"icebreaker-ballot",guesses:COLAS}),/assigned taster/);
 const same=applyCommand(ready,taster(ready),{type:"icebreaker-ballot",guesses:COLAS});const updated=applyCommand(same,taster(same),{type:"icebreaker-ballot",guesses:[...COLAS].reverse()});assert.equal(updated.icebreaker!.ballots.length,1);
});
