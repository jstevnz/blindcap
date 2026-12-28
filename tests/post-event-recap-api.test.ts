import test from 'node:test';import assert from 'node:assert/strict';
import {nightNotesAction} from '../supabase/functions/bourbon-api/night-notes';
import {publicRecapSnapshot,publishedYearRecaps} from '../supabase/functions/bourbon-api/published-recap';
import {createEvent} from '../lib/engine';
import {emptyNightNotes} from '../lib/night-notes';
import {postEventRecap} from '../supabase/functions/bourbon-api/post-event-recap';
function fixture(){
 const tables:Record<string,any[]>={bourbon_profiles:[{id:'owner',role:'owner',status:'active',first_name:'Owner',last_name:'Admin',email:'owner@example.com'},{id:'member',role:'member',status:'active',first_name:'Member',last_name:'One',email:'one@example.com'}],bourbon_series:[{id:'series',owner_id:'owner',title:'Annual Night',winner_award:'Tumbler',swill_award:'Swill'}],bourbon_editions:[{id:'edition',series_id:'series',year:2025,event_id:null,revision:1,historical_entries:[{personId:'person',name:'Member One',bottle:'Winner',place:1,proof:100,award:'winner'},{personId:'unknown',name:'Missing Email',bottle:'Last',proof:90,place:2,award:'swill'}]}],bourbon_series_people:[{id:'person',series_id:'series',profile_id:'member'}],bourbon_events:[],bourbon_recap_campaigns:[],bourbon_recap_deliveries:[],bourbon_year_notes:[]};
 class Q{
  filters:((r:any)=>boolean)[]=[];action='select';value:any;constructor(public table:string){}
  select(){return this;}eq(k:string,v:any){this.filters.push(r=>r[k]===v);return this;}lt(k:string,v:any){this.filters.push(r=>r[k]<v);return this;}in(k:string,v:any[]){this.filters.push(r=>v.includes(r[k]));return this;}order(){return this;}
  is(k:string,v:any){this.filters.push(r=>v===null?r[k]==null:r[k]===v);return this;}
  insert(v:any){this.action='insert';this.value=v;return this;}update(v:any){this.action='update';this.value=v;return this;}upsert(v:any){this.action='upsert';this.value=v;return this;}
  result(){let rows=(tables[this.table]??[]).filter(r=>this.filters.every(f=>f(r)));
   if(this.action==='insert'){const r={status:'draft',revision:1,...this.value};tables[this.table].push(r);rows=[r];}
   if(this.action==='update')rows.forEach(r=>Object.assign(r,this.value));
   if(this.action==='upsert')for(const r of this.value)if(!tables[this.table].some(x=>x.campaign_id===r.campaign_id&&x.email===r.email))tables[this.table].push({status:'pending',...r});
   return {data:structuredClone(rows),error:null};}
  single(){const r=this.result();return Promise.resolve({data:r.data[0]??null,error:null});}maybeSingle(){return this.single();}then(a:any,b:any){return Promise.resolve(this.result()).then(a,b);}
 }
 return {tables,db:{from:(t:string)=>new Q(t),rpc:async()=>({data:true,error:null})} as any};
}
const actor={id:'owner',email:'owner@example.com'},req=new Request('https://blindcap.net',{headers:{'x-blindcap-email-key':'test-only'}});
test('preview and editing never send; confirmed send targets that year only and second click does not resend',async()=>{
 const {db,tables}=fixture();let calls=0;const fetcher=globalThis.fetch;globalThis.fetch=async(_url,options)=>{calls++;const mail=JSON.parse(String(options?.body));assert.deepEqual(mail.to,['one@example.com']);assert.match(mail.text,/Custom thanks/);return new Response('{}',{status:200});};
 try{
  const first=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);assert.equal(calls,0);assert.deepEqual(first.missing,['Missing Email']);assert.equal(first.recipients.length,1);
  const edited=await postEventRecap({operation:'preview',editionId:'edition',revision:first.revision,subject:'Custom recap',message:'Custom thanks'},db,actor,req);assert.equal(calls,0);assert.match(edited.html,/Custom thanks/);
  await assert.rejects(postEventRecap({operation:'send',editionId:'edition',revision:edited.revision},db,actor,req),/confirm/);
  const sent=await postEventRecap({operation:'send',editionId:'edition',revision:edited.revision,confirmed:true},db,actor,req);assert.equal(sent.status,'sent');assert.equal(calls,1);
  await postEventRecap({operation:'send',editionId:'edition',revision:edited.revision,confirmed:true},db,actor,req);assert.equal(calls,1);assert.equal(tables.bourbon_recap_deliveries[0].status,'sent');
 }finally{globalThis.fetch=fetcher;}
});
test('ordinary participants cannot preview recipient addresses and unrevealed events cannot be recapped',async()=>{
 const {db,tables}=fixture();await assert.rejects(postEventRecap({operation:'preview',editionId:'edition'},db,{id:'member',email:'one@example.com'},req),/Only/);
 tables.bourbon_editions[0].event_id='live';tables.bourbon_events.push({id:'live',state:{ownerId:'owner',phase:'final',revealed:false}});
 await assert.rejects(postEventRecap({operation:'preview',editionId:'edition'},db,actor,req),/Reveal/);
});
test('changed results, stale edits and header injection require correction before sending',async()=>{
 const {db,tables}=fixture();const first=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);
 await assert.rejects(postEventRecap({operation:'preview',editionId:'edition',subject:'Bad\nHeader'},db,actor,req),/one line/);
 await assert.rejects(postEventRecap({operation:'preview',editionId:'edition',revision:99,subject:'Changed',message:'Changed'},db,actor,req),/draft changed/);
 tables.bourbon_editions[0].historical_entries[0].proof=110;
 await assert.rejects(postEventRecap({operation:'send',editionId:'edition',revision:first.revision,confirmed:true},db,actor,req),/Results or recipients changed/);
 const refreshed=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);assert.ok(refreshed.revision>first.revision);assert.match(refreshed.message,/110 proof/);
});
test('uncertain delivery is flagged and never automatically retried',async()=>{
 const {db}=fixture();let calls=0;const fetcher=globalThis.fetch;globalThis.fetch=async()=>{calls++;throw new Error('network uncertainty');};
 try{const first=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);const input={operation:'send',editionId:'edition',revision:first.revision,confirmed:true};const result=await postEventRecap(input,db,actor,req);assert.equal(result.deliveries?.[0].status,'unconfirmed');await postEventRecap(input,db,actor,req);assert.equal(calls,1);}finally{globalThis.fetch=fetcher;}
});

