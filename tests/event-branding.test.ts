import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {emailPresentation} from "../lib/email-presentation";
import {invitationMessage} from "../lib/invitation-email";
import {eventSeriesView,invitationBranding} from "../supabase/functions/bourbon-api/event-branding";
import Awards from "../app/components/Awards";
import RevealedBottle from "../app/components/RevealedBottle";
import EventBrand from "../app/components/EventBrand";
import type {Result} from "../lib/engine";
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfXsAAAAASUVORK5CYII=","base64");
function dbFixture(){
 const tables:Record<string,any[]>={bourbon_editions:[{event_id:"event",series_id:"series",year:2026}],bourbon_series:[{id:"series",title:"Yorktown Bourbon Night",winner_award:"The Yorktown Tumbler",swill_award:"The Swill Award",logo_path:"series/logo.png"}]};
 let image:Blob|null=new Blob([png],{type:"image/png"});
 const db={from:(table:string)=>{const filters:((row:any)=>boolean)[]=[];const query={select:()=>query,eq:(key:string,value:any)=>{filters.push(row=>row[key]===value);return query;},maybeSingle:async()=>({data:tables[table]?.find(row=>filters.every(f=>f(row)))??null,error:null})};return query;},storage:{from:()=>({download:async()=>({data:image,error:null}),createSignedUrl:async()=>({data:{signedUrl:"https://private.example/short-lived-logo"},error:null})})}};
 return {db:db as any,setImage:(value:Blob|null)=>{image=value;}};
}
test("event metadata retains the logo, series year and custom awards for event action responses",async()=>{
 const f=dbFixture();const view=await eventSeriesView(f.db,"event");
 assert.deepEqual(view,{id:"series",title:"Yorktown Bourbon Night",year:2026,logoUrl:"https://private.example/short-lived-logo",winnerAward:"The Yorktown Tumbler",swillAward:"The Swill Award"});
 assert.equal(await eventSeriesView(f.db,"standalone"),null);
});
test("invitation logos are embedded PNGs without expiring links, with safe fallback for missing or invalid images",async()=>{
 const f=dbFixture();const branding=await invitationBranding(f.db,"event","Yorktown 2026");
 assert.equal(branding.logo?.content,png.toString("base64"));assert.equal(branding.logo?.content_type,"image/png");
 const email=emailPresentation("Hi Steve,\n\nhttps://blindcap.net/event/event/welcome",branding);
 assert.ok(email.html.includes('src="cid:blindcap-event-logo"'));assert.ok(!email.html.includes("short-lived-logo"));assert.equal(email.attachments?.[0].content,branding.logo?.content);
 f.setImage(null);assert.deepEqual(await invitationBranding(f.db,"event","Yorktown 2026"),{title:"Yorktown 2026"});
 f.setImage(new Blob(["invalid"]));assert.equal((await invitationBranding(f.db,"event","Yorktown")).logo,undefined);
 assert.deepEqual(await invitationBranding(f.db,"standalone","Independent"),{title:"Independent"});
});
test("styled private invitations keep the saved recipient, plain text link and stable retry key while escaping HTML",()=>{
 const base={eventId:"event",participantId:"p",eventTitle:'Yorktown <script>bad()</script>',name:'Guest <img src=x onerror="bad()">',email:"guest@example.com",expiresAt:"2026-12-31T00:00:00Z"};
 const token="a".repeat(64),branding={title:base.eventTitle,logo:{content:png.toString("base64"),filename:"event-logo.png",content_id:"blindcap-event-logo",content_type:"image/png" as const}};
 const message=invitationMessage({...base,branding},token);
 assert.deepEqual(message.payload.to,[base.email]);assert.ok(message.payload.text.includes(`https://blindcap.net/join#invite=${token}`));
 assert.ok(message.payload.html.includes(`href="https://blindcap.net/join#invite=${token}"`));
 assert.ok(!message.payload.html.includes("<script>"));assert.ok(!message.payload.html.includes('<img src=x'));
 assert.ok(message.payload.html.includes("&lt;script&gt;"));assert.equal(message.payload.attachments?.length,1);
 assert.equal(message.idempotencyKey,invitationMessage({...base,branding},token).idempotencyKey);
});
test("Reveal awards use cabinet trophy and medal icons and owners' full names",()=>{
 const rows=[{bottleId:"one",place:1,score:99,tier:"final",preference:99,enjoyment:90,stages:{final:99}},{bottleId:"two",place:2,score:12,tier:"opening",preference:12,enjoyment:10,stages:{opening:12}}] as Result[];
 const html=renderToStaticMarkup(createElement(Awards,{results:rows,label:id=>id==="one"?"Cup 1 · Winning Bourbon":"Cup 2 · Other Bourbon",owner:id=>({name:id==="one"?"Zoe":"Steve B.",fullName:id==="one"?"Zoe Stevens":"Steve Barth"})}));
 for(const text of ["Gold trophy","Bronze medal with ribbon","THE CHAMPION","Zoe Stevens","Steve Barth"])assert.ok(html.includes(text),text);
 assert.ok(!html.includes("✦"));
 const bottle=renderToStaticMarkup(createElement(RevealedBottle,{cup:1,bottle:"Winner",person:{name:"Zoe",fullName:"Zoe Stevens"}}));assert.ok(bottle.includes("Zoe Stevens"));
 assert.equal(renderToStaticMarkup(createElement(EventBrand,{title:"No logo"})),"");
 const event=renderToStaticMarkup(createElement(EventBrand,{title:"Yorktown",logoUrl:"https://example.test/logo.png"}));assert.ok(event.includes('alt="Yorktown logo"'));assert.ok(event.includes("event-brand"));
});
