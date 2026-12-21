import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {eventDetails,eventDateLabel,eventDetailsCopy} from '../lib/event-details';
import {createEvent,applyCommand,snapshot} from '../lib/engine';
import EventDetails,{EventDetailsFields} from '../app/components/EventDetails';
const host={id:'host',email:'host@example.test'},details={date:'2026-12-27',location:'4405 Yorktown Dr., McDonald, PA 15057'};
test('optional event plans validate calendar dates and remain calendar days across time zones',()=>{
 assert.deepEqual(eventDetails(undefined),{});assert.deepEqual(eventDetails({date:'',location:' '}),{});
 assert.equal(eventDateLabel(details.date),'Sunday, December 27, 2026');
 assert.deepEqual(eventDetails({...details,location:`  ${details.location}  `,secret:'ignored'}),details);
 for(const date of ['2026-02-29','2026-13-01','12/27/2026','2026-12-27T00:00:00Z','1899-12-27'])assert.throws(()=>eventDetails({date}),/valid event date/);
 assert.throws(()=>eventDetails({location:'a'.repeat(301)}),/300/);assert.throws(()=>eventDetails({location:'Address\nInjected header'}),/one line/);
 assert.equal(eventDetailsCopy(details),'When: Sunday, December 27, 2026\nWhere: 4405 Yorktown Dr., McDonald, PA 15057');
 assert.equal(eventDetailsCopy(), 'When: To be announced\nWhere: To be announced');
});
test('assigned host can edit shared plans without changing bottles, invitations, cup assignments or ballots; blind members cannot',()=>{
 let e=createEvent(host.id,'Annual event',2,'bourbon-tasting',details);e=applyCommand(e,host,{type:'setup',participants:[{name:'A One',email:'a@example.test'},{name:'B Two',email:'b@example.test'}],bottles:[{name:'Secret A',ownerIndex:0},{name:'Secret B',ownerIndex:1}]});
 const unchanged=structuredClone(e);const actor={id:'a',email:'a@example.test'};
 assert.deepEqual(snapshot(e,actor).eventDetails,details);assert.throws(()=>applyCommand(e,actor,{type:'event-details',eventDetails:{}}),/Only the event admin/);
 e=applyCommand(e,host,{type:'event-details',eventDetails:{date:'2027-01-03',location:'New venue'}});
 assert.equal(e.revision,unchanged.revision+1);for(const key of ['participants','bottles','groups','resolutions','ownerId','phase','revealed'] as const)assert.deepEqual(e[key],unchanged[key]);
 assert.deepEqual(snapshot(e,actor).eventDetails,{date:'2027-01-03',location:'New venue'});
 e.blindParticipantIds=[host.id];e.participants[0].email=host.email;assert.throws(()=>applyCommand(e,host,{type:'event-details',eventDetails:{}}),/Only the event admin/);
});
test('event details display safely on small screens and creation allows unknown plans',()=>{
 const html=renderToStaticMarkup(createElement(EventDetails,{details}));assert.match(html,/Sunday, December 27, 2026/);assert.match(html,/4405 Yorktown/);assert.match(html,/datetime="2026-12-27"/i);
 const fields=renderToStaticMarkup(createElement(EventDetailsFields,{initial:details}));assert.match(fields,/type="date"/);assert.doesNotMatch(fields,/required/);assert.match(fields,/value="2026-12-27"/);
 const escaped=renderToStaticMarkup(createElement(EventDetails,{details:{location:'<script>alert(1)</script>'}}));assert.doesNotMatch(escaped,/<script>/);assert.match(escaped,/&lt;script&gt;/);
});
test('frontend and backend event-detail validation remain identical',async()=>assert.equal(await readFile('lib/event-details.ts','utf8'),await readFile('supabase/functions/bourbon-api/event-details.ts','utf8')));