function liveYear(tables:Record<string,any[]>){
 const event=createEvent('owner','Annual Night 2026',2);delete event.scoringVersion;
 event.phase='complete';event.revealed=true;
 event.participants=[{id:'seat1',name:'Member One',email:'one@example.com',accountId:'member'},{id:'seat2',name:'Missing Email',email:''}];
 event.bottles=[{id:'b1',number:1,name:'Winner',ownerId:'seat1',proof:100},{id:'b2',number:2,name:'Last',ownerId:'seat2',proof:90}];
 event.groups=[{id:'final',name:'Final',stage:'final',status:'closed',bottleIds:['b1','b2'],ballots:[{participantId:'seat1',entries:[{bottleId:'b1',rank:1,aroma:5,flavor:5,smoothness:5,enjoyment:5},{bottleId:'b2',rank:2,aroma:5,flavor:5,smoothness:5,enjoyment:5}]}]}];
 tables.bourbon_editions[0].year=2026;tables.bourbon_editions[0].event_id=event.id;tables.bourbon_events.push({id:event.id,state:event});return event;
}
test('private notes are admin-only, available before play, versioned and limited to 2026 onward',async()=>{
 const {db,tables}=fixture();
 await assert.rejects(nightNotesAction({operation:'load',editionId:'edition'},db,actor),/2026/);
 const event=liveYear(tables);event.phase='setup';event.revealed=false;
 const notes=emptyNightNotes();notes.happyHour={text:'Met at the bar',include:true};notes.other={text:'Private planning note',include:false};
 await assert.rejects(nightNotesAction({operation:'load',editionId:'edition'},db,{id:'member',email:'one@example.com'}),/Only/);
 const initial=await nightNotesAction({operation:'load',editionId:'edition'},db,actor);assert.equal(initial.revision,0);
 const saved=await nightNotesAction({operation:'save',editionId:'edition',revision:0,notes},db,actor);assert.equal(saved.revision,1);
 await assert.rejects(nightNotesAction({operation:'save',editionId:'edition',revision:99,notes},db,actor),/changed/);
 const loaded=await nightNotesAction({operation:'load',editionId:'edition'},db,actor);assert.equal(loaded.notes.other.text,'Private planning note');
});
test('only the sent message becomes shared history; private notes, recipients and unsent drafts stay out',async()=>{
 const {db,tables}=fixture();liveYear(tables);const notes=emptyNightNotes();notes.happyHour={text:'Selected happy hour story',include:true};notes.other={text:'SECRET PRIVATE NOTE',include:false};
 await nightNotesAction({operation:'save',editionId:'edition',revision:0,notes},db,actor);
 const first=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);assert.match(first.nightStory,/Selected happy hour/);assert.doesNotMatch(first.nightStory,/SECRET/);assert.doesNotMatch(first.message,/Selected happy hour/);
 const editions=[{id:'edition',year:2026,eventId:'live',revealed:true}];assert.equal((await publishedYearRecaps(db,editions)).size,0);
 const edited=await postEventRecap({operation:'preview',editionId:'edition',revision:first.revision,subject:'Our night',message:first.nightStory+'\n\nFinished story'},db,actor,req);
 const fetcher=globalThis.fetch;globalThis.fetch=async()=>new Response('{}',{status:200});
 try{await postEventRecap({operation:'send',editionId:'edition',revision:edited.revision,confirmed:true},db,actor,req);}finally{globalThis.fetch=fetcher;}
 const published=(await publishedYearRecaps(db,editions)).get('edition');assert.ok(published);assert.match(published.html,/Selected happy hour/);assert.doesNotMatch(JSON.stringify(published),/SECRET PRIVATE NOTE|one@example.com/);assert.deepEqual(Object.keys(published).sort(),['html','publishedAt','subject']);
 const snapshot=JSON.stringify(published);tables.bourbon_year_notes[0].notes.happyHour.text='Changed later';assert.equal(JSON.stringify((await publishedYearRecaps(db,editions)).get('edition')),snapshot);
 assert.equal(publicRecapSnapshot({...tables.bourbon_recap_campaigns[0],published_at:null}),null);
 assert.equal((await publishedYearRecaps(db,[{...editions[0],year:2025}])).size,0);
});

