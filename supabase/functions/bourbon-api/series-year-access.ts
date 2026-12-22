import type {SupabaseClient} from '@supabase/supabase-js';
import {type Actor,type Event,isEventAdmin} from './engine.ts';
import {getProfile} from './community.ts';
export async function seriesYearAccess(db:SupabaseClient,a:Actor,editionId:string){
 const profile=await getProfile(db,a.id);if(profile?.status!=='active')throw new Error('Approved membership is required.');
 const edition=await db.from('bourbon_editions').select('*').eq('id',editionId).single();if(edition.error||!edition.data)throw new Error('This series year could not be loaded.');
 const series=await db.from('bourbon_series').select('*').eq('id',edition.data.series_id).single();if(series.error||!series.data)throw new Error('This series could not be loaded.');
 const event=edition.data.event_id?await db.from('bourbon_events').select('state').eq('id',edition.data.event_id).single():{data:null,error:null};if(event.error)throw new Error('This event could not be loaded.');
 const state=event.data?.state as Event|undefined;
 if(!(profile.role==='owner'||series.data.owner_id===a.id||(state&&isEventAdmin(state,a))))throw new Error('Only the site owner, series owner or event admin can manage this year’s private notes and recap.');
 return {edition,series,state,profile};
}
