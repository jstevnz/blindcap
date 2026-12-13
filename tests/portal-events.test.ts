import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {eventSummary,type EventSummary} from "../lib/event-management";
import {createEvent} from "../lib/engine";
import {activePortalEvents,eventReturn} from "../lib/portal-events";
import EventInMotion from "../app/components/EventInMotion";
const actor={id:"host",email:"host@example.com"};
function summary(id:string,phase:EventSummary["phase"],createdAt="2026-12-01T00:00:00Z"):EventSummary {
 const event=createEvent(actor.id,"Yorktown Night",12);event.id=id;event.phase=phase;
 return eventSummary(event,createdAt,"Host",actor,{status:"active",role:"member"});
}
test("home highlights host signup, participant waiting, live rounds and final results awaiting reveal",()=>{
 const setup=summary("setup","setup"),live=summary("live","opening"),waiting=summary("waiting","setup");
 waiting.hostedByMe=false;waiting.managing=false;waiting.participating=true;
 const pendingReveal=summary("reveal","complete"),closed={...pendingReveal,id:"closed",revealed:true};
 const unrelated={...setup,id:"other",hostedByMe:false,managing:false,participating:false};
 const denied={...setup,id:"denied",canOpen:false};
 assert.deepEqual(activePortalEvents([setup,closed,unrelated,pendingReveal,live,waiting,denied]).map(e=>e.id),["live","reveal","setup","waiting"]);
 assert.equal(eventReturn(waiting).action,"Return to event");
 assert.equal(eventReturn(setup).action,"Resume hosting");
 assert.match(eventReturn(pendingReveal).status,/Reveal/);
 assert.equal(eventReturn(live).href,"/event/live?resume=current");
});
test("multiple events prioritize underway tasting then unrevealed finals then newest setup without mutating catalog order",()=>{
 const old=summary("old","setup"),recent=summary("recent","setup","2026-12-13T00:00:00Z");
 const catalog=[old,recent];assert.deepEqual(activePortalEvents(catalog).map(e=>e.id),["recent","old"]);assert.equal(catalog[0].id,"old");
 const blind={...recent,hostedByMe:true,managing:false,participating:true,blindParticipation:"blind" as const};
 assert.equal(eventReturn(blind).action,"Return to event");assert.equal(eventReturn(blind).role,"You’re participating");
});
test("active event card prominently names event and role with direct return links for other active events",()=>{
 const main=summary("main","opening"),other=summary("other","setup");other.title="Another Night";
 const html=renderToStaticMarkup(createElement(EventInMotion,{event:main,others:[other]}));
 for(const text of ["Your event in motion","Yorktown Night","Resume hosting","Tasting in progress","/event/main?resume=current","Another Night","/event/other?resume=current"])assert.ok(html.includes(text),text);
 assert.ok(!html.includes("Bourbon 1"));
});
