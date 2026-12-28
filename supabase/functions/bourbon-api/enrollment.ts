import {distilleryLabel} from "./distilleries.ts";
import {eventDetailsCopy} from "./event-details.ts";
import {preparationProgress} from "./preparation-progress.ts";
import {resultPeople} from "./photos.ts";
import {invitationHistory} from "./invitation-history.ts";
import {seriesInvitationCopy} from "./series-invitation.ts";
import {bottleDropOffEmail} from "./bottle-drop-off.ts";
import {emailPresentation,type EmailPresentation} from "./email-presentation.ts";
import {invitationBranding} from "./event-branding.ts";
import {profileName} from "./names.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canArrangeRoster, isEventAdmin, member, rosterCanChange, type Event, type Actor } from "./engine.ts";
export type Deliver = (
  to: string,
  subject: string,
  text: string,
  key: string,
  presentation?:EmailPresentation,
) => Promise<unknown>;
export function profileNames(p: {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string;
  display_name: string;
}) {
  const full = p.full_name?.trim() || p.display_name.trim();
  return {
    firstName: p.first_name || full.split(/\s+/)[0] || "",
    lastName: p.last_name || full.split(/\s+/).slice(1).join(" "),
  };
}
export async function linkReserved(db: SupabaseClient, userId: string) {
  const { error } = await db.rpc("link_bourbon_reserved_participants", {
    p_user: userId,
  });
  if (error)
    throw new Error("Unable to connect your reserved event invitations.");
}
export async function emailEnrollment(
  db: SupabaseClient,
  e: Event,
  deliver: Deliver,
  onlyUser?: string,
) {
  const outcomes: {
    participantId: string;
    name: string;
    sent: boolean;
    error?: string;
  }[] = [];
  const branding=await invitationBranding(db,e.id,e.title);
  const history=await invitationHistory(db,e.id);
  for (const p of e.participants) {
    if (onlyUser && p.accountId !== onlyUser) continue;
    try {
      const table = p.accountId
          ? "bourbon_member_invites"
          : "bourbon_reserved_participants",
        field = p.accountId ? "email_sent_at" : "registration_sent_at";
      const { data: row, error } = await db
        .from(table)
        .select("*")
        .eq("event_id", e.id)
        .eq("participant_id", p.id)
        .maybeSingle();
      if (error || !row)
        throw new Error("Save this participant and publish invitations first.");
      if (row[field] || (p.accountId && row.status === "accepted")) {
        outcomes.push({ participantId: p.id, name: p.name, sent: true });
        continue;
      }
      const link = p.accountId
        ? `https://blindcap.net/event/${e.id}/welcome`
        : "https://blindcap.net/register";
      const text = `Hi ${p.firstName ?? p.name},\n\n${history ? seriesInvitationCopy(history,p.accountId) : `You’re invited to ${e.title}.`}\n\n${eventDetailsCopy(e.eventDetails)}\n\n${p.accountId ? "YOUR NEXT STEPS\n1. Open your welcome page and sign in with this email.\n2. Accept your event invitation.\n3. Enter the bottle name, distillery and proof you plan to bring." : `YOUR NEXT STEPS\n1. Create your Blindcap profile using the email address that received this message.\n2. Verify your email and wait for community approval.\n3. Your seat is reserved; once approved, you’ll receive your event invitation.\n\nAlready have a profile? Sign in with this email to find your reserved invitation.`}\n\n${link}\n\nBottle identities stay hidden from other tasters. Your host can help update a bottle before the event begins.\n\n${bottleDropOffEmail}\n\nBlindcap`;
      await deliver(
        p.email,
        `Your seat is reserved: ${e.title.replace(/[\r\n]/g, " ")}`,
        text,
        `${e.id}:${p.id}:${p.accountId ? "event" : "registration"}`,
        emailPresentation(text,branding),
      );
      const { error: save } = await db
        .from(table)
        .update({ [field]: new Date().toISOString() })
        .eq("event_id", e.id)
        .eq("participant_id", p.id);
      if (save)
        throw new Error(
          "Email was accepted but its status could not be saved; retry is protected against duplicates.",
        );
      outcomes.push({ participantId: p.id, name: p.name, sent: true });
    } catch (error) {
      outcomes.push({
        participantId: p.id,
        name: p.name,
        sent: false,
        error:
          error instanceof Error ? error.message : "Unable to send invitation.",
      });
    }
  }
  return {
    outcomes,
    sent: outcomes.filter((x) => x.sent).length,
    failed: outcomes.filter((x) => !x.sent).length,
  };
}
export async function notifyEnrollmentForUser(
  db: SupabaseClient,
  userId: string,
  deliver: Deliver,
) {
  await linkReserved(db, userId);
  const { data: invites, error } = await db
    .from("bourbon_member_invites")
    .select("event_id")
    .eq("invitee_id", userId)
    .eq("status", "pending")
    .is("email_sent_at", null);
  if (error) throw new Error("Unable to load pending event invitations.");
  for (const id of [...new Set((invites ?? []).map((x) => x.event_id))]) {
    const { data } = await db
      .from("bourbon_events")
      .select("state")
      .eq("id", id)
      .maybeSingle();
    if (data?.state.workflowVersion === 2 && data.state.rosterInvited)
      await emailEnrollment(db, data.state, deliver, userId);
  }
}
export async function enrollmentAction(
  input: Record<string, any>,
  db: SupabaseClient,
  e: Event,
  a: Actor,
  deliver: Deliver,
) {
  if (e.workflowVersion !== 2)
    throw new Error("This event uses the original setup process.");
  if (input.operation === "welcome"||input.operation === "progress") {
    const admin = isEventAdmin(e, a),
      { data: invitation, error } = await db
        .from("bourbon_member_invites")
        .select("participant_id,status")
        .eq("event_id", e.id)
        .eq("invitee_id", a.id)
        .maybeSingle();
    if (error) throw new Error("Unable to verify your invitation.");
    if (!admin && !canArrangeRoster(e,a) && !["pending", "accepted"].includes(invitation?.status ?? ""))
      throw new Error(
        "Sign in with the approved profile invited to this event.",
      );
    const seat = e.participants.find(
        (p) => p.id === invitation?.participant_id,
      ),
      b =
        invitation?.status === "accepted"
          ? e.bottles.find((b) => b.ownerId === seat?.id)
          : null;
    const {data:allInvites,error:progressError}=await db.from("bourbon_member_invites").select("participant_id,invitee_id,status").eq("event_id",e.id);
    if(progressError)throw new Error("Unable to load event preparation progress.");
    if(input.operation==='progress')return {revision:e.revision,phase:e.phase,revealed:e.revealed,accepted:invitation?.status==='accepted',preparationProgress:preparationProgress(e,allInvites??[])};
    const { data: edition } = await db
      .from("bourbon_editions")
      .select("series_id")
      .eq("event_id", e.id)
      .maybeSingle();
    const people=await resultPeople(db,e);
    return {
      preparationProgress:preparationProgress(e,allInvites??[],people),
      canArrangeParticipants:canArrangeRoster(e,a),
      id: e.id,
      title: e.title,
      eventDetails:e.eventDetails,
      cupNumbering: e.cupNumbering,
      roundFormat:e.roundFormat,
      scoringVersion: e.phase === "setup" ? 2 : e.scoringVersion,
      eventType: e.eventType ?? "bourbon-tasting",
      icebreakerEnabled: !!e.icebreaker,
      phase: e.phase,
      revision: e.revision,
      participantId: seat?.id ?? null,
      accepted: invitation?.status === "accepted",
      admin,
      seriesId: edition?.series_id ?? null,
      canConfirmDropoff:rosterCanChange(e),
      bottleDroppedOffAt:invitation?.status==='accepted'?seat?.bottleDroppedOffAt??null:null,
      ownBottle: b
        ? { name: b.name, bourbonConfirmed:b.bourbonConfirmed, distillery: b.distillery?distilleryLabel(b.distillery):"", proof: b.proof ?? "" }
        : null,
      ready: e.phase !== "setup",
    };
  }
  if (!isEventAdmin(e,a)&&!(canArrangeRoster(e,a)&&["search","profile","send"].includes(String(input.operation))))
    throw new Error("Only event admins can manage participant enrollment.");
  if (input.operation === "host-accept") {
    if (!rosterCanChange(e) || !e.rosterInvited) throw new Error("Acceptance can only be confirmed before tasting starts.");
    if (input.confirmed !== true) throw new Error("Confirm this participant is attending.");
    const participant = e.participants.find(p=>p.id===input.participantId);
    if (!participant?.accountId) throw new Error("The participant must first have an approved BlindCap profile.");
    const {data,error}=await db.rpc("bourbon_accept_member_invite",{p_event:e.id,p_seat:participant.id,p_user:participant.accountId});
    if(error || !data) throw new Error("Unable to confirm acceptance. Check that this participant has an active profile and a current invitation.");
    return {accepted:true};
  }
  if (input.operation === "search") {
    const query = String(input.query ?? "")
      .trim()
      .slice(0, 80)
      .replace(/[^a-z0-9 _-]/gi, "");
    if (query.length < 2) return { profiles: [] };
    const pattern = "%" + query.replace(/[_%]/g, "\\$&") + "%";
    const { data, error } = await db
      .from("bourbon_profiles")
      .select("id,display_name,first_name,last_name,full_name")
      .eq("status", "active")
      .eq("discoverable", true)
      .or(
        `full_name.ilike.${pattern},first_name.ilike.${pattern},last_name.ilike.${pattern}`,
      )
      .limit(10);
    if (error) throw new Error("Unable to search member profiles.");
    return {
      profiles: (data ?? []).map((p) => ({
        id: p.id,
        displayName: profileName(p),
        ...profileNames(p),
      })),
    };
  }
  if (input.operation === "profile") {
    const { data, error } = await db
      .from("bourbon_profiles")
      .select("id,display_name,first_name,last_name,full_name,email")
      .eq("id", input.profileId)
      .eq("status", "active")
      .eq("discoverable", true)
      .maybeSingle();
    if (error || !data)
      throw new Error("Select an available approved profile.");
    return {
      profile: { id: data.id, ...profileNames(data), email: data.email },
    };
  }
  if (input.operation === "send") {
    if (!e.rosterInvited)
      throw new Error(
        "Publish the saved participant list before emailing invitations.",
      );
    return emailEnrollment(db, e, deliver);
  }
  throw new Error("Unknown enrollment action.");
}
