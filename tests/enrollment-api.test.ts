import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createEvent, applyCommand } from "../lib/engine";
import {
  emailEnrollment,
  enrollmentAction,
} from "../supabase/functions/bourbon-api/enrollment";
const host = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "host@example.com",
  },
  member = "22222222-2222-4222-8222-222222222222";
function fixture() {
  let e = createEvent(host.id, "Invitation example", 2);
  e.workflowVersion = 2;
  e = applyCommand(e, host, {
    type: "roster-seat",
    slot: 0,
    firstName: "Member",
    lastName: "One",
    email: "member@example.com",
    accountId: member,
  });
  e = applyCommand(e, host, {
    type: "roster-seat",
    slot: 1,
    firstName: "New",
    lastName: "Person",
    email: "new@example.com",
  });
  e = applyCommand(e, host, { type: "invite-roster" });
  const tables: Record<string, any[]> = {
    bourbon_member_invites: [
      {
        event_id: e.id,
        participant_id: e.participants[0].id,
        invitee_id: member,
        status: "pending",
        email_sent_at: null,
      },
    ],
    bourbon_reserved_participants: [
      {
        event_id: e.id,
        participant_id: e.participants[1].id,
        email: "new@example.com",
        registration_sent_at: null,
      },
    ],
    bourbon_editions: [],
    bourbon_profiles: [
      {
        id: member,
        username: "member",
        display_name: "Nickname",
        first_name: "Member",
        last_name: "One",
        email: "member@example.com",
        status: "active",
        discoverable: true,
        mailing_address: { line1: "PRIVATE ADDRESS" },
      },
    ],
  };
  class Q {
    filters: ((r: any) => boolean)[] = [];
    values: any;
    constructor(readonly table: string) {}
    select() {
      return this;
    }
    eq(k: string, v: any) {
      this.filters.push((r) => r[k] === v);
      return this;
    }
    lt(k: string,v: any) { this.filters.push(r=>r[k]<v); return this; }
    order() { return this; }
    in(k:string, values:any[]) { this.filters.push(r=>values.includes(r[k])); return this; }
    single() { return this.maybeSingle(); }
    is(k: string, v: any) {
      return this.eq(k, v);
    }
    or() {
      return this;
    }
    limit() {
      return this;
    }
    update(v: any) {
      this.values = v;
      return this;
    }
    result() {
      const rows = (tables[this.table] ?? []).filter((r) =>
        this.filters.every((f) => f(r)),
      );
      if (this.values) rows.forEach((r) => Object.assign(r, this.values));
      return { data: rows, error: null };
    }
    maybeSingle() {
      const r = this.result();
      return Promise.resolve({ data: r.data[0] ?? null, error: null });
    }
    then(a: any, b: any) {
      return Promise.resolve(this.result()).then(a, b);
    }
  }
  const db = {
    from: (table: string) => new Q(table),
  } as unknown as SupabaseClient;
  return { e, db, tables };
}
test("bulk invitations send signup versus welcome links and retry only unsent recipients", async () => {
  const { e, db, tables } = fixture(),
    sent: { to: string; text: string; key: string }[] = [];
  let fail = true;
  const deliver = async (
    to: string,
    subject: string,
    text: string,
    key: string,
  ) => {
    if (to === "new@example.com" && fail)
      throw new Error("Temporary delivery failure");
    sent.push({ to, text, key });
  };
  const first = await emailEnrollment(db, e, deliver);
  assert.equal(first.sent, 1);
  assert.equal(first.failed, 1);
  assert.ok(sent[0].text.includes(`/event/${e.id}/welcome`));
  assert.ok(!sent[0].text.includes("PRIVATE ADDRESS"));
  fail = false;
  const retry = await emailEnrollment(db, e, deliver);
  assert.equal(retry.failed, 0);
  assert.equal(sent.length, 2);
  assert.ok(sent[1].text.includes("https://blindcap.net/register"));
  assert.ok(sent[1].text.includes("verify") || sent[1].text.includes("Verify"));
  assert.ok(tables.bourbon_reserved_participants[0].registration_sent_at);
  await emailEnrollment(db, e, deliver);
  assert.equal(sent.length, 2);
});
test("welcome previews are invitation-scoped and pending invitees cannot see bottle submissions", async () => {
  const { e, db, tables } = fixture();
  e.bottles = [
    {
      id: "secret",
      number: 1,
      name: "Private bottle",
      distillery: "Private",
      proof: 100,
      ownerId: e.participants[0].id,
    },
  ];
  const actor = { id: member, email: "member@example.com" };
  const pending: any = await enrollmentAction(
    { operation: "welcome" },
    db,
    e,
    actor,
    async () => {},
  );
  assert.equal(pending.accepted, false);
  assert.equal(pending.ownBottle, null);
  assert.ok(!JSON.stringify(pending).includes("Private bottle"));
  tables.bourbon_member_invites[0].status = "accepted";
  const accepted: any = await enrollmentAction(
    { operation: "welcome" },
    db,
    e,
    actor,
    async () => {},
  );
  assert.equal(accepted.ownBottle?.name, "Private bottle");
  assert.ok(!JSON.stringify(accepted).includes("secret"));
  await assert.rejects(
    enrollmentAction(
      { operation: "welcome" },
      db,
      e,
      { id: "other", email: "other@example.com" },
      async () => {},
    ),
    /invited/,
  );
  await assert.rejects(
    enrollmentAction(
      { operation: "profile", profileId: member },
      db,
      e,
      actor,
      async () => {},
    ),
    /Only event admins/,
  );
});
test("profile search returns names without email until host selects the profile; addresses never appear", async () => {
  const { e, db } = fixture();
  const search: any = await enrollmentAction(
    { operation: "search", query: "Member" },
    db,
    e,
    host,
    async () => {},
  );
  assert.equal(search.profiles[0].firstName, "Member");
  assert.ok(!JSON.stringify(search).includes("member@example.com"));
  assert.ok(!JSON.stringify(search).includes("PRIVATE ADDRESS"));
  const chosen: any = await enrollmentAction(
    { operation: "profile", profileId: member },
    db,
    e,
    host,
    async () => {},
  );
  assert.equal(chosen.profile.email, "member@example.com");
  assert.ok(!JSON.stringify(chosen).includes("PRIVATE ADDRESS"));
});

