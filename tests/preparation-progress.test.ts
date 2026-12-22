import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {preparationProgress,tastingHasStarted} from '../lib/preparation-progress';
import {createEvent,applyCommand,snapshot,type Event} from '../lib/engine';
import PreparationProgress from '../app/components/PreparationProgress';
import {newIcebreaker} from '../lib/icebreaker';
const host={id:'11111111-1111-4111-8111-111111111111',email:'host@example.com'};
function prepared(){let e=createEvent(host.id,'Shared preparation',3);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='round';for(let slot=0;slot<3;slot++){e=applyCommand(e,host,{type:'roster-seat',slot,firstName:`Person${slot}`,lastName:'Test',email:`p${slot}@example.com`,accountId:`22222222-2222-4222-8222-${String(slot).padStart(12,'0')}`});e=applyCommand(e,host,{type:'bottle-entry',participantId:e.participants.find(p=>p.slot===slot)!.id,name:`SECRET BOTTLE ${slot}`,distillery:'SECRET DISTILLER',proof:123});}return applyCommand(e,host,{type:'invite-roster'});}
const invites=(e:Event)=>e.participants.map(p=>({participant_id:p.id,invitee_id:p.accountId,status:'accepted'}));
test('shared progress is an allowlist of participant identity and boolean statuses, never bottle or account details',()=>{
 let e=prepared();e=applyCommand(e,host,{type:'bottle-dropoff',participantId:e.participants[0].id,delivered:true,confirmed:true});const invitation=invites(e);invitation[1].status='pending';
 const progress=preparationProgress(e,invitation,{[e.participants[0].id]:{fullName:'Canonical Name',avatarUrl:'https://example.test/avatar.jpg'}});assert.equal(progress.accepted,2);assert.equal(progress.submitted,3);assert.equal(progress.droppedOff,1);assert.equal(progress.ready,false);
 assert.deepEqual(Object.keys(progress.rows[0]).sort(),['participantId','name','avatarUrl','invited','accepted','bottleSubmitted','droppedOff'].sort());const serialized=JSON.stringify(progress);for(const privateText of ['SECRET BOTTLE','SECRET DISTILLER','123','example.com','bottleDroppedOffAt',e.bottles[0].id,e.participants[0].accountId!])assert.ok(!serialized.includes(privateText),privateText);
 const html=renderToStaticMarkup(createElement(PreparationProgress,{progress}));assert.match(html,/Canonical Name/);assert.match(html,/avatar.jpg/);assert.match(html,/Invited/);assert.match(html,/Accepted/);assert.match(html,/Bottle submitted/);assert.match(html,/Dropped off/);assert.match(html,/Pending/);assert.match(html,/Complete/);assert.ok(!html.includes('SECRET'));
 const wrong=invites(e);wrong[0].invitee_id=e.participants[1].accountId;assert.equal(preparationProgress(e,wrong).rows[0].accepted,false);
});
test('event needs green acceptance, submission and delivery for the full planned field',()=>{
 let e=prepared();assert.throws(()=>applyCommand(e,host,{type:'start'}),/drop-off/);
 for(const p of e.participants)e=applyCommand(e,host,{type:'bottle-dropoff',participantId:p.id,delivered:true,confirmed:true});assert.equal(preparationProgress(e,invites(e)).ready,true);
 assert.equal(preparationProgress(e,invites(e).slice(1)).ready,false);const missing=structuredClone(e);missing.bottles.pop();assert.equal(preparationProgress(missing,invites(missing)).ready,false);missing.tasterCount=4;assert.equal(preparationProgress(missing,invites(missing)).ready,false);
 e=applyCommand(e,host,{type:'start'});e=applyCommand(e,host,{type:'bottle-dropoff',participantId:e.participants[0].id,delivered:false,confirmed:true});assert.throws(()=>applyCommand(e,host,{type:'open',groupId:e.groups[0].id}),/drop-off/);
 e.icebreaker=newIcebreaker();assert.throws(()=>applyCommand(e,host,{type:'icebreaker-start'}),/drop-off/);
});
test('an event already in progress is recognized so the new pre-start gate does not stop later rounds',()=>{
 const e=prepared();assert.equal(tastingHasStarted(e),false);e.groups[0].status='open';assert.equal(tastingHasStarted(e),true);e.groups[0].status='waiting';e.icebreaker=newIcebreaker();e.icebreaker.status='revealed';assert.equal(tastingHasStarted(e),true);
});
test('shared progress policy matches the deployed backend',async()=>assert.equal(await readFile('lib/preparation-progress.ts','utf8'),await readFile('supabase/functions/bourbon-api/preparation-progress.ts','utf8')));
