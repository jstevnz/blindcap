import {isEventAdmin,type Actor,type Event} from './engine.ts';
export type PostEventAccess={editionId:string;title:string;year:number;canManageNotes:boolean;wrapUpSentAt?:string|null};
export function postEventAccess(event:Event,actor:Actor,profile:{status:string;role:string}|null,edition:{id:string;year:number}|null,series:{owner_id?:string}|null):PostEventAccess|null{
 if(event.phase!=='complete'||!event.revealed||profile?.status!=='active'||!edition||!series)return null;
 if(!(profile.role==='owner'||series.owner_id===actor.id||isEventAdmin(event,actor)))return null;
 return {editionId:edition.id,title:event.title,year:edition.year,canManageNotes:edition.year>=2026};
}
