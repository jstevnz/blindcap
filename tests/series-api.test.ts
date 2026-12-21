import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createEvent, applyCommand } from "../lib/engine";
import { seriesAction } from "../supabase/functions/bourbon-api/series";
import { photoAction } from "../supabase/functions/bourbon-api/photos";
const actor = (id: string) => ({ id, email: id + "@example.com" });
function fixture() {
  const tables: Record<string, any[]> = {
    bourbon_profiles: [
      { id: "owner", status: "active", role: "owner" },
      { id: "host", status: "active", role: "member" },
      { id: "invited", status: "active", role: "member" },
      { id: "outsider", status: "active", role: "member" },
      { id: "pending", status: "pending", role: "member" },
    ],
    bourbon_series: [
      {
        id: "series",
        owner_id: "host",
        title: "Yorktown",
        winner_award: "Tumbler",
        swill_award: "Swill",
      },
    ],
    bourbon_series_members: [],
    bourbon_member_invites: [
      { event_id: "event", invitee_id: "invited", status: "pending" },
    ],
    bourbon_guest_access: [],
    bourbon_editions: [
      {
        id: "edition",
        series_id: "series",
        year: 2025,
        event_id: "event",
        revision: 0,
      },
    ],
    bourbon_series_people: [],
    bourbon_events: [
      {
        id: "event",
        owner_id:"host",
        state: {
          id: "event",
          ownerId: "host",
          phase: "final",
          revealed: false,
          bottles: [{ name: "TOP SECRET", proof: 130 }],
          participants: [],
          groups: [],
        },
      },
    ],
  };
  const uploads: string[] = [];
  class Query {
    filters: ((r: any) => boolean)[] = [];
    deleting = false;
    changes: Record<string, unknown> | null = null;
    constructor(readonly table: string) {}
    select() {
      return this;
    }
    eq(k: string, v: any) {
      this.filters.push((r) => r[k] === v);
      return this;
    }
    in(k: string, v: any[]) {
      this.filters.push((r) => v.includes(r[k]));
      return this;
    }
    contains(k: string, values: unknown[]) {
      this.filters.push((r) => values.every((v) => (r[k] ?? []).includes(v)));
      return this;
    }
    insert(value:any) { tables[this.table].push(...(Array.isArray(value)?value:[value]));return this; }
    upsert(value:any) { return this.insert(value); }
    order() {
      return this;
    }
    update(changes: Record<string, unknown>) {
      this.changes = changes;
      return this;
    }
    delete() {
      this.deleting = true;
      return this;
    }
    result() {
      const rows = tables[this.table] ?? [];
      const matched = rows.filter((row) => this.filters.every((filter) => filter(row)));
      if (this.deleting) tables[this.table] = rows.filter((row) => !matched.includes(row));
      if (this.changes) matched.forEach((row) => Object.assign(row, this.changes));
      return { data: matched, error: null };
    }
    maybeSingle() {
      return Promise.resolve({
        data: this.result().data[0] ?? null,
        error: null,
      });
    }
    single() {
      return this.maybeSingle();
    }
    then(a: any, b: any) {
      return Promise.resolve(this.result()).then(a, b);
    }
  }
  const db = {
    from: (t: string) => new Query(t),
    rpc: async () => ({ data: true, error: null }),
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path: string) => {
          uploads.push(path);
          return { data: { token: "scoped" }, error: null };
        },
      }),
    },
  } as unknown as SupabaseClient;
  return { db, tables, uploads };
}
test("pending invitation grants the entire revealed archive but no blind bottle data or management rights", async () => {
  const { db } = fixture();
  const data: any = await seriesAction(
    { operation: "detail", seriesId: "series" },
    db,
    actor("invited"),
  );
  assert.equal(data.canManage, false);
  assert.equal(data.editions[0].entries, null);
  assert.ok(!JSON.stringify(data).includes("TOP SECRET"));
  await assert.rejects(
    seriesAction(
      { operation: "create-edition", seriesId: "series", year: 2026 },
      db,
      actor("invited"),
    ),
    /Only the series creator/,
  );
  await assert.rejects(
    seriesAction(
      { operation: "detail", seriesId: "series" },
      db,
      actor("outsider"),
    ),
    /not invited/,
  );
  await assert.rejects(
    seriesAction({ operation: "list" }, db, actor("pending")),
    /Approved membership/,
  );
});
test("historical archive access includes years never attended, profile links unify award totals", async () => {
  const { db, tables } = fixture();
  tables.bourbon_editions.push({
    id: "old",
    series_id: "series",
    year: 2022,
    event_id: null,
    revision: 0,
    historical_entries: [
      {
        personId: "oldname",
        name: "Old Name",
        bottle: "Historic bottle",
        award: "winner",
      },
      { personId: "other", name: "Other", bottle: "", award: "swill" },
    ],
  });
  tables.bourbon_series_people.push({
    id: "oldname",
    series_id: "series",
    name: "Current Name",
    profile_id: "invited",
  });
  const data: any = await seriesAction(
    { operation: "detail", seriesId: "series" },
    db,
    actor("invited"),
  );
  assert.equal(data.editions.length, 2);
  assert.equal(data.editions[1].entries[0].bottle, "Historic bottle");
  assert.equal(
    data.leaderboard.find((r: any) => r.profileId === "invited").wins,
    1,
  );
  const awards: any = await seriesAction(
    { operation: "achievements" },
    db,
    actor("invited"),
  );
  assert.equal(awards.achievements[0].wins, 1);
});
test("series creator and site owner manage history, coordinators gain no other series control", async () => {
  const { db } = fixture();
  const owner: any = await seriesAction(
    { operation: "detail", seriesId: "series" },
    db,
    actor("owner"),
  );
  assert.equal(owner.canManage, true);
  const host: any = await seriesAction(
    { operation: "detail", seriesId: "series" },
    db,
    actor("host"),
  );
  assert.equal(host.canManage, true);
});
test("photo upload always scopes to the authenticated profile and rejects nonmembers", async () => {
  const { db, uploads } = fixture();
  await photoAction(
    { operation: "photo-upload", path: "owner/avatar.jpg" },
    db,
    actor("pending"),
  );
  assert.deepEqual(uploads, ["pending/avatar.jpg"]);
  await assert.rejects(
    photoAction(
      { operation: "photo-upload" },
      db,
      actor("outsider-without-profile"),
    ),
    /eligible member/,
  );
});

