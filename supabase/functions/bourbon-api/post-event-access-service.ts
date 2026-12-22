import type {SupabaseClient} from '@supabase/supabase-js';
import type {Actor,Event} from './engine.ts';
import {postEventAccess} from './post-event-access.ts';
export async function eventPostEventAccess(db:SupabaseClient,event:Event,actor:Actor,profile:{status:string;role:string}|null){
 if(event.phase!=='complete'||!event.revealed||profile?.status!=='active')return null;
 const {data:edition,error}=await db.from('bourbon_editions').select('id,year,series_id').eq('event_id',event.id).maybeSingle();
 if(error)throw new Error('Unable to load wrap-up email controls. Please refresh.');
 if(!edition)return null;
 const {data:series,error:seriesError}=await db.from('bourbon_series').select('owner_id').eq('id',edition.series_id).maybeSingle();
 if(seriesError)throw new Error('Unable to load wrap-up email controls. Please refresh.');
 const access=postEventAccess(event,actor,profile,edition,series);
 if(!access)return null;
 const {data:campaign,error:campaignError}=await db.from('bourbon_recap_campaigns').select('status,sent_at').eq('edition_id',edition.id).maybeSingle();
 if(campaignError)throw new Error('Unable to load wrap-up status. Please refresh.');
 return campaign?.status==='sent'&&campaign.sent_at?{...access,wrapUpSentAt:campaign.sent_at}:access;
}
