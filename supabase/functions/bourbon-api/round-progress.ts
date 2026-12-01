import type { SupabaseClient } from "@supabase/supabase-js";
import { assert, isEventAdmin, member, type Actor, type Event, type Snapshot } from "./engine.ts";

export async function recordTastingStart(db: SupabaseClient, event: Event, actor: Actor, groupId: unknown) {
  const participant = member(event, actor);
  assert(participant, "Only a registered taster can record tasting progress.");
  const group = event.groups.find(group => group.id === groupId);
  assert(group?.status === "open", "This round is not open.");
  const { error } = await db.from("bourbon_round_progress").upsert({
    event_id: event.id,
    group_id: group.id,
    participant_id: participant.id,
  }, { onConflict: "event_id,group_id,participant_id", ignoreDuplicates: true });
  if (error) throw new Error("Unable to record tasting progress.");
  return { started: true };
}

export async function attachRoundProgress(db: SupabaseClient, event: Event, actor: Actor, view: Snapshot) {
  if (!isEventAdmin(event, actor)) return;
  const { data, error } = await db.from("bourbon_round_progress")
    .select("group_id,participant_id").eq("event_id", event.id);
  if (error) throw new Error("Unable to refresh taster progress.");
  for (const group of view.groups) {
    group.startedIds = (data ?? []).filter(row => row.group_id === group.id).map(row => row.participant_id);
  }
}
