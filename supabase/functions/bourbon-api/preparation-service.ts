import type {SupabaseClient} from '@supabase/supabase-js';
import type {Event} from './engine.ts';
import {preparationProgress} from './preparation-progress.ts';
export async function assertEventCanStart(db:SupabaseClient,event:Event){
 const {data:invitations,error}=await db.from('bourbon_member_invites').select('participant_id,invitee_id,status').eq('event_id',event.id).eq('status','accepted');
 if(error)throw new Error('Unable to verify event readiness. Refresh and try again.');
 if(!preparationProgress(event,invitations??[]).ready)throw new Error('Every taster must accept the invitation, submit bottle details and confirm physical drop-off before the event starts.');
 const active=await db.from('bourbon_profiles').select('id').in('id',event.participants.map(p=>p.accountId)).eq('status','active');
 if(active.error||active.data?.length!==event.participants.length)throw new Error('Every participant must have an active approved profile.');
}
