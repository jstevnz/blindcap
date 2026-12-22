import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFile} from 'node:fs/promises';
import {createEvent,isEventAdmin} from '../lib/engine';
import {postEventAccess} from '../lib/post-event-access';
import PostEventTools from '../app/components/PostEventTools';
const owner={id:'owner',email:'owner@example.test'},host={id:'host',email:'host@example.test'},member={id:'member',email:'member@example.test'},edition={id:'edition',year:2026},series={owner_id:owner.id};
test('blind site owner gets post-event email controls only after completion and public reveal, with admin access restored after Reveal',()=>{
 const e=createEvent(host.id,'Yorktown Bourbon Night 2026',3);e.blindParticipantIds=[owner.id];e.createdBy=owner.id;
 assert.equal(isEventAdmin(e,owner),false);assert.equal(postEventAccess(e,owner,{status:'active',role:'owner'},edition,series),null);
 e.phase='complete';assert.equal(postEventAccess(e,owner,{status:'active',role:'owner'},edition,series),null);
 e.revealed=true;const controls=postEventAccess(e,owner,{status:'active',role:'owner'},edition,series);assert.deepEqual(controls,{editionId:'edition',year:2026,title:e.title,canManageNotes:true});assert.equal(isEventAdmin(e,owner),true);assert.deepEqual(e.blindParticipantIds,[owner.id]);
 const html=renderToStaticMarkup(createElement(PostEventTools,{access:controls}));assert.match(html,/Preview &amp; send wrap-up email/);assert.match(html,/blind-participant status stays intact/);assert.match(html,/Private notes/);assert.doesNotMatch(html,/Subject<input|recipients@|<iframe/);
});
test('ordinary tasters and inactive accounts never get organizer tools; hosts and series owners retain existing recap access',()=>{
 const e=createEvent(host.id,'Revealed',3);e.phase='complete';e.revealed=true;
 assert.equal(postEventAccess(e,member,{status:'active',role:'member'},edition,series),null);assert.equal(postEventAccess(e,owner,{status:'suspended',role:'owner'},edition,series),null);
 assert.ok(postEventAccess(e,host,{status:'active',role:'member'},edition,series));assert.ok(postEventAccess(e,owner,{status:'active',role:'member'},edition,series));
 assert.equal(renderToStaticMarkup(createElement(PostEventTools,{access:null})), '');assert.equal(postEventAccess(e,owner,{status:'active',role:'owner'},null,series),null);
});
test('post-reveal access policy is shared with the published backend',async()=>assert.equal(await readFile('lib/post-event-access.ts','utf8'),await readFile('supabase/functions/bourbon-api/post-event-access.ts','utf8')));

test('completed close-out tools collapse into a closed Admin edit section; incomplete sends stay prominent',()=>{
 const base={editionId:'edition',title:'Night',year:2026,canManageNotes:true};
 const pending=renderToStaticMarkup(createElement(PostEventTools,{access:base}));assert.doesNotMatch(pending,/<summary>Admin edit/);
 const sent=renderToStaticMarkup(createElement(PostEventTools,{access:{...base,wrapUpSentAt:'2026-12-28T00:00:00Z'}}));assert.match(sent,/<details class="panel post-event-admin"><summary>Admin edit<\/summary>/);assert.doesNotMatch(sent,/<details[^>]*open=/);assert.match(sent,/Close-out email sent/);assert.match(sent,/Private notes/);
});