test("only series managers can issue logo uploads, and paths cannot be chosen by the client", async () => {
  const { db, uploads } = fixture();
  await assert.rejects(
    seriesAction(
      { operation: "logo-upload", seriesId: "series", path: "other/logo.png" },
      db,
      actor("invited"),
    ),
    /Only the series creator/,
  );
  await assert.rejects(
    seriesAction(
      { operation: "logo-upload", seriesId: "series" },
      db,
      actor("outsider"),
    ),
    /not invited/,
  );
  await seriesAction(
    { operation: "logo-upload", seriesId: "series", path: "other/logo.png" },
    db,
    actor("host"),
  );
  assert.match(uploads[0], /^series\/[0-9a-f-]{36}\.png$/);
});

test("personal event history includes only linked participated years and never unrevealed entries", async () => {
  const {db,tables}=fixture();
  tables.bourbon_series_people.push({id:"person",series_id:"series",name:"Invited member",profile_id:"invited"},{id:"other-person",series_id:"series",name:"Other",profile_id:"host"});
  tables.bourbon_editions.push({id:"old",series_id:"series",year:2024,event_id:null,revision:0,historical_entries:[{personId:"person",name:"Invited member",bottle:"Recorded bottle",award:"winner"},{personId:"other-person",name:"Other",bottle:"Other bottle",award:"swill"}]});
  tables.bourbon_editions.push({id:"not-participated",series_id:"series",year:2025,event_id:null,revision:0,historical_entries:[{personId:"other-person",name:"Other",bottle:"Not their tasting",award:"winner"}]});
  const data:any=await seriesAction({operation:"personal-history"},db,actor("invited"));
  assert.equal(data.records.length,1);assert.equal(data.records[0].year,2024);assert.equal(data.records[0].own.bottle,"Recorded bottle");assert.equal(data.records[0].entries.length,2);assert.ok(!JSON.stringify(data).includes("TOP SECRET"));
  const outside:any=await seriesAction({operation:"personal-history"},db,actor("outsider"));assert.deepEqual(outside.records,[]);
  assert.equal(data.records.some((r:any)=>r.year===2025),false);
  assert.equal("logoUrl" in data.records[0],true);
  assert.equal(data.seriesHistory.length,2);
  assert.equal(data.seriesHistory.find((r:any)=>r.year===2024).participating,true);
  assert.equal(data.seriesHistory.find((r:any)=>r.year===2025).participating,false);
  assert.equal(data.seriesHistory.find((r:any)=>r.year===2025).own,null);
  assert.equal(data.seriesHistory.some((r:any)=>r.eventId==='event'),false);
  assert.deepEqual(outside.seriesHistory,[]);
  const ownerOnly:any=await seriesAction({operation:"personal-history"},db,actor("owner"));
  assert.deepEqual(ownerOnly.seriesHistory,[]);
  tables.bourbon_member_invites.push({event_id:"event",invitee_id:"outsider",status:"accepted"});
  tables.bourbon_events[0].state.participants=[{id:"new-seat",accountId:"outsider",name:"New member",email:"outsider@example.com"}];
  const newcomer:any=await seriesAction({operation:"personal-history"},db,actor("outsider"));
  const seriesHome:any=await seriesAction({operation:'detail',seriesId:'series'},db,actor('outsider'));assert.ok(seriesHome.editions.some((r:any)=>r.year===2024&&r.entries.length===2));assert.ok(!JSON.stringify(seriesHome).includes('TOP SECRET'));assert.equal(seriesHome.canManage,false);
  assert.equal(newcomer.records.length,0);assert.equal(newcomer.seriesHistory.length,2);assert.ok(newcomer.seriesHistory.every((r:any)=>r.own===null&&!r.participating));assert.ok(!JSON.stringify(newcomer).includes("TOP SECRET"));
});

