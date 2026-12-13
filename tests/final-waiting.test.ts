import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createEvent,applyCommand,snapshot,type Event,type Group} from "../lib/engine";
import {championshipAwaitingReveal} from "../lib/final-waiting";
import FinalResultsWaiting from "../app/components/FinalResultsWaiting";
const host={id:"host",email:"host@example.com"};
function fixture(count:number){
 let event=createEvent(host.id,"Championship surprise",count);event.scoringVersion=2;
 event=applyCommand(event,host,{type:"setup",participants:Array.from({length:count},(_,i)=>({name:`Taster ${i}`,email:`t${i}@example.com`})),bottles:Array.from({length:count},(_,i)=>({name:`Secret bottle ${i}`,ownerIndex:i}))});
 return applyCommand(event,host,{type:"start"});
}
function score(event:Event,group:Group){
 event=applyCommand(event,host,{type:"open",groupId:group.id});
 for(let i=0;i<event.participants.length;i++)event=applyCommand(event,{id:`auth${i}`,email:event.participants[i].email},{type:"ballot",groupId:group.id,entries:group.bottleIds.map((id,index)=>({bottleId:id,rank:group.stage === "opening"?0:index+1,anotherRound:i>=index,aroma:5-Math.min(index,4),flavor:5,smoothness:5,enjoyment:5}))});
 return applyCommand(event,host,{type:"close",groupId:group.id});
}
test("all 2–16 bottle events keep championship recaps private through finalization and restore them after Reveal",()=>{
 for(let count=2;count<=16;count++){
  let event=fixture(count);
  while(event.phase!=="final"){
   for(const group of event.groups.filter(g=>g.status === "waiting"))event=score(event,group);
   const taster={id:"auth0",email:event.participants[0].email};
   assert.ok(snapshot(event,taster).groups.filter(g=>g.status === "closed").every(g=>g.recap));
   event=applyCommand(event,host,{type:"advance"});
  }
  const group=event.groups.find(g=>g.stage === "final")!;
  assert.equal(championshipAwaitingReveal(snapshot(event,host)),false);
  event=score(event,group);
  const taster={id:"auth0",email:event.participants[0].email};
  let blind=snapshot(event,taster);
  assert.equal(championshipAwaitingReveal(blind),true);
  assert.equal(blind.groups.find(g=>g.stage === "final")!.recap,null);
  assert.equal(blind.results,null);
  assert.ok(snapshot(event,host).groups.find(g=>g.stage === "final")!.recap);
  event=applyCommand(event,host,{type:"finish"});
  blind=snapshot(event,taster);assert.equal(blind.groups.find(g=>g.stage === "final")!.recap,null);assert.equal(blind.results,null);
  event=applyCommand(event,host,{type:"reveal"});
  const revealed=snapshot(event,taster);
  assert.equal(championshipAwaitingReveal(revealed),false);
  assert.ok(revealed.groups.find(g=>g.stage === "final")!.recap?.cups.every(cup=>cup.bottle&&cup.owner));
  assert.equal(revealed.results?.length,count);
 }
});
test("a needed tie-break interrupts the waiting screen and its final comparison stays private too",()=>{
 let event=fixture(2);event=score(event,event.groups[0]);event=applyCommand(event,host,{type:"advance"});event=score(event,event.groups.find(g=>g.stage === "final")!);
 const final=event.groups.find(g=>g.stage === "final")!;
 event.groups.push({...structuredClone(final),id:"tie",status:"waiting",ballots:[],runoffKey:"award:top"});
 assert.equal(championshipAwaitingReveal(snapshot(event,host)),true);
 event.groups.at(-1)!.status="open";assert.equal(championshipAwaitingReveal(snapshot(event,host)),false);
 event.groups.at(-1)!.status="closed";event.groups.at(-1)!.ballots=structuredClone(final.ballots);
 const view=snapshot(event,{id:"auth0",email:event.participants[0].email});
 assert.equal(championshipAwaitingReveal(view),true);assert.ok(view.groups.filter(g=>g.stage === "final").every(g=>g.recap===null));
});
test("waiting screen announces the upcoming Reveal without showing cup numbers or scores",()=>{
 const html=renderToStaticMarkup(createElement(FinalResultsWaiting));
 assert.match(html,/Your host is finalizing the results/);assert.match(html,/announcement is coming shortly/);assert.ok(!/Cup|score|<table|winner/i.test(html));
});
