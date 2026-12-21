import {bottleEligible} from './event-details.ts';
import type {Event} from './engine.ts';
import {participantFullName} from './names.ts';
export type PreparationInvitation={participant_id:string;invitee_id?:string;status:string};
export type PreparationRow={participantId:string;name:string;avatarUrl:string|null;invited:boolean;accepted:boolean;bottleSubmitted:boolean;droppedOff:boolean};
export type PreparationProgress={rows:PreparationRow[];expected:number;accepted:number;submitted:number;droppedOff:number;ready:boolean};
export function tastingHasStarted(e:Pick<Event,'groups'|'icebreaker'>){return e.groups.some(g=>g.status!=='waiting'||!!g.openedAt||g.ballots.length>0)||!!e.icebreaker&&(e.icebreaker.status!=='waiting'||!!e.icebreaker.openedAt);}
export function preparationProgress(e:Event,invitations:PreparationInvitation[],people:Record<string,{fullName?:string;avatarUrl?:string|null}>={}):PreparationProgress{
 const rows=e.participants.map(person=>{
  const bottle=e.bottles.find(b=>b.ownerId===person.id),accepted=!!person.accountId&&invitations.some(i=>i.participant_id===person.id&&i.invitee_id===person.accountId&&i.status==='accepted');
  return {participantId:person.id,name:people[person.id]?.fullName||participantFullName(person),avatarUrl:people[person.id]?.avatarUrl??null,invited:!!e.rosterInvited,accepted,bottleSubmitted:!!(bottle?.name&&bottle.distillery&&bottle.proof&&bottleEligible(e.eventDetails,bottle)),droppedOff:!!person.bottleDroppedOffAt};
 });
 const expected=e.tasterCount??(e.participants.length||12);
 return {rows,expected,accepted:rows.filter(r=>r.accepted).length,submitted:rows.filter(r=>r.bottleSubmitted).length,droppedOff:rows.filter(r=>r.droppedOff).length,ready:rows.length===expected&&rows.every(r=>r.invited&&r.accepted&&r.bottleSubmitted&&r.droppedOff)};
}