test('recap thanks the assigned pouring host without crediting the organizer after restored Reveal access',async()=>{
 const {db,tables}=fixture();
 tables.bourbon_profiles.push({id:'kim',role:'member',status:'active',first_name:'Kim',last_name:'Host',full_name:'Kim Host',email:'kim@example.test'});
 const state=createEvent('owner','Annual Night',2);state.phase='complete';state.revealed=true;state.createdBy='owner';state.adminIds=['kim'];state.hostInvitations=[{recipientId:'kim',invitedBy:'owner',createdAt:'2026-12-01',acceptedAt:'2026-12-02'}];
 state.participants=[{id:'seat1',name:'Member One',email:'one@example.com',accountId:'member'},{id:'seat2',name:'Owner Admin',email:actor.email,accountId:actor.id}];state.bottles=[{id:'b1',number:1,ownerId:'seat1',name:'Top',proof:100},{id:'b2',number:2,ownerId:'seat2',name:'Other',proof:90}];
 tables.bourbon_editions[0].event_id='live';tables.bourbon_events.push({id:'live',state});
 // The organizer deliberately retains ordinary admin rights: that is not hosting credit.
 const preview=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);
 assert.equal(preview.hostName,'Kim Host');assert.ok(preview.recipients.some((r:any)=>r.email==='kim@example.test'));
 const campaign=tables.bourbon_recap_campaigns[0];campaign.subject='Personal subject';campaign.message='My carefully edited 2026 night story';campaign.recipients=campaign.recipients.filter((r:any)=>r.email!=='kim@example.test');const source=JSON.parse(campaign.source);source.recipients.recipients=campaign.recipients;campaign.source=JSON.stringify(source);
 const reorder=(v:any):any=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reorder(x)])):v;campaign.model=reorder(campaign.model);
 const refreshed=await postEventRecap({operation:'preview',editionId:'edition'},db,actor,req);assert.equal(refreshed.subject,'Personal subject');assert.equal(refreshed.message,'My carefully edited 2026 night story');assert.ok(refreshed.recipients.some((r:any)=>r.email==='kim@example.test'));
assert.match(preview.message,/A huge thank you to Kim Host for pouring/);assert.doesNotMatch(preview.message,/thank you to Owner|thank-you/);
 assert.equal(preview.subject,'Annual Night 2025 — Results & Recap');
});
