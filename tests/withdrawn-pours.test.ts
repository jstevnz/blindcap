import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import WithdrawnPours from '../app/components/WithdrawnPours';
import {createEvent,applyCommand,snapshot} from '../lib/engine';
const host={id:'11111111-1111-4111-8111-111111111111',email:'host@example.com'};
function prepared(){let e=createEvent(host.id,'Ready pours',4);e.workflowVersion=2;e.scoringVersion=2;e.cupNumbering='fixed';for(let slot=0;slot<4;slot++){e=applyCommand(e,host,{type:'roster-seat',slot,firstName:'Taster',lastName:String(slot),email:`t${slot}@example.com`,accountId:`22222222-2222-4222-8222-${String(slot).padStart(12,'0')}`});e=applyCommand(e,host,{type:'bottle-entry',participantId:e.participants[slot].id,name:`Bourbon ${slot}`,distillery:'Test',proof:100});}return e;}
test('host-only withdrawal details record actual prepared cups across successive changes, including an incomplete replacement roster',()=>{
 let e=prepared();const original=structuredClone(e),first=e.participants[0],second=e.participants[1];const cup=(id:string)=>{const bottle=original.bottles.find(b=>b.ownerId===id)!;return original.groups[0].cupNumbers![bottle.id];};
 assert.equal(snapshot(e,host).rosterCupNumbers?.[first.id],cup(first.id));
 e=applyCommand(e,host,{type:'roster-adjust',participantIds:[first.id],mode:'replace',confirmed:true});assert.equal(e.groups.length,0);assert.equal(snapshot(e,host).rosterCupNumbers?.[second.id],cup(second.id));
 e=applyCommand(e,host,{type:'roster-adjust',participantIds:[second.id],mode:'remove',confirmed:true});
 const view=snapshot(e,host);assert.deepEqual(view.withdrawnPours.map(r=>({id:r.id,cup:r.cup})),[{id:first.id,cup:cup(first.id)},{id:second.id,cup:cup(second.id)}]);
 const person=e.participants[0],blind=snapshot(e,{id:person.accountId!,email:person.email,guestParticipantId:person.id});assert.deepEqual(blind.withdrawnPours,[]);assert.equal(blind.rosterCupNumbers,undefined);
});
test('set-aside notice lists exact cups in numeric order, distinguishes original pours from replacements and leaves the Ice Breaker unchanged',()=>{
 const markup=renderToStaticMarkup(createElement(WithdrawnPours,{removed:[{id:'a',name:'Jeff Stevens',cup:9},{id:'b',name:'Steve Barth',cup:2},{id:'c',name:'Not prepared'}]}));
 assert.ok(markup.indexOf('Cup 2')<markup.indexOf('Cup 9'));assert.match(markup,/Jeff Stevens/);assert.match(markup,/Steve Barth/);assert.ok(!markup.includes('Not prepared'));assert.match(markup,/every prepared tasting set/);assert.match(markup,/remaining Cup #s unchanged/);assert.match(markup,/empty its original pour/);assert.match(markup,/Ice Breaker cups are unchanged/);
 const preview=renderToStaticMarkup(createElement(WithdrawnPours,{preview:true,removed:[{id:'a',name:'Jeff',cup:9}]}));assert.match(preview,/After confirming/);assert.match(preview,/Cup 9/);
});
test('no cup is invented when the withdrawn bottle has never had a prepared assignment',()=>{
 assert.equal(renderToStaticMarkup(createElement(WithdrawnPours,{removed:[{id:'p',name:'Taster'}]})),'');
});
