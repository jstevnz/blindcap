import type {EventSummary} from "./event-management";

export function eventInMotion(event:EventSummary) {
  return event.canOpen && (event.managing || event.hostedByMe || event.participating)
    && !(event.phase === "complete" && event.revealed);
}
export function activePortalEvents(events:readonly EventSummary[]) {
  const priority=(event:EventSummary)=>event.phase === "setup" ? 2 : event.phase === "complete" ? 1 : 0;
  return events.filter(eventInMotion).sort((a,b)=>priority(a)-priority(b)
    || Date.parse(b.createdAt)-Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}
export function eventReturn(event:EventSummary) {
  const hosting=event.managing;
  return {
    href:event.hostInvitationPending?`/event/${event.id}/host`:`/event/${event.id}?resume=current`,
    action:event.hostInvitationPending?"Accept hosting":hosting ? "Resume hosting" : "Return to event",
    role:hosting ? "You’re hosting" : "You’re participating",
    status:event.phase === "setup" ? "Getting ready" : event.phase === "complete" ? "Waiting for The Reveal" : "Tasting in progress",
    description:event.phase === "setup"
      ? hosting ? "Continue invitations, check participant signups and bottle details, and get everyone ready." : "Check your event signup and bottle details, then get ready for your host to begin."
      : event.phase === "complete"
        ? hosting ? "Review the final standings and reveal the results when you’re ready." : "Your tasting is finished. Return to the event while your host prepares The Reveal."
        : hosting ? "Return to the current round, pour directions and your tasters’ progress." : "Pick up your current round, saved selections or the latest blind comparison.",
  };
}
