import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createEvent,isEventAdmin,snapshot,type Event} from '../lib/engine';
import {addHostInvitation,hostInvitationFor,acceptHostInvitation,hostInvitationEmail,sealSeriesCreator} from '../lib/host-invitation';
import {blindAccessChange,canControlBlindAccess} from '../lib/blind-access';
import {eventSummary} from '../lib/event-management';
import {eventReturn} from '../lib/portal-events';
const creator={id:'11111111-1111-4111-8111-111111111111',email:'jeff@example.com'},host={id:'22222222-2222-4222-8222-222222222222',email:'kim@example.com'},other={id:'33333333-3333-4333-8333-333333333333',email:'other@example.com'},at='2026-12-21T00:00:00Z';
function assigned(){return sealSeriesCreator(createEvent(host.id,'Yorktown Bourbon Night 2026',2),creator.id,true,at);}
test('series assignment requires confirmation and seals the creator before hosting acceptance',()=>{
 const e=createEvent(host.id,'Night',2);assert.throws(()=>sealSeriesCreator(e,creator.id,false,at),/Confirm/);
 const next=assigned();assert.equal(isEventAdmin(next,creator),false);assert.equal(isEventAdmin(next,host),true);assert.equal(next.hostInvitations?.[0].acceptedAt,undefined);assert.equal(next.blindAccessLog?.[0].action,'lock');assert.equal(canControlBlindAccess(next,creator,{status:'active',role:'member'}),true);
 assert.equal(eventReturn(eventSummary(next,at,'Kim',host,{status:'active',role:'member'})).action,'Accept hosting');
 assert.equal(sealSeriesCreator(e,host.id,false,at),e);
});
test('only currently assigned hosts can accept; stale, unchecked and revoked invitations are rejected',()=>{
 const e=assigned();assert.throws(()=>hostInvitationFor(e,creator),/assigned/);assert.throws(()=>hostInvitationFor(e,other),/assigned/);
 assert.throws(()=>acceptHostInvitation(e,host,99,true,at),/confirm again/);assert.throws(()=>acceptHostInvitation(e,host,0,false,at),/confirm again/);
 const next=acceptHostInvitation(e,host,0,true,at);assert.equal(next.revision,1);assert.equal(next.hostInvitations?.[0].acceptedAt,at);assert.equal(isEventAdmin(next,creator),false);assert.equal(acceptHostInvitation(next,host,0,true,at),next);
 const revoked={...next,blindParticipantIds:[creator.id,host.id]};assert.throws(()=>acceptHostInvitation(revoked,host,1,true,at),/assigned/);
});
test('standalone handoff seals immediately after submissions and removes previous co-admin access',()=>{
 let e=createEvent(creator.id,'Night',2);e.adminIds=[other.id];e.participants=[{id:'seat',name:'Jeff',email:creator.email,}];e.bottles=[{id:'b',number:1,ownerId:'someone',name:'SECRET BOURBON'}];
 e=blindAccessChange(e,creator,{status:'active',role:'owner'},{operation:'lock',title:e.title,revision:0,confirmed:true,coordinatorId:host.id},at);
 e=addHostInvitation(e,host.id,creator.id,at);
 assert.equal(isEventAdmin(e,other),false);assert.equal(isEventAdmin(e,creator),false);assert.equal(isEventAdmin(e,host),true);assert.ok(!JSON.stringify(snapshot(e,creator).bottles).includes('SECRET'));
 assert.ok(!JSON.stringify(eventSummary(e,at,'Host',creator,{status:'active',role:'owner'})).includes('SECRET'));
});
test('host email includes names, event year, instructions and accurate blind assurance without bottle data',()=>{
 const email=hostInvitationEmail('Kim','Yorktown Bourbon Night 2026','Jeff Stevens',true,'https://blindcap.net/event/id/host');
 assert.match(email.text,/Hi Kim/);assert.match(email.text,/Jeff Stevens/);assert.match(email.text,/Yorktown Bourbon Night 2026/);assert.match(email.text,/event\/id\/host/);assert.match(email.text,/sealed/);assert.match(email.text,/WHAT PARTICIPANTS RECEIVE/);assert.match(email.text,/Thank you/);
 assert.match(hostInvitationEmail('Kim','Night','Jeff',false,'https://blindcap.net').text,/has not enabled blind participation/);
 assert.ok(!hostInvitationEmail('Kim','Night\r\nX: bad','Jeff',true,'link').subject.includes('\n'));
});
test('hosting invitation policy matches the deployed backend',async()=>assert.equal(await readFile('lib/host-invitation.ts','utf8'),await readFile('supabase/functions/bourbon-api/host-invitation.ts','utf8')));


test('host invitation leads with appreciation, explains support and shares the saved participant requirements',()=>{
 const email=hostInvitationEmail('Kim','Yorktown Bourbon Night 2026','Jeff Stevens',true,'https://blindcap.net/event/id/host',{date:'2026-12-27',location:'4405 Yorktown Dr., McDonald, PA 15057',dropOffBefore:'2026-12-24',bourbonOnly:true});
 assert.equal(email.subject,'Thank you for hosting Yorktown Bourbon Night 2026');
 for(const text of ['Hi Kim','Thank you for giving your time','built to make hosting easier','scoring automatically','Accept hosting & continue','Sunday, December 27, 2026','4405 Yorktown Dr., McDonald, PA 15057','before Christmas Eve','Bourbon only','both the bottle and the bag','WHAT PARTICIPANTS RECEIVE','KEEPING THE TASTING BLIND'])assert.ok(email.text.includes(text),text);
 assert.doesNotMatch(email.text,/your job|your mission|cape|guardian|keeper of|take the reins|bring the suspense|steady pours|Emergency access/i);
 const unknown=hostInvitationEmail('Pat','Another event','Host',false,'https://blindcap.net/event/id/host');assert.doesNotMatch(unknown.text,/Christmas Eve|Bourbon only|2026-12-24/);assert.match(unknown.text,/before the event/);
});