test('series deletion controls require event ownership or site ownership and historical confirmation',async()=>{
 const {db,tables}=fixture();
 let d:any=await seriesAction({operation:'detail',seriesId:'series'},db,actor('invited'));assert.equal(d.editions[0].canDelete,false);
 d=await seriesAction({operation:'detail',seriesId:'series'},db,actor('owner'));assert.equal(d.editions[0].canDelete,true);
 tables.bourbon_events[0].state.blindParticipantIds=['owner'];
 d=await seriesAction({operation:'detail',seriesId:'series'},db,actor('owner'));assert.equal(d.editions[0].canDelete,false);
 await assert.rejects(seriesAction({operation:'delete-history',seriesId:'series',confirmed:true},db,actor('invited')),/Only the series creator/);
 await assert.rejects(seriesAction({operation:'delete-history',seriesId:'series',confirmed:false,editionId:'old',revision:0,year:2022,title:'Yorktown'},db,actor('owner')),/Confirm the named/);
 const deleted:any=await seriesAction({operation:'delete-history',seriesId:'series',confirmed:true,editionId:'old',revision:0,year:2022,title:'Yorktown'},db,actor('owner'));assert.equal(deleted.deleted,true);
});

test("only standalone events may be attached, including for the community owner",async()=>{
 const {db,tables}=fixture();
 for(const id of ["owner","host"]){
  await assert.rejects(seriesAction({operation:"attach-event",seriesId:"series",eventId:"event",year:2026},db,actor(id)),/already belongs to a series/);
 }
 tables.bourbon_series.push({id:"second",owner_id:"host",title:"Another series",winner_award:"Winner",swill_award:"Last"});
 await assert.rejects(seriesAction({operation:"attach-event",seriesId:"second",eventId:"event",year:2026},db,actor("owner")),/Only standalone events/);
 assert.equal(tables.bourbon_editions.length,1);
 tables.bourbon_events.push({id:"standalone",owner_id:"host",state:{ownerId:"host",phase:"setup",participants:[]}});
 const result:any=await seriesAction({operation:"attach-event",seriesId:"series",eventId:"standalone",year:2026},db,actor("owner"));
 assert.equal(result.saved,true);assert.equal(tables.bourbon_editions.length,2);
 await assert.rejects(seriesAction({operation:"attach-event",seriesId:"second",eventId:"standalone",year:2027},db,actor("host")),/already belongs/);
});


