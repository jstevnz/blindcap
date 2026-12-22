import {bottleEligible} from './event-details.ts';
import { isBlindLocked, canControlBlindAccess } from "./blind-access.ts";
import { authorized, member, canArrangeRoster, isEventAdmin, eventSize, rosterCanChange, type Actor, type Event } from "./engine.ts";
type Membership = { status: string; role: string } | null;
export function canDeleteEvent(
  ownerId: string,
  actorId: string,
  profile: Membership,
) {
  return (
    profile?.status === "active" &&
    (ownerId === actorId || profile.role === "owner")
  );
}
export function eventSummary(
  event: Event,
  createdAt: string,
  hostName: string,
  actor: Actor,
  profile: Membership,
) {
  const seat=member(event,actor),ownBottle=event.bottles.find(b=>b.ownerId===seat?.id);
  return {
    preparation:event.workflowVersion===2&&seat&&!isEventAdmin(event,actor)&&rosterCanChange(event)?{bottleSubmitted:!!(ownBottle?.name&&ownBottle.distillery&&ownBottle.proof&&bottleEligible(event.eventDetails,ownBottle)),bottleDroppedOff:!!seat.bottleDroppedOffAt}:null,
    id: event.id,
    title: event.title,
    phase: event.phase,
    revealed: event.revealed,
    tasterCount: eventSize(event),
    createdAt,
    hostName,
    coordinatorId: event.ownerId,
    hostedByMe: event.ownerId === actor.id,
    managing: isEventAdmin(event, actor),
    canArrangeParticipants:canArrangeRoster(event,actor),
    hostInvitationPending: isEventAdmin(event,actor)&&!!event.hostInvitations?.some(i=>i.recipientId===actor.id&&!i.acceptedAt),
    canResendHostInvite: !!event.hostInvitations?.some(i=>i.invitedBy===actor.id&&!i.acceptedAt&&isEventAdmin(event,{id:i.recipientId,email:""})),
    participating: Boolean(member(event, actor)),
    canOpen: authorized(event, actor),
    canDelete:
      !isBlindLocked(event, actor.id) &&
      canDeleteEvent(event.ownerId, actor.id, profile),
    blindParticipation: isBlindLocked(event, actor.id)
      ? ("blind" as const)
      : event.blindUnlockedIds?.includes(actor.id)
        ? ("unlocked" as const)
        : ("standard" as const),
    canLockBlind:
      canControlBlindAccess(event, actor, profile) &&
      event.phase === "setup" &&
      !isBlindLocked(event, actor.id) &&
      !event.blindUnlockedIds?.includes(actor.id),
    canUnlockBlind:
      canControlBlindAccess(event, actor, profile) &&
      isBlindLocked(event, actor.id),
    blindChangedAt:
      event.blindAccessLog?.filter((x) => x.actorId === actor.id).at(-1)?.at ??
      null,
    revision: event.revision,
  };
}
export type EventSummary = Omit<ReturnType<typeof eventSummary>,"hostInvitationPending"|"canResendHostInvite"|"preparation"|"canArrangeParticipants"> & {canArrangeParticipants?:boolean;hostInvitationPending?:boolean;canResendHostInvite?:boolean;preparation?:{bottleSubmitted:boolean;bottleDroppedOff:boolean}|null};
