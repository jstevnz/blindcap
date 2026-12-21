import {eventDetailsCopy,dropOffDeadlineLabel,bourbonOnlyCopy,type EventDetails} from "./event-details.ts";
import {isEventAdmin,type Event,type Actor} from "./engine.ts";
export function addHostInvitation(e:Event,recipientId:string,invitedBy:string,at:string):Event {
 if(!isEventAdmin(e,{id:recipientId,email:""}))throw new Error("Choose an assigned, non-blind event host.");
 if(recipientId===invitedBy)return e;
 const next=structuredClone(e);
 next.hostInvitations=[...(next.hostInvitations??[]).filter(i=>i.recipientId!==recipientId),{recipientId,invitedBy,createdAt:at}];
 return next;
}
export function hostInvitationFor(e:Event,a:Actor){
 if(!isEventAdmin(e,a))throw new Error("Sign in with the approved account assigned to host this event.");
 const invitation=e.hostInvitations?.find(i=>i.recipientId===a.id);
 if(!invitation)throw new Error("There is no hosting invitation for this account.");
 return invitation;
}
export function acceptHostInvitation(e:Event,a:Actor,revision:unknown,confirmed:unknown,at:string):Event {
 const invite=hostInvitationFor(e,a);
 if(invite.acceptedAt)return e;
 if(revision!==e.revision||confirmed!==true)throw new Error("Review the hosting instructions and confirm again.");
 const next=structuredClone(e);next.hostInvitations!.find(i=>i.recipientId===a.id)!.acceptedAt=at;next.revision++;return next;
}
export function hostingAssurance(creator:string,blind:boolean){
 return blind?`${creator}’s event access is sealed for blind participation. They cannot see other participants’ bottle submissions, pour sheets or unrevealed results through normal event access. If they taste, they see the bottles and results at The Reveal alongside everyone else. Bottle information is managed by the assigned host team.`:`${creator} created this event. Bottle information is available to the assigned host team. The creator has not enabled blind participation, so this invitation does not claim that their admin access is sealed.`;
}
export function hostInvitationEmail(firstName:string,title:string,creator:string,blind:boolean,link:string,details?:EventDetails){
 const participantSteps=[
  'Accept their event invitation in BlindCap.',
  'Enter the bottle name, distillery and proof they plan to bring.',
  ...(details?.bourbonOnly?[bourbonOnlyCopy]:[]),
  `Drop off their bottle ${details?.dropOffBefore?'before '+dropOffDeadlineLabel(details.dropOffBefore):'before the event'}, concealed in a brown bag or another opaque covering, with their name or initials on both the bottle and the bag.`,
  'Confirm bottle drop-off in BlindCap after delivery. You can also confirm receipt for them.',
 ];
 return {subject:`Thank you for hosting ${title.replace(/[\r\n]/g,' ')}`,text:[
  `Hi ${firstName},`,
  `${creator} has invited you to host ${title}. Thank you for giving your time to the group—we really appreciate your help.`,
  'This entire app was built to make hosting easier. BlindCap provides clear pour directions, keeps track of everyone’s progress and handles the scoring automatically. There’s no need for pen-and-paper scoring or adding up results.',
  eventDetailsCopy(details),
  `ACCEPT YOUR HOSTING INVITATION\nPlease open the link below and sign in with the email address this invitation was sent to, then select “Accept hosting & continue”.\n${link}`,
  `WHAT PARTICIPANTS RECEIVE\nTheir invitations include these preparation steps:\n${participantSteps.map(step=>'- '+step).join('\n')}`,
  'HOW BLINDCAP WILL HELP\n- Your host screen shows who has accepted, submitted their bottle and confirmed drop-off.\n- Once all bottle details are in, private pour sheets help you prepare Round 1 and any included Ice Breaker before guests arrive. Later-round directions appear as the tasting progresses.\n- Scoring is automatic. At the end, you can review the final results privately before sharing The Reveal with everyone.',
  `KEEPING THE TASTING BLIND\n${hostingAssurance(creator,blind)}`,
  'Thank you again for helping make the night possible. We’re grateful to have you with us.',
  'BlindCap',
 ].join('\n\n')};
}

export function sealSeriesCreator(e:Event,creatorId:string,confirmed:unknown,at:string):Event {
 if(e.ownerId===creatorId)return e;
 if(confirmed!==true)throw new Error('Confirm that assigning this host seals your event access for blind participation.');
 const next=structuredClone(e);
 next.createdBy=creatorId;
 next.blindParticipantIds=[...new Set([...(next.blindParticipantIds??[]),creatorId])];
 next.blindAccessLog=[...(next.blindAccessLog??[]),{actorId:creatorId,action:'lock',at}];
 return addHostInvitation(next,next.ownerId,creatorId,at);
}