test("series deletion requires its owner or the site owner and confirmation of the exact name", async () => {
  const { db, tables } = fixture();
  const deletion = { operation: "delete-series", seriesId: "series", title: "Yorktown", confirmed: true };
  await assert.rejects(seriesAction(deletion, db, actor("invited")), /Only the series creator/);
  await assert.rejects(seriesAction({ ...deletion, confirmed: false }, db, actor("owner")), /Confirm the named series/);
  await assert.rejects(seriesAction({ ...deletion, title: "Old title" }, db, actor("host")), /Confirm the named series/);
  assert.equal(tables.bourbon_series.length, 1);
  assert.deepEqual(await seriesAction(deletion, db, actor("owner")), { deleted: true });
  assert.equal(tables.bourbon_series.length, 0);
  assert.equal(tables.bourbon_events.length, 1);
});


test("series managers can rename both awards without changing edition records", async () => {
  const { db, tables } = fixture();
  const originalEditions = structuredClone(tables.bourbon_editions);
  const change = {
    operation: "rename-awards",
    seriesId: "series",
    winnerAward: " The Yorktown Tumbler ",
    swillAward: "The Swill Award",
  };
  await assert.rejects(seriesAction(change, db, actor("invited")), /Only the series creator/);
  await assert.rejects(seriesAction({ ...change, swillAward: " " }, db, actor("host")), /1–80/);
  const saved = await seriesAction(change, db, actor("owner"));
  assert.deepEqual(saved, { winnerAward: "The Yorktown Tumbler", swillAward: "The Swill Award" });
  assert.equal(tables.bourbon_series[0].winner_award, "The Yorktown Tumbler");
  assert.equal(tables.bourbon_series[0].swill_award, "The Swill Award");
  assert.deepEqual(tables.bourbon_editions, originalEditions);
});


test("standalone revealed events award the winner and last-place profiles exactly once", async () => {
  const {db,tables}=fixture();
  let event=createEvent("host","Standalone tasting",2);
  event=applyCommand(event,actor("host"),{type:"setup",participants:[{name:"Winner",email:"invited@example.com"},{name:"Last",email:"outsider@example.com"}],bottles:[{name:"Winning bottle",ownerIndex:0},{name:"Last bottle",ownerIndex:1}]});
  event.participants[0].accountId="invited";event.participants[1].accountId="outsider";
  event=applyCommand(event,actor("host"),{type:"start"});
  const group=event.groups[0];event=applyCommand(event,actor("host"),{type:"open",groupId:group.id});
  for(const person of event.participants)event=applyCommand(event,{...actor(person.accountId!),guestParticipantId:person.id},{type:"ballot",groupId:group.id,entries:group.bottleIds.map(id=>({bottleId:id,rank:id===event.bottles[0].id?1:2,aroma:8,flavor:8,smoothness:8,enjoyment:8}))});
  event=applyCommand(event,actor("host"),{type:"close",groupId:group.id});event=applyCommand(event,actor("host"),{type:"finish"});
  tables.bourbon_events.push({id:event.id,state:event,created_at:"2026-12-02T10:00:00Z"});
  assert.equal((await seriesAction({operation:"achievements"},db,actor("invited")) as any).awards.length,0);
  event=applyCommand(event,actor("host"),{type:"reveal"});tables.bourbon_events.at(-1).state=event;
  const winner:any=await seriesAction({operation:"achievements"},db,actor("invited"));
  assert.equal(winner.awards.length,1);assert.equal(winner.awards[0].kind,"winner");assert.equal(winner.awards[0].year,2026);assert.equal(winner.awards[0].title,"Standalone tasting");assert.equal(winner.achievements[0].wins,1);
  const last:any=await seriesAction({operation:"achievements"},db,actor("outsider"));assert.equal(last.awards[0].kind,"swill");
  const host:any=await seriesAction({operation:"achievements"},db,actor("host"));assert.equal(host.awards.length,0);
  tables.bourbon_editions.push({id:"linked",series_id:"series",year:2023,event_id:event.id,revision:0});tables.bourbon_series_members.push({series_id:"series",user_id:"invited"});
  const linked:any=await seriesAction({operation:"achievements"},db,actor("invited"));assert.equal(linked.awards.length,1);assert.equal(linked.awards[0].year,2023);assert.equal(linked.awards[0].awardName,"Tumbler");assert.equal(linked.awards[0].title,"Yorktown");
});

