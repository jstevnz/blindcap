import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createEvent} from "../lib/engine";
import {missedPepsi,editHistoricalPepsiMiss,PEPSI_MISS_AWARD} from "../lib/icebreaker-awards";
import {historyEntries} from "../supabase/functions/bourbon-api/series-shared";
import {seriesAction} from "../supabase/functions/bourbon-api/series";
import AwardIcon from "../app/components/AwardIcon";
const owner={id:"owner",email:"owner@example.com"},steve={id:"steve",email:"steve@example.com"},other={id:"other",email:"other@example.com"};
function fixture(){
 const event=createEvent(owner.id,"Yorktown Live",2);event.phase="opening";event.revealed=false;
 event.participants=[{id:"s1",accountId:steve.id,name:"Steve B.",email:steve.email},{id:"s2",accountId:owner.id,name:"Host",email:owner.email}];
 event.icebreaker={status:"revealed",cups:["RC Cola","Pepsi","Coca-Cola"],startedIds:["s1","s2"],ballots:[{participantId:"s1",guesses:["Pepsi","Coca-Cola","RC Cola"]},{participantId:"s2",guesses:["RC Cola","Pepsi","Coca-Cola"]}]};
 const tables:Record<string,any[]>={
 bourbon_profiles:[{...owner,status:"active",role:"owner",full_name:"Community Owner"},{...steve,status:"active",role:"member",first_name:"Steve",last_name:"Barth",display_name:"Steve"},{...other,status:"active",role:"member",full_name:"Other Person"}],
 bourbon_series:[{id:"series",owner_id:owner.id,title:"Yorktown Bourbon Night",event_type:"bourbon-tasting",winner_award:"The Yorktown Tumbler",swill_award:"The Swill Award"}],
 bourbon_series_members:[{series_id:"series",user_id:steve.id}],bourbon_member_invites:[],bourbon_guest_access:[],
 bourbon_series_people:[{id:"p1",series_id:"series",name:"Steve Barth",profile_id:steve.id},{id:"p2",series_id:"series",name:"Other Person",profile_id:other.id}],
 bourbon_events:[{id:event.id,state:event,created_at:"2024-01-01T00:00:00Z",admin_ids:[]}],
 bourbon_editions:[{id:"historical",series_id:"series",year:2025,event_id:null,revision:0,historical_entries:[{personId:"p1",name:"Steve Barth",bottle:"Bourbon A",place:1,award:"winner",pepsiMiss:true},{personId:"p2",name:"Other Person",bottle:"Bourbon B",place:2,award:"swill"}]},{id:"live",series_id:"series",year:2026,event_id:event.id,revision:0,historical_entries:[]}],
 };
 class Query{
  filters:((r:any)=>boolean)[]=[];values:any;
  constructor(public table:string){}
  select(){return this;}order(){return this;}limit(){return this;}
  eq(key:string,value:any){this.filters.push(row=>row[key]===value);return this;}
  is(key:string,value:any){this.filters.push(row=>(row[key]??null)===value);return this;}
  in(key:string,values:any[]){this.filters.push(row=>values.includes(row[key]));return this;}
  contains(key:string,values:any[]){this.filters.push(row=>values.every(value=>(row[key]??[]).includes(value)));return this;}
  update(values:any){this.values=values;return this;}
  run(){const rows=(tables[this.table]??[]).filter(row=>this.filters.every(f=>f(row)));if(this.values)rows.forEach(row=>Object.assign(row,this.values));return {data:rows,error:null};}
  async maybeSingle(){const result=this.run();return {...result,data:result.data[0]??null};}
  then(resolve:any,reject:any){return Promise.resolve(this.run()).then(resolve,reject);}
 }
 const db={from:(table:string)=>new Query(table)} as any;
 return {db,tables,event};
}
async function cabinet(db:any){const result=await seriesAction({operation:"achievements"},db,steve);assert.ok(result && "awards" in result && "achievements" in result);return result;}
test("Pepsi miss is Steve-specific, follows the actual randomized Pepsi cup, and stays hidden until reveal",()=>{
 const {event}=fixture();assert.equal(missedPepsi(event,steve.id,"Steve Barth"),true);
 assert.equal(missedPepsi(event,steve.id,"Steve B."),false);assert.equal(missedPepsi(event,other.id,"Steve Barth"),false);
 assert.equal(missedPepsi(event,owner.id,"Community Owner"),false);
 event.icebreaker!.status="open";assert.equal(missedPepsi(event,steve.id,"Steve Barth"),false);
 event.icebreaker!.status="revealed";event.icebreaker!.ballots[0].guesses=["Coca-Cola","Pepsi","RC Cola"];
 assert.equal(missedPepsi(event,steve.id,"Steve Barth"),false);
 delete event.icebreaker;assert.equal(missedPepsi(event,steve.id,"Steve Barth"),false);
});
test("cabinet awards use series year, appear after the icebreaker without exposing bourbon results, and never duplicate",async()=>{
 const f=fixture();const before=JSON.stringify(f.event);
 const result=await cabinet(f.db);
 const awards=result.awards!.filter(award=>award.kind==="pepsi-miss");
 assert.deepEqual(awards.map(a=>a.year),[2026,2025]);assert.ok(awards.every(a=>a.title==="Yorktown Bourbon Night"&&a.awardName===PEPSI_MISS_AWARD));
 assert.equal(new Set(awards.map(a=>a.id)).size,2);assert.equal(result.achievements![0].pepsiMisses,2);assert.equal(result.achievements![0].wins,1);
 assert.equal(JSON.stringify(f.event),before);assert.equal(f.event.revealed,false);
 assert.equal((await cabinet(f.db)).awards!.filter(a=>a.kind==="pepsi-miss").length,2);
 f.event.icebreaker!.status="open";f.tables.bourbon_editions[0].historical_entries[0].pepsiMiss=false;
 assert.equal((await cabinet(f.db)).awards!.filter(a=>a.kind==="pepsi-miss").length,0);
});
test("owner profile editor lists linked historical years and updates only Steve's miss flag with revision protection",async()=>{
 const f=fixture();const data=await seriesAction({operation:"icebreaker-history",profileId:steve.id},f.db,owner);
 assert.ok(data && "records" in data);
 assert.deepEqual(data.records!.map(row=>{assert.ok("missed" in row);return [row.year,row.missed];}),[[2025,true]]);
 const original=structuredClone(f.tables.bourbon_editions[0].historical_entries);
 const input={operation:"save-icebreaker-history",profileId:steve.id,seriesId:"series",editionId:"historical",revision:0,missed:false};
 await seriesAction(input,f.db,owner);
 assert.equal(f.tables.bourbon_editions[0].revision,1);assert.equal(f.tables.bourbon_editions[0].historical_entries[0].pepsiMiss,undefined);
 const {pepsiMiss,...rest}=original[0];assert.deepEqual(f.tables.bourbon_editions[0].historical_entries,[rest,original[1]]);
 await assert.rejects(()=>seriesAction(input,f.db,owner),/changed/);
 await assert.rejects(()=>seriesAction({...input,revision:1},f.db,other),/not invited|Only/);
 await assert.rejects(()=>seriesAction({operation:"icebreaker-history",profileId:steve.id},f.db,steve),/Only the site owner/);
 await assert.rejects(()=>seriesAction({...input,editionId:"live",revision:0},f.db,owner),/changed/);
 await assert.rejects(()=>seriesAction({...input,profileId:other.id,revision:1},f.db,owner),/Steve Barth/);
 await seriesAction({...input,revision:1,missed:true},f.db,owner);assert.equal(f.tables.bourbon_editions[0].historical_entries[0].pepsiMiss,true);
});
test("historical miss flags remain separate from Tumbler/Swill and validate their recipient and boolean value",()=>{
 const rows=[{name:"Steve Barth",bottle:"A",award:"winner",pepsiMiss:true},{name:"Other Person",bottle:"B",award:"swill"}];
 assert.equal(historyEntries(rows)[0].pepsiMiss,true);assert.equal(historyEntries(rows)[0].award,"winner");
 assert.throws(()=>historyEntries([{...rows[0],name:"Someone Else"},rows[1]]),/Steve Barth/);
 assert.throws(()=>historyEntries([{...rows[0],pepsiMiss:"yes"},rows[1]]),/whether/);
 assert.throws(()=>editHistoricalPepsiMiss([{personId:"other"}],["steve"],true),/connect/);
 const html=renderToStaticMarkup(createElement(AwardIcon,{kind:"pepsi-miss"}));assert.ok(html.includes("PEPSI"));assert.ok(html.includes("red circle and slash"));assert.ok(html.includes('<svg'));
});
