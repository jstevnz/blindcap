import type {EventSummary} from "./event-management";

export function eventInMotion(event:EventSummary) {
  return event.canOpen && (event.managing || event.hostedByMe || event.participating || event.canArrangeParticipants)
    && !(event.phase === "complete" && event.revealed);
}
export function activePortalEvents(events:readonly EventSummary[]) {
  const priority=(event:EventSummary)=>event.phase === "setup" ? 2 : event.phase === "complete" ? 1 : 0;
  return events.filter(eventInMotion).sort((a,b)=>priority(a)-priority(b)
    || Date.parse(b.createdAt)-Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}
export function eventReturn(event:EventSummary) {
  if(event.canArrangeParticipants&&!event.participating)return {href:`/event/${event.id}?participants=1`,action:'Participants & invitations',role:'Organizing blind',status:'Group setup · Bottle identities hidden',description:'Select your group and send invitations while your assigned host accepts in parallel.'};
  const hosting=event.managing;
  const prep=!hosting?event.preparation:null;
  if(prep){const next=!prep.bottleSubmitted?'bottle':!prep.bottleDroppedOff?'dropoff':'ready';return {href:`/event/${event.id}/welcome${next==='bottle'?'#submit-bottle':next==='dropoff'?'#bottle-drop-off':'#your-next-step'}`,action:next==='bottle'?'Submit your bottle':next==='dropoff'?'Confirm bottle drop-off':'Open your event',role:'You’re participating',status:next==='bottle'?'Next: submit your bottle':next==='dropoff'?'Next: confirm bottle drop-off':'Ready · Waiting for the host',description:next==='bottle'?'Your invitation is accepted. Enter the bottle name, distillery and proof you plan to bring.':next==='dropoff'?'Bottle details saved. Deliver your bottle hidden in a bag, then confirm its physical drop-off.':'Your bottle details and drop-off are confirmed. Return here when your host starts the event.'};}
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
