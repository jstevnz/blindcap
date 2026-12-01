import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createEvent, applyCommand, snapshot } from "../lib/engine";
import { recordTastingStart, attachRoundProgress } from "../supabase/functions/bourbon-api/round-progress";
const host = { id: "host", email: "host@example.com" };
function fixture() {
  let event = createEvent(host.id, "Progress test", 2);
  event = applyCommand(event, host, { type: "setup", participants: [{ name: "One", email: "one@example.com" }, { name: "Two", email: "two@example.com" }], bottles: [{ name: "First", ownerIndex: 0 }, { name: "Second", ownerIndex: 1 }] });
  event = applyCommand(event, host, { type: "start" });
  event = applyCommand(event, host, { type: "open", groupId: event.groups[0].id });
  const rows: Record<string, unknown>[] = [];
  let reads = 0;
  const db = { from: () => ({
    upsert: async (row: Record<string, unknown>, options: { ignoreDuplicates: boolean }) => {
      assert.equal(options.ignoreDuplicates, true);
      if (!rows.some(existing => existing.event_id === row.event_id && existing.group_id === row.group_id && existing.participant_id === row.participant_id)) rows.push(row);
      return { error: null };
    },
    select: () => ({ eq: async (_: string, id: string) => { reads++; return { data: rows.filter(row => row.event_id === id), error: null }; } }),
  }) } as unknown as SupabaseClient;
  return { event, db, rows, reads: () => reads };
}
test("tasting activity is idempotent, seat-bound, and independent of score revisions", async () => {
  const f = fixture();
  const actor = { id: "one", email: "one@example.com" };
  const before = JSON.stringify(f.event);
  await Promise.all([recordTastingStart(f.db, f.event, actor, f.event.groups[0].id), recordTastingStart(f.db, f.event, actor, f.event.groups[0].id)]);
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows[0].participant_id, f.event.participants[0].id);
  assert.equal(JSON.stringify(f.event), before);
  await assert.rejects(recordTastingStart(f.db, f.event, host, f.event.groups[0].id), /registered taster/);
  await assert.rejects(recordTastingStart(f.db, f.event, actor, "other"), /not open/);
  f.event.groups[0].status = "closed";
  await assert.rejects(recordTastingStart(f.db, f.event, actor, f.event.groups[0].id), /not open/);
});
test("only authorized host snapshots receive per-person started status", async () => {
  const f = fixture();
  const actor = { id: "one", email: "one@example.com" };
  await recordTastingStart(f.db, f.event, actor, f.event.groups[0].id);
  const privateView = snapshot(f.event, actor);
  await attachRoundProgress(f.db, f.event, actor, privateView);
  assert.equal(f.reads(), 0);
  assert.equal(privateView.groups[0].startedIds, undefined);
  const adminView = snapshot(f.event, host);
  await attachRoundProgress(f.db, f.event, host, adminView);
  assert.deepEqual(adminView.groups[0].startedIds, [f.event.participants[0].id]);
});