test('planned year details prefill authorized creation, allow overrides and do not carry into other years',async()=>{
 const {db,tables}=fixture(),planned={date:'2026-12-27',location:'4405 Yorktown Dr., McDonald, PA 15057',dropOffBefore:'2026-12-24',bourbonOnly:true};
 tables.bourbon_series[0].planned_editions={'2026':planned};
 const manager:any=await seriesAction({operation:'list'},db,actor('host'));assert.deepEqual(manager.series[0].plannedEditions,{'2026':planned});
 const invited:any=await seriesAction({operation:'list'},db,actor('invited'));assert.equal(invited.series[0].plannedEditions,undefined);
 const created:any[]=[];(db as any).rpc=async(name:string,args:any)=>{if(name==='bourbon_create_edition')created.push(args.p_event);return {data:true,error:null};};
 await seriesAction({operation:'create-edition',seriesId:'series',year:2026},db,actor('host'));assert.deepEqual(created[0].eventDetails,planned);
 await seriesAction({operation:'create-edition',seriesId:'series',year:2027},db,actor('host'));assert.deepEqual(created[1].eventDetails,{});
 await seriesAction({operation:'create-edition',seriesId:'series',year:2026,eventDetails:{date:'',location:'',dropOffBefore:'',bourbonOnly:false}},db,actor('host'));assert.deepEqual(created[2].eventDetails,{});
 await seriesAction({operation:'create-edition',seriesId:'series',year:2026,eventDetails:{date:planned.date,location:planned.location}},db,actor('host'));assert.deepEqual(created[3].eventDetails,planned);
 await assert.rejects(seriesAction({operation:'create-edition',seriesId:'series',year:2026,eventDetails:{date:'2026-02-30'}},db,actor('host')),/valid event date/);assert.equal(created.length,4);
});

test('series origin stories are visible only through authorized series access and editable only by series managers',async()=>{
 const {db,tables}=fixture();tables.bourbon_series[0].origin_story='It began with a blind wine tasting.';
 const visible:any=await seriesAction({operation:'detail',seriesId:'series'},db,actor('invited'));assert.equal(visible.originStory,'It began with a blind wine tasting.');
 await assert.rejects(seriesAction({operation:'detail',seriesId:'series'},db,actor('outsider')),/not invited/);
 await assert.rejects(seriesAction({operation:'save-origin-story',seriesId:'series',originStory:'Changed'},db,actor('invited')),/Only the series creator/);
 await seriesAction({operation:'save-origin-story',seriesId:'series',originStory:'  Updated story.  '},db,actor('host'));assert.equal(tables.bourbon_series[0].origin_story,'Updated story.');
 for(const originStory of [null,{},'x'.repeat(4001),'bad\0text'])await assert.rejects(seriesAction({operation:'save-origin-story',seriesId:'series',originStory},db,actor('host')),/4,000/);
 await seriesAction({operation:'save-origin-story',seriesId:'series',originStory:''},db,actor('owner'));assert.equal(tables.bourbon_series[0].origin_story,'');
});
