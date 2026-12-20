import test from "node:test";
import assert from "node:assert/strict";
import { createEvent, applyCommand, snapshot, type Snapshot } from "../lib/engine";
import { hostStages, hostFocus, hostFocusKey, resumeHostSection, roundComplete, tasterStatus } from "../lib/host-view";
const owner = { id: "owner", email: "owner@example.com" };
function eventView() {
  let event = createEvent(owner.id, "Host navigation", 12);
  event.scoringVersion = 2;
  event = applyCommand(event, owner, { type: "setup", participants: Array.from({ length: 12 }, (_, i) => ({ name: `Person ${i}`, email: `p${i}@example.com` })), bottles: Array.from({ length: 12 }, (_, i) => ({ name: `Bottle ${i}`, ownerIndex: i })) });
  event = applyCommand(event, owner, { type: "start" });
  return snapshot(event, owner);
}
test("host navigation follows each event's round plan and restores the last valid view", () => {
  const view = eventView();
  assert.deepEqual(hostStages(view).map(stage => stage.id), ["opening", "semifinal", "final"]);
  assert.equal(hostFocus(view), "opening");
  const saved = JSON.stringify({ phase: view.phase, section: "edit", focus: hostFocusKey(view) });
  assert.equal(resumeHostSection(view, saved), "edit");
  assert.equal(resumeHostSection(view, "bad-json"), "opening");
  assert.equal(resumeHostSection(view, JSON.stringify({ phase: view.phase, section: "final", focus: hostFocusKey(view) })), "opening");
  view.phase = "semifinal";
  assert.equal(resumeHostSection(view, saved), "semifinal");
  view.phase = "complete";
  assert.equal(hostFocus(view), "final");
  view.phase = "setup";
  assert.equal(hostFocus(view), "edit");
});
test("host progress gives submitted ballots precedence and keeps waiting distinct from started", () => {
  const view = eventView();
  const group = view.groups[0];
  group.submittedIds = ["submitted"];
  group.startedIds = ["submitted", "started"];
  assert.equal(tasterStatus(group, "submitted"), "done");
  assert.equal(tasterStatus(group, "started"), "started");
  assert.equal(tasterStatus(group, "waiting"), "waiting");
  delete group.startedIds;
  assert.equal(tasterStatus(group, "started"), "waiting");
});
test("round completion waits for all its flights and pending tie-breaks", () => {
  const view = eventView();
  assert.equal(roundComplete(view, "opening"), false);
  view.groups[0].status = "closed";
  assert.equal(roundComplete(view, "opening"), true);
  assert.equal(roundComplete(view, "final"), false);
  view.groups.push({ ...view.groups[0], id: "tie", runoff: true, status: "waiting" });
  assert.equal(roundComplete(view, "opening"), false);
  view.phase = "final";
  assert.equal(hostFocus(view), "opening");
  assert.equal(resumeHostSection(view, JSON.stringify({ section: "final", phase: "final", focus: "old" })), "opening");
  view.groups[1].status = "closed";
  assert.equal(roundComplete(view, "opening"), true);
});

test("home return opens the current host step instead of a previously browsed setup or older round",()=>{
 const view=eventView();
 const stored=JSON.stringify({phase:view.phase,section:"edit",focus:hostFocusKey(view)});
 assert.equal(resumeHostSection(view,stored),"edit");
 assert.equal(resumeHostSection(view,stored,true),"opening");
 view.phase="complete";assert.equal(resumeHostSection(view,stored,true),"final");
 view.phase="setup";assert.equal(resumeHostSection(view,stored,true),"edit");
 view.phase="opening";view.icebreaker={timing:null,status:"waiting",submitted:0,submittedIds:[],startedIds:[],myGuesses:null,pourGuide:null,results:null};
 assert.equal(resumeHostSection(view,stored,true),"icebreaker");
});
