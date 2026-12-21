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
export function hostInvitationEmail(firstName:string,title:string,creator:string,blind:boolean,link:string){
 return {subject:`Your mission, should you accept: ${title.replace(/[\r\n]/g,' ')}`,text:`Hi ${firstName},\n\nYou’ve been selected for the most trusted seat at ${title}: host, keeper of the bottles, and guardian of the big reveal. ${creator} is asking you to take the reins.\n\nThank you for giving your time to make the night run smoothly. The tasters get the mystery; you get the master plan. No cape required—steady pours are appreciated.\n\nReview your instructions and accept hosting here:\n${link}\n\n${hostingAssurance(creator,blind)}\n\nYOUR HOSTING CHECKLIST\n- Check participant acceptances and bottle submissions.\n- Prepare the private pour sheets.\n- Start each round and watch who has submitted.\n- Announce the results when ready, then click Reveal.\n\nBlindcap handles the scoring; you bring the suspense.\n\nSign in with the account this invitation was sent to. The link itself grants no access. Emergency access, if ever needed, must be deliberately unlocked from Event management and is recorded.\n\nThanks for keeping the bottles secret and the night moving.\n\nBlindcap`};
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
