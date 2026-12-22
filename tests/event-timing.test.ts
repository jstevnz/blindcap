import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createEvent,applyCommand,snapshot} from '../lib/engine';
import {newIcebreaker} from '../lib/icebreaker';
import {eventTiming,eventElapsedSeconds} from '../lib/event-timing';
import EventTimer from '../app/components/EventTimer';
import SeriesRoundTimings from '../app/components/SeriesRoundTimings';
const host={id:'host',email:'host@example.test'};
function ready(){let e=createEvent(host.id,'Timing',2);return applyCommand(e,host,{type:'setup',participants:[{name:'A',email:'a@example.test'},{name:'B',email:'b@example.test'}],bottles:[{name:'A',ownerIndex:0},{name:'B',ownerIndex:1}]});}
test('server Start records the first event start; preparation and client timestamp input do not start or override it',t=>{
 let now=100000;t.mock.method(Date,'now',()=>now);let e=ready();assert.equal(e.startedAt,undefined);assert.equal(snapshot(e,host).eventTiming,null);
 e=applyCommand(e,host,{type:'start',startedAt:1});assert.equal(e.startedAt,100000);now=140000;assert.equal(eventElapsedSeconds(snapshot(e,host).eventTiming!,now),40);
 const reloaded=JSON.parse(JSON.stringify(e));assert.equal(eventElapsedSeconds(eventTiming(reloaded,now)!,now),40);
 e={...e,phase:'setup'};now=150000;e=applyCommand(e,host,{type:'start'});assert.equal(e.startedAt,100000);
});
test('overall time includes the Ice Breaker, breaks and the final announcement, stopping once at public Reveal',t=>{
 let now=100000;t.mock.method(Date,'now',()=>now);let e=ready();e.icebreaker=newIcebreaker();e=applyCommand(e,host,{type:'start'});
 now=120000;e=applyCommand(e,host,{type:'icebreaker-start'});now=160000;
 assert.equal(eventElapsedSeconds(eventTiming(e,now)!,now),60);
 // Persisted final state before the public reveal: time must continue through announcement delays.
 e.phase='complete';now=220000;assert.equal(eventTiming(e,now)!.endedAt,null);assert.equal(eventElapsedSeconds(eventTiming(e,now)!,now),120);
 e=applyCommand(e,host,{type:'reveal',revealedAt:1});assert.equal(e.revealedAt,220000);now=400000;
 assert.equal(eventElapsedSeconds(eventTiming(e,now)!,now),120);e=applyCommand(e,host,{type:'reveal'});assert.equal(e.revealedAt,220000);
});
test('missing historical timing is not fabricated and invalid timestamps cannot yield negative totals',()=>{
 assert.equal(eventTiming({revealed:true}),null);assert.equal(eventTiming({startedAt:100, revealed:true}),null);assert.equal(eventTiming({startedAt:100,revealedAt:99,revealed:true}),null);assert.equal(eventTiming({startedAt:NaN,revealed:false}),null);
 const running=eventTiming({startedAt:100000,revealed:false},90000)!;assert.equal(eventElapsedSeconds(running,90000),0);
});
test('host and taster views expose the same timing without bottle information; history keeps the fixed total',t=>{
 t.mock.method(Date,'now',()=>100000);let e=applyCommand(ready(),host,{type:'start'});const actor={id:'a',email:'a@example.test'};
 assert.deepEqual(snapshot(e,host).eventTiming,snapshot(e,actor).eventTiming);assert.deepEqual(Object.keys(snapshot(e,actor).eventTiming!).sort(),['endedAt','observedAt','startedAt']);
 const running=renderToStaticMarkup(createElement(EventTimer,{timing:eventTiming(e,160000)}));assert.match(running,/Event elapsed/);assert.match(running,/1m 0s/);assert.match(running,/role="timer"/);assert.match(running,/aria-live="off"/);
 e.phase='complete';e.revealed=true;e.revealedAt=220000;const ended=eventTiming(e,999999)!;
 const html=renderToStaticMarkup(createElement(EventTimer,{timing:ended}));assert.match(html,/Total event time/);assert.match(html,/2m 0s/);assert.doesNotMatch(html,/· Live/);
 const history=renderToStaticMarkup(createElement(SeriesRoundTimings,{editions:[{year:2026,revealed:true,eventTiming:ended}]}));assert.match(history,/Overall event time/);assert.match(history,/2m 0s/);assert.match(history,/2026/);
});
test('overall event timing validation matches the backend',async()=>assert.equal(await readFile('lib/event-timing.ts','utf8'),await readFile('supabase/functions/bourbon-api/event-timing.ts','utf8')));
