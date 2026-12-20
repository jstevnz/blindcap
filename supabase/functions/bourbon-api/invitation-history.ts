import type {SupabaseClient} from '@supabase/supabase-js';
import type {Event} from './engine.ts';
import {revealedEntries,type HistoryEntry} from './series-shared.ts';
import type {InvitationHistory} from './series-invitation.ts';
export async function invitationHistory(db:SupabaseClient,eventId:string):Promise<InvitationHistory|null>{
 const {data:edition,error}=await db.from('bourbon_editions').select('series_id,year').eq('event_id',eventId).maybeSingle();
 if(error)throw new Error('Unable to load invitation history. Please retry.');
 if(!edition)return null;
 const [series,editions,people]=await Promise.all([
  db.from('bourbon_series').select('title,winner_award,swill_award').eq('id',edition.series_id).single(),
  db.from('bourbon_editions').select('year,event_id,historical_entries').eq('series_id',edition.series_id).lt('year',edition.year).order('year'),
  db.from('bourbon_series_people').select('id,profile_id').eq('series_id',edition.series_id),
 ]);
 if(series.error||editions.error||people.error)throw new Error('Unable to load invitation history. Please retry.');
 const ids=(editions.data??[]).flatMap(e=>e.event_id?[e.event_id]:[]);
 const events=ids.length?await db.from('bourbon_events').select('id,state').in('id',ids):{data:[],error:null};
 if(events.error)throw new Error('Unable to load invitation history. Please retry.');
 return {title:series.data.title,year:edition.year,winnerAward:series.data.winner_award,swillAward:series.data.swill_award,editions:(editions.data??[]).map(e=>{
  if(e.event_id){const state=events.data?.find(x=>x.id===e.event_id)?.state as Event|undefined;const entries=state?revealedEntries(state):null;return {year:e.year,revealed:!!entries,entries};}
  return {year:e.year,revealed:true,entries:(e.historical_entries??[]).map((r:HistoryEntry)=>({...r,profileId:people.data?.find(p=>p.id===r.personId)?.profile_id??r.profileId}))};
 })};
}
