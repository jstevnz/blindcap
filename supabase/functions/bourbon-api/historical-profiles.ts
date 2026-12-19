import type { SupabaseClient } from "@supabase/supabase-js";

// Called only after communityAction verifies the signed-in community owner.
export async function historicalProfileAction(db: SupabaseClient, actorId: string, input: Record<string, unknown>) {
  if (typeof input.personId !== "string") throw new Error("Choose a historical profile.");
  if (input.operation === "link-historical-profile") {
    if (input.confirmed !== true || typeof input.profileId !== "string" || typeof input.email !== "string")
      throw new Error("Confirm the member account and email before linking.");
    const { error } = await db.rpc("bourbon_link_historical_profile", {
      p_actor: actorId, p_person: input.personId, p_profile: input.profileId, p_email: input.email,
    });
    if (error) throw new Error("Unable to link this profile. Check that the account is approved and the historical profile has not already been linked or included in the same year.");
    return { linked: true, profileId: input.profileId };
  }
  const { data: person, error } = await db.from("bourbon_series_people").select("id,name,series_id,profile_id").eq("id", input.personId).maybeSingle();
  if (error || !person) throw new Error("Historical profile not found.");
  const [{ data: series, error: se }, { data: editions, error: ee }] = await Promise.all([
    db.from("bourbon_series").select("title,winner_award,swill_award").eq("id",person.series_id).single(),
    db.from("bourbon_editions").select("year,historical_entries").eq("series_id",person.series_id).is("event_id",null).order("year", { ascending:false }),
  ]);
  if (se || ee || !series) throw new Error("Unable to load historical profile.");
  const history = (editions ?? []).flatMap(edition => (edition.historical_entries ?? [])
    .filter((row: {personId:string}) => row.personId === person.id)
    .map((row: Record<string,unknown>) => ({...row, year:edition.year})));
  return { person, series, history };
}
