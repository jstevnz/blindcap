import type {EventSummary} from './event-management';
import {activePortalEvents} from './portal-events';
export const EVENT_PRESENCE_SIGNAL='blindcap:event-presence';
export const EVENT_RESUME_SIGNAL='blindcap:resume-event';
export type EventPresence={id:string;phase:EventSummary["phase"];revealed:boolean;revision:number};
export function eventIdFromPath(path:string|null){const match=path?.match(/^\/event\/([^/]+)(?:\/|$)/);if(!match)return null;try{return decodeURIComponent(match[1]);}catch{return null;}}
export function selectActiveReturn(events:readonly EventSummary[],currentId?:string|null,preferredId?:string|null){
 const active=activePortalEvents(events);
 return active.find(e=>e.id===currentId)??active.find(e=>e.id===preferredId)??active[0]??null;
}
export function mergeEventPresence(events:readonly EventSummary[],latest:ReadonlyMap<string,EventPresence>){
 return events.map(event=>{const state=latest.get(event.id);return state&&state.revision>=event.revision?{...event,phase:state.phase,revealed:state.revealed,revision:state.revision}:event;});
}
export function presenceFromUnknown(value:unknown):EventPresence|null{
 if(!value||typeof value!=='object')return null;const v=value as Record<string,unknown>;
 return typeof v.id==='string'&&['setup','opening','semifinal','contender','final','complete'].includes(String(v.phase))&&typeof v.revealed==='boolean'&&typeof v.revision==='number'&&Number.isInteger(v.revision)&&v.revision>=0?{id:v.id,phase:v.phase as EventSummary["phase"],revealed:v.revealed,revision:v.revision}:null;
}
export function activeEventsForViewer(viewerId:string|null,catalogOwner:string|null,events:readonly EventSummary[]){return viewerId&&viewerId===catalogOwner?activePortalEvents(events):[];}

export const EVENT_PREPARATION_SIGNAL="blindcap:event-preparation";
