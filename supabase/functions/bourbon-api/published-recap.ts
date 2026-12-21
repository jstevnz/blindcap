import type {SupabaseClient} from '@supabase/supabase-js';
import {recapPresentation,type RecapModel} from './post-event-recap-shared.ts';
import {supportsNightHistory} from './night-notes-shared.ts';
export function publicRecapSnapshot(campaign:{subject:string;message:string;model:RecapModel;published_at:string|null}){
 if(!campaign.published_at)return null;
 // Render the sent snapshot; never return the model, recipient addresses, draft or private notes.
 return {subject:campaign.subject,publishedAt:campaign.published_at,html:recapPresentation(campaign.model,campaign.subject,campaign.message).html};
}
export async function publishedYearRecaps(db:SupabaseClient,editions:{id:string;year:number;eventId:string|null;revealed:boolean}[]){
 const ids=editions.filter(e=>e.revealed&&supportsNightHistory(e.year,!!e.eventId)).map(e=>e.id);
 if(!ids.length)return new Map<string,ReturnType<typeof publicRecapSnapshot>>();
 const {data,error}=await db.from('bourbon_recap_campaigns').select('edition_id,subject,message,model,published_at').in('edition_id',ids);
 if(error)throw new Error('Unable to load the published event recap.');
 return new Map((data??[]).flatMap(row=>{const recap=publicRecapSnapshot(row);return recap?[[row.edition_id,recap] as const]:[];}));
}
