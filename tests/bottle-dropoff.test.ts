import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createEvent,applyCommand,snapshot,type Actor} from '../lib/engine';
import {eventSummary} from '../lib/event-management';
import {eventReturn} from '../lib/portal-events';
import TasterPreparationSteps from '../app/components/TasterPreparationSteps';
import EventInMotion from '../app/components/EventInMotion';
const host:Actor={id:'11111111-1111-4111-8111-111111111111',email:'host@example.com'};
function setup(){let e=createEvent(host.id,'Yorktown Night',3);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='fixed';for(let slot=0;slot<3;slot++)e=applyCommand(e,host,{type:'roster-seat',slot,firstName:`Taster${slot}`,lastName:'Test',email:`t${slot}@example.com`,accountId:`22222222-2222-4222-8222-${String(slot).padStart(12,'0')}`});return applyCommand(e,host,{type:'invite-roster'});}
function actor(e:ReturnType<typeof setup>,slot=0):Actor{const p=e.participants[slot];return {id:p.accountId!,email:p.email,guestParticipantId:p.id};}
function details(e:ReturnType<typeof setup>,slot=0){return applyCommand(e,actor(e,slot),{type:'bottle-entry',name:`Bottle ${slot}`,distillery:'Distillery',proof:100});}
function summary(e:ReturnType<typeof setup>,a=actor(e)){return eventSummary(e,'2026-12-01','Host',a,{status:'active',role:'member'});}
test('home advances from bottle submission to physical delivery to ready without exposing another bottle',()=>{
 let e=setup(),a=actor(e),p=e.participants[0];assert.equal(eventReturn(summary(e)).action,'Submit your bottle');assert.match(eventReturn(summary(e)).href,/#submit-bottle$/);
 e=details(e);assert.equal(eventReturn(summary(e)).action,'Confirm bottle drop-off');assert.match(eventReturn(summary(e)).href,/#bottle-drop-off$/);assert.equal(summary(e).preparation?.bottleDroppedOff,false);
 e=applyCommand(e,a,{type:'bottle-dropoff',delivered:true,confirmed:true});assert.ok(e.participants[0].bottleDroppedOffAt);assert.equal(eventReturn(summary(e)).action,'Open your event');assert.match(eventReturn(summary(e)).status,/Ready/);
 assert.equal(summary(e,host).preparation,null);assert.equal(summary(e,{id:'other',email:'none@example.com'}).preparation,null);
 const html=renderToStaticMarkup(createElement(EventInMotion,{event:summary(e)}));assert.match(html,/Confirm bottle drop-off/);assert.match(html,/Ready/);assert.ok(!html.includes('Bottle 0'));
 const privateView=snapshot(e,actor(e,1));assert.ok(privateView.participants.every(row=>!('bottleDroppedOffAt' in row)));assert.equal(eventReturn(summary(e,actor(e,1))).action,'Submit your bottle');
});
test('delivery requires a saved bottle, affirmative confirmation and own-seat or host access',()=>{
 let e=setup(),a=actor(e);assert.throws(()=>applyCommand(e,a,{type:'bottle-dropoff',delivered:true,confirmed:true}),/Submit your bottle/);e=details(e);
 assert.throws(()=>applyCommand(e,a,{type:'bottle-dropoff',delivered:true}),/Confirm whether/);assert.throws(()=>applyCommand(e,a,{type:'bottle-dropoff',delivered:'yes',confirmed:true}),/Confirm whether/);assert.throws(()=>applyCommand(e,a,{type:'bottle-dropoff',participantId:e.participants[1].id,delivered:true,confirmed:true}),/only your own/);
 e=applyCommand(e,host,{type:'bottle-dropoff',participantId:e.participants[0].id,delivered:true,confirmed:true});const at=e.participants[0].bottleDroppedOffAt;
 e=applyCommand(e,a,{type:'bottle-dropoff',delivered:true,confirmed:true});assert.equal(e.participants[0].bottleDroppedOffAt,at);
 e=applyCommand(e,a,{type:'bottle-dropoff',delivered:false,confirmed:true});assert.equal(e.participants[0].bottleDroppedOffAt,undefined);
});
test('unchanged roster and bottle edits preserve delivery; changed bottles and replacement seats must reconfirm',()=>{
 let e=details(setup());e=applyCommand(e,actor(e),{type:'bottle-dropoff',delivered:true,confirmed:true});const p=e.participants[0],at=p.bottleDroppedOffAt;
 e=applyCommand(e,host,{type:'roster-save',seats:e.participants.map(p=>({firstName:p.firstName,lastName:p.lastName,email:p.email,accountId:p.accountId}))});assert.equal(e.participants[0].bottleDroppedOffAt,at);
 e=details(e);assert.equal(e.participants[0].bottleDroppedOffAt,at);
 e=applyCommand(e,actor(e),{type:'bottle-entry',name:'Changed Bottle',distillery:'Distillery',proof:100});assert.equal(e.participants[0].bottleDroppedOffAt,undefined);
 e=applyCommand(e,actor(e),{type:'bottle-dropoff',delivered:true,confirmed:true});
 e=applyCommand(e,host,{type:'roster-adjust',participantIds:[p.id],mode:'replace',confirmed:true});e=applyCommand(e,host,{type:'roster-seat',slot:0,firstName:'Replacement',lastName:'Test',email:'new@example.com'});assert.equal(e.participants[0].bottleDroppedOffAt,undefined);
});
test('drop-off blocks host start until confirmed and locks once tasting opens',()=>{
 let e=setup();for(let i=0;i<3;i++)e=details(e,i);assert.throws(()=>applyCommand(e,host,{type:'start'}),/drop-off/);for(const p of e.participants)e=applyCommand(e,host,{type:'bottle-dropoff',participantId:p.id,delivered:true,confirmed:true});e=applyCommand(e,host,{type:'start'});const a=actor(e);assert.ok(summary(e).preparation);
 e=applyCommand(e,a,{type:'bottle-dropoff',delivered:true,confirmed:true});e=applyCommand(e,host,{type:'open',groupId:e.groups[0].id});assert.equal(summary(e).preparation,null);assert.match(eventReturn(summary(e)).href,/resume=current/);assert.throws(()=>applyCommand(e,a,{type:'bottle-dropoff',delivered:false,confirmed:true}),/locks when tasting/);
});
test('checklist clearly marks invitation, bottle and physical delivery as separate steps',()=>{
 for(const [accepted,bottleSubmitted,bottleDroppedOff,current] of [[false,false,false,'Accept invitation'],[true,false,false,'Submit your bottle'],[true,true,false,'Confirm bottle drop-off']] as const){const html=renderToStaticMarkup(createElement(TasterPreparationSteps,{accepted,bottleSubmitted,bottleDroppedOff}));assert.match(html,/aria-current="step"/);assert.ok(html.includes(current));}
 const ready=renderToStaticMarkup(createElement(TasterPreparationSteps,{bottleSubmitted:true,bottleDroppedOff:true}));assert.equal((ready.match(/is-done/g)??[]).length,3);assert.ok(!ready.includes('aria-current="step"'));
});
