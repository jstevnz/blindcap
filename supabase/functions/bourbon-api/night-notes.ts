import type {SupabaseClient} from '@supabase/supabase-js';
import type {Actor} from './engine.ts';
import {seriesYearAccess} from './series-year-access.ts';
import {emptyNightNotes,validateNightNotes,selectedNightStory,supportsNightHistory} from './night-notes-shared.ts';
export async function nightNotesAction(input:Record<string,any>,db:SupabaseClient,a:Actor){
 if(!['load','save'].includes(input.operation)||typeof input.editionId!=='string')throw new Error('Choose a series year and notes action.');
 const access=await seriesYearAccess(db,a,input.editionId);
 if(!supportsNightHistory(access.edition.data.year,!!access.state))throw new Error("Private night history starts with live events from 2026 onward.");
 if(input.operation==='save'){
  if(!Number.isInteger(input.revision)||input.revision<0)throw new Error('Reload the private notes before saving.');
  const notes=validateNightNotes(input.notes),values={notes,revision:input.revision+1,updated_by:a.id,updated_at:new Date().toISOString()};
  const result=input.revision===0?await db.from('bourbon_year_notes').insert({edition_id:input.editionId,...values}).select('notes,revision,updated_at').single():await db.from('bourbon_year_notes').update(values).eq('edition_id',input.editionId).eq('revision',input.revision).select('notes,revision,updated_at').maybeSingle();
  if(result.error||!result.data)throw new Error('These notes changed in another window. Reload before saving.');
  return result.data;
 }
 const {data,error}=await db.from('bourbon_year_notes').select('notes,revision,updated_at').eq('edition_id',input.editionId).maybeSingle();if(error)throw new Error('Unable to load private notes.');
 return data??{notes:emptyNightNotes(),revision:0,updated_at:null};
}
export async function nightStoryForRecap(db:SupabaseClient,editionId:string){
 // Caller has already passed seriesYearAccess; never include unchecked private notes.
 const {data,error}=await db.from('bourbon_year_notes').select('notes').eq('edition_id',editionId).maybeSingle();if(error)throw new Error('Unable to load the selected recap details.');
 return data?selectedNightStory(validateNightNotes(data.notes)):'';
}
