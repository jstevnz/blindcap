import type {Snapshot} from './engine';
export function replacementPours(event:Pick<Snapshot,'admin'|'groups'|'participants'|'bottles'|'rosterCupNumbers'|'withdrawnPours'>){
 if(!event.admin||event.groups.some(group=>group.status!=='waiting'))return [];
 return event.participants.flatMap(person=>{
  const cup=event.rosterCupNumbers?.[person.id];if(cup===undefined)return [];
  const original=event.withdrawnPours.filter(row=>row.cup===cup&&row.id!==person.id);if(!original.length)return [];
  const bottle=event.bottles.find(b=>'ownerId' in b&&b.ownerId===person.id);if(!bottle||!('name' in bottle))return [];
  return [{participantId:person.id,name:('firstName' in person?[person.firstName,'lastName' in person?person.lastName:''].filter(Boolean).join(' '):'')||person.name,cup,bottle:bottle.name,previous:original.map(row=>row.name)}];
 }).sort((a,b)=>a.cup-b.cup);
}
