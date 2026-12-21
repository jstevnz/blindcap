import test from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {eventSummary,type EventSummary} from '../lib/event-management';import {createEvent} from '../lib/engine';import {eventInMotion} from '../lib/portal-events';
import {activeEventsForViewer,eventIdFromPath,selectActiveReturn,mergeEventPresence,presenceFromUnknown,type EventPresence} from '../lib/active-event-return';
import ActiveEventBanner,{ActiveEventNotice} from '../app/components/ActiveEventBanner';
function summary(id:string,phase:EventSummary['phase']='opening'):EventSummary{const event=createEvent('host','Yorktown Bourbon Night 2026',2);event.id=id;event.phase=phase;return eventSummary(event,'2026-01-01T00:00:00Z','Host',{id:'host',email:'host@example.com'},{status:'active',role:'member'});}
test('event stays active through setup, every round and final waiting; only completion plus reveal ends it',()=>{
 for(const phase of ['setup','opening','semifinal','final','complete'] as const)assert.equal(eventInMotion(summary('event',phase)),true,phase);
 assert.equal(eventInMotion({...summary('event','complete'),revealed:true}),false);assert.equal(eventInMotion({...summary('event','final'),revealed:true}),true);
});
test('the current or last visited active event is preferred, while revealed history is excluded',()=>{
 const live=summary('live'),other=summary('other'),closed={...summary('closed','complete'),revealed:true};
 assert.equal(selectActiveReturn([live,other,closed],'other','live')?.id,'other');assert.equal(selectActiveReturn([live,other,closed],null,'other')?.id,'other');assert.equal(selectActiveReturn([live,closed],'closed','closed')?.id,'live');assert.equal(selectActiveReturn([closed]),null);
 assert.equal(eventIdFromPath('/event/live/rules'),'live');assert.equal(eventIdFromPath('/event/live'),'live');assert.equal(eventIdFromPath('/events'),null);assert.equal(eventIdFromPath('/event/%'),null);
});
test('cached event names never carry into a signed-out or different account view',()=>{
 const events=[summary('live')];assert.deepEqual(activeEventsForViewer(null,'host',events),[]);assert.deepEqual(activeEventsForViewer('other','host',events),[]);assert.equal(activeEventsForViewer('host','host',events).length,1);
 const communityOnly={...summary('community'),managing:false,hostedByMe:false,participating:false,canOpen:true};assert.deepEqual(activeEventsForViewer('host','host',[communityOnly]),[]);
});
test('a late catalog response cannot resurrect an event already completed and revealed',()=>{
 const latest=new Map<string,EventPresence>([['live',{id:'live',phase:'complete',revealed:true,revision:5}]]);const stale={...summary('live'),revision:4};assert.equal(selectActiveReturn(mergeEventPresence([stale],latest)),null);
 assert.equal(mergeEventPresence([{...stale,revision:6,phase:'setup'}],latest)[0].phase,'setup');assert.equal(stale.phase,'opening');
 assert.equal(presenceFromUnknown({id:'live',phase:'complete',revealed:true,revision:5})?.revision,5);assert.equal(presenceFromUnknown({id:'live',phase:'nonsense',revealed:true,revision:5}),null);assert.equal(presenceFromUnknown({id:'live',phase:'complete',revealed:true,revision:-1}),null);
});
test('banner return links keep host and blind participant roles distinct and offer multiple active events',()=>{
 const host=summary('live'),participant={...summary('other','complete'),managing:false,hostedByMe:true,participating:true,blindParticipation:'blind' as const};
 const hostHtml=renderToStaticMarkup(createElement(ActiveEventNotice,{event:host,events:[host,participant],onSelect:()=>{}}));assert.match(hostHtml,/Resume hosting/);assert.match(hostHtml,/\/event\/live\?resume=current/);assert.match(hostHtml,/Choose an active event/);assert.match(hostHtml,/active-event-light/);
 const participantHtml=renderToStaticMarkup(createElement(ActiveEventNotice,{event:participant,events:[participant],onSelect:()=>{}}));assert.match(participantHtml,/Return to event/);assert.match(participantHtml,/Waiting for The Reveal/);assert.doesNotMatch(participantHtml,/Resume hosting|pourGuide|bottleName/);
});
test('global banner renders no event data before the account is established',()=>{assert.equal(renderToStaticMarkup(createElement(ActiveEventBanner)), '');});
