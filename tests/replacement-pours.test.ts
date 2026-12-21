import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createEvent,applyCommand,snapshot} from '../lib/engine';
import {replacementPours} from '../lib/replacement-pours';
import ReplacementPours from '../app/components/ReplacementPours';
const host={id:'11111111-1111-4111-8111-111111111111',email:'host@example.com'};
function prepared(){let e=createEvent(host.id,'Replacement prep',4);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='fixed';for(let slot=0;slot<4;slot++){e=applyCommand(e,host,{type:'roster-seat',slot,firstName:'Taster',lastName:String(slot),email:`t${slot}@example.com`,accountId:`22222222-2222-4222-8222-${String(slot).padStart(12,'0')}`});e=applyCommand(e,host,{type:'bottle-entry',participantId:e.participants.find(p=>p.slot===slot)!.id,name:`Original ${slot}`,distillery:'Test',proof:100});}return e;}
test('replacement gets its actual free cup as soon as its bottle is submitted, without waiting for other replacements or moving existing cups',()=>{
 let e=prepared();const before={...e.groups[0].cupNumbers},removed=e.participants.slice(0,2);
 e=applyCommand(e,host,{type:'roster-adjust',participantIds:removed.map(p=>p.id),mode:'replace',confirmed:true});
 e=applyCommand(e,host,{type:'roster-seat',slot:0,firstName:'Alex',lastName:'New',email:'alex@example.com'});const alex=e.participants.find(p=>p.slot===0)!;
 assert.deepEqual(replacementPours(snapshot(e,host)),[]);
 e=applyCommand(e,host,{type:'bottle-entry',participantId:alex.id,name:'Replacement Bourbon',distillery:'New',proof:110});
 assert.equal(e.groups.length,0);const view=snapshot(e,host),rows=replacementPours(view);assert.equal(rows.length,1);assert.equal(rows[0].name,'Alex New');assert.equal(rows[0].bottle,'Replacement Bourbon');assert.equal(rows[0].cup,view.rosterCupNumbers![alex.id]);assert.ok(view.withdrawnPours.some(p=>p.cup===rows[0].cup));
 for(const bottle of e.bottles.filter(b=>before[b.id]))assert.equal(e.preparedCupNumbers![bottle.id],before[bottle.id]);
 const markup=renderToStaticMarkup(createElement(ReplacementPours,{event:view}));assert.match(markup,new RegExp(`Cup ${rows[0].cup}`));assert.match(markup,/Alex New/);assert.match(markup,/Replacement Bourbon/);assert.match(markup,/Empty the original liquid/);assert.match(markup,/every prepared tasting set/);assert.match(markup,/all other Cup #s unchanged/);assert.match(markup,/Ice Breaker cups are unchanged/);
 e=applyCommand(e,host,{type:'roster-seat',slot:1,firstName:'Jordan',lastName:'New',email:'jordan@example.com'});const jordan=e.participants.find(p=>p.slot===1)!;e=applyCommand(e,host,{type:'bottle-entry',participantId:jordan.id,name:'Second Replacement',distillery:'New',proof:100});
 assert.equal(e.groups.length,1);assert.equal(e.groups[0].cupNumbers![e.bottles.find(b=>b.ownerId===alex.id)!.id],rows[0].cup);assert.equal(replacementPours(snapshot(e,host)).length,2);for(const bottle of e.bottles.filter(b=>before[b.id]))assert.equal(e.groups[0].cupNumbers![bottle.id],before[bottle.id]);
});
test('replacement notices stay host-only, omit unassigned cups and disappear after bourbon tasting begins',()=>{
 const e=prepared(),view=snapshot(e,host);assert.deepEqual(replacementPours(view),[]);
 const bottle=e.bottles[0],owner=e.participants.find(p=>p.id===bottle.ownerId)!;e.rosterChanges=[{at:'2026-12-21',actorId:host.id,mode:'replace',previousCount:4,newCount:4,removed:[{id:'old-seat',name:'Original Taster',cup:e.groups[0].cupNumbers![bottle.id]}]}];
 const hostView=snapshot(e,host);assert.equal(replacementPours(hostView).length,1);assert.deepEqual(replacementPours({...hostView,admin:false}),[]);assert.deepEqual(replacementPours({...hostView,rosterCupNumbers:undefined}),[]);assert.deepEqual(replacementPours({...hostView,groups:hostView.groups.map(g=>({...g,status:'open' as const}))}),[]);
 const blind=snapshot(e,{id:owner.accountId!,email:owner.email,guestParticipantId:owner.id});assert.equal(renderToStaticMarkup(createElement(ReplacementPours,{event:blind})), '');
});
