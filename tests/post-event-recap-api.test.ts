import test from 'node:test';import assert from 'node:assert/strict';
import {postEventRecap} from '../supabase/functions/bourbon-api/post-event-recap';
function fixture(){
 const tables:Record<string,any[]>={bourbon_profiles:[{id:'owner',role:'owner',status:'active',first_name:'Owner',last_name:'Admin',email:'owner@example.com'},{id:'member',role:'member',status:'active',first_name:'Member',last_name:'One',email:'one@example.com'}],bourbon_series:[{id:'series',owner_id:'owner',title:'Annual Night',winner_award:'Tumbler',swill_award:'Swill'}],bourbon_editions:[{id:'edition',series_id:'series',year:2025,event_id:null,revision:1,historical_entries:[{personId:'person',name:'Member One',bottle:'Winner',place:1,proof:100,award:'winner'},{personId:'unknown',name:'Missing Email',bottle:'Last',proof:90,place:2,award:'swill'}]}],bourbon_series_people:[{id:'person',series_id:'series',profile_id:'member'}],bourbon_events:[],bourbon_recap_campaigns:[],bourbon_recap_deliveries:[]};
 class Q{
  filters:((r:any)=>boolean)[]=[];action='select';value:any;constructor(public table:string){}
  select(){return this;}eq(k:string,v:any){this.filters.push(r=>r[k]===v);return this;}lt(k:string,v:any){this.filters.push(r=>r[k]<v);return this;}in(k:string,v:any[]){this.filters.push(r=>v.includes(r[k]));return this;}order(){return this;}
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
