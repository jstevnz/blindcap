import test from 'node:test';import assert from 'node:assert/strict';
import {createEvent,applyCommand,snapshot} from '../lib/engine';
import {roundTiming,recordedRoundTimings,duration} from '../lib/round-timing';
import {newIcebreaker,icebreakerCommand,icebreakerView} from '../lib/icebreaker';
const host={id:'host',email:'host@example.com'};
test('server timers use first successful submissions, ignore edits and host closing delay',t=>{
 let now=100000;t.mock.method(Date,'now',()=>now);
 let e=createEvent(host.id,'Timer test',2);e=applyCommand(e,host,{type:'setup',participants:[{name:'A',email:'a@example.com'},{name:'B',email:'b@example.com'}],bottles:[{name:'A',ownerIndex:0},{name:'B',ownerIndex:1}]});e=applyCommand(e,host,{type:'start'});assert.equal(e.groups[0].openedAt,undefined);
 const id=e.groups[0].id;e=applyCommand(e,host,{type:'open',groupId:id,openedAt:1});assert.equal(e.groups[0].openedAt,100000);
 const ballot=(index:number)=>({type:'ballot',groupId:id,submittedAt:1,entries:e.groups[0].bottleIds.map((bottleId,i)=>({bottleId,rank:i+1,aroma:5,flavor:5,smoothness:5,enjoyment:5}))});
 const a={id:'a',email:'a@example.com'},b={id:'b',email:'b@example.com'};
 now=160000;e=applyCommand(e,a,ballot(0));assert.equal(roundTiming(e.groups[0],2)?.averageSeconds,60);assert.equal(roundTiming(e.groups[0],2)?.completedAt,null);
 now=220000;e=applyCommand(e,b,ballot(1));now=250000;e=applyCommand(e,a,ballot(0));const timing=roundTiming(e.groups[0],2)!;assert.equal(timing.averageSeconds,90);assert.equal(timing.completedAt,220000);assert.equal(timing.timedCount,2);
 now=400000;e=applyCommand(e,host,{type:'close',groupId:id});assert.equal(e.groups[0].closedAt,400000);assert.equal(recordedRoundTimings(e)[0].timing.completedAt,220000);assert.equal(snapshot(e,host).groups[0].timing?.averageSeconds,90);assert.equal((timing.completedAt-timing.openedAt)/1000,120);
 assert.equal(recordedRoundTimings({...e,groups:[{...e.groups[0],openedAt:undefined}]}).length,0);
});
test('missing legacy timestamps do not fabricate averages or group completion',()=>{
 assert.equal(roundTiming({ballots:[]},2),null);assert.equal(roundTiming({openedAt:1000,ballots:[{participantId:'a',submittedAt:2000},{participantId:'b'}]},2)?.completedAt,null);
 assert.equal(roundTiming({openedAt:1000,ballots:[{participantId:'a',submittedAt:500}]},2)?.averageSeconds,null);assert.equal(duration(3665),'1h 1m 5s');assert.equal(duration(null),'—');
});
test('Ice Breaker starts when opened and retains first submission times on revisions',t=>{let now=100000;t.mock.method(Date,'now',()=>now);const e=createEvent(host.id,'Ice timing',2);e.phase='opening';e.participants=[{id:'a',name:'A',email:'a@example.com'},{id:'b',name:'B',email:'b@example.com'}];e.groups=[{id:'g',stage:'opening',name:'Round 1',status:'waiting',bottleIds:[],ballots:[]}];e.icebreaker=newIcebreaker();assert.equal(icebreakerView(e,true)?.timing,null);icebreakerCommand(e,host,{type:'icebreaker-start'},true);const guesses=[...e.icebreaker.cups];now=130000;icebreakerCommand(e,{id:'a',email:'a@example.com'},{type:'icebreaker-ballot',guesses},false,'a');now=160000;icebreakerCommand(e,{id:'b',email:'b@example.com'},{type:'icebreaker-ballot',guesses},false,'b');now=180000;icebreakerCommand(e,{id:'a',email:'a@example.com'},{type:'icebreaker-ballot',guesses},false,'a');assert.equal(icebreakerView(e,false,'a')?.timing?.averageSeconds,45);assert.equal(icebreakerView(e,true)?.timing?.completedAt,160000);});