test("bulk event invitations embed the event logo for both member and reserved signup emails",async()=>{
 const {e,db,tables}=fixture();
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfXsAAAAASUVORK5CYII=","base64");
 tables.bourbon_editions.push({event_id:e.id,series_id:"series",year:2026});tables.bourbon_series=[{id:"series",title:"Series",winner_award:"Tumbler",swill_award:"Swill",logo_path:"series/logo.png"}];
 let downloads=0;
 (db as any).storage={from:()=>({download:async()=>{downloads++;return {data:new Blob([png]),error:null};}})};
 const delivered:import("../lib/email-presentation").EmailPresentation[]=[];
 await emailEnrollment(db,e,async(to,subject,text,key,presentation)=>{assert.ok(presentation);delivered.push(presentation);});
 assert.equal(delivered.length,2);assert.equal(downloads,1);
 assert.ok(delivered.every(email=>email.html.includes('src="cid:blindcap-event-logo"') && email.attachments?.[0].content===png.toString("base64")));
});

 test("series invitation emails resolve linked historical profiles and exclude hidden live results",async()=>{
 const {e,db,tables}=fixture();
 tables.bourbon_editions=[{event_id:e.id,series_id:"series",year:2026},{event_id:null,series_id:"series",year:2025,historical_entries:[{personId:"historical",name:"Old name",bottle:"Last winner",proof:100,place:1,award:"winner"},{personId:"other",name:"Other",bottle:"Last place",proof:90,place:2,award:"swill"}]},{event_id:"hidden",series_id:"series",year:2024}];
 tables.bourbon_series=[{id:"series",title:"Annual Night",winner_award:"Tumbler",swill_award:"Swill"}];
 tables.bourbon_series_people=[{id:"historical",series_id:"series",profile_id:member}];
 tables.bourbon_events=[{id:"hidden",state:{...e,phase:"complete",revealed:false}}];
 const sent:{to:string;text:string}[]=[];
 await emailEnrollment(db,e,async(to,subject,text)=>{sent.push({to,text});});
 assert.equal(sent.length,2);
 assert.match(sent[0].text,/Last winner finished 1st of 2/);
 assert.match(sent[0].text,/Congratulations again on Tumbler/);
 assert.match(sent[0].text,/100.0 proof/);
 assert.match(sent[1].text,/Welcome to the table/);
 assert.doesNotMatch(sent[1].text,/Last winner|Congratulations again/);
 assert.match(sent[0].text,/both the bottle and the bag/);
 });
test('lightweight progress detects accepted invitations without an event revision change and returns no bottle details',async()=>{
 const {e,db,tables}=fixture(),actor={id:member,email:'member@example.com'};e.bottles=[{id:'private-id',number:1,ownerId:e.participants[0].id,name:'Secret bourbon',distillery:'Secret distillery',proof:137}];
 const before=await enrollmentAction({operation:'progress'},db,e,actor,async()=>{throw Error('must not send');});assert.ok('preparationProgress' in before&&before.preparationProgress);assert.equal(before.preparationProgress.rows[0].accepted,false);
 tables.bourbon_member_invites[0].status='accepted';const after=await enrollmentAction({operation:'progress'},db,e,actor,async()=>{});assert.ok('revision' in before&&'revision' in after);assert.equal(after.revision,before.revision);assert.ok('preparationProgress' in after&&after.preparationProgress);assert.equal(after.preparationProgress.rows[0].accepted,true);
 const serialized=JSON.stringify(after);for(const secret of ['Secret bourbon','Secret distillery','private-id','ownBottle','pourGuide','"proof":137'])assert.ok(!serialized.includes(secret));
 await assert.rejects(enrollmentAction({operation:'progress'},db,e,{id:'stranger',email:'none@example.com'},async()=>{}),/Sign in with the approved profile/);
});

test('participation emails and invitation welcome include the saved event date and address, never another bottle',async()=>{
 const {e,db}=fixture();e.eventDetails={date:'2026-12-27',location:'4405 Yorktown Dr., McDonald, PA 15057',dropOffBefore:'2026-12-24',bourbonOnly:true};
 e.bottles=[{id:'private-bottle',ownerId:e.participants[0].id,number:1,name:'SECRET BOURBON',proof:134}];
 const sent:{text:string;html:string}[]=[];
 await emailEnrollment(db,e,async(to,subject,text,key,presentation)=>{sent.push({text,html:presentation?.html??''});});
 assert.equal(sent.length,2);for(const email of sent){assert.match(email.text,/Sunday, December 27, 2026/);assert.match(email.html,/4405 Yorktown Dr., McDonald, PA 15057/);assert.doesNotMatch(email.text,/SECRET BOURBON/);assert.match(email.text,/before Christmas Eve/);assert.match(email.text,/Bourbon only for this event/);}
 const welcome=await enrollmentAction({operation:'welcome'},db,e,{id:member,email:'member@example.com'},async()=>{throw Error('No email expected');});
 assert.ok('eventDetails' in welcome);assert.deepEqual(welcome.eventDetails,e.eventDetails);
});
