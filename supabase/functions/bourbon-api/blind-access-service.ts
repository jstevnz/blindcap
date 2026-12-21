import type {SupabaseClient} from '@supabase/supabase-js';
import type {Actor,Event} from './engine.ts';
import type {Profile} from './community-shared.ts';
import {blindAccessChange} from './blind-access.ts';
import {addHostInvitation} from './host-invitation.ts';
import {deliverHostInvitation} from './host-invitation-service.ts';
import {getProfile} from './community.ts';
import type {Deliver} from './enrollment.ts';
export async function changeBlindAccess(db:SupabaseClient,event:Event,a:Actor,profile:Profile|null,input:Record<string,any>,deliver:Deliver){
 let next=blindAccessChange(event,a,profile,{operation:input.operation,revision:input.revision,title:input.title,confirmed:input.confirmed,coordinatorId:input.coordinatorId},new Date().toISOString());
 if(input.operation==='lock'){
  const coordinator=await getProfile(db,String(input.coordinatorId));
  if(coordinator?.status!=='active')throw new Error('Select another approved coordinator.');
  next=addHostInvitation(next,coordinator.id,a.id,new Date().toISOString());
 }
 const {data:saved,error}=await db.rpc('save_bourbon_community_event',{p_id:event.id,p_revision:event.revision,p_state:next,p_member_emails:next.participants.map(p=>p.email).filter(Boolean)});
 if(error||!saved)throw new Error('The event changed. Refresh Event management and confirm again.');
 let hostEmailWarning:string|undefined;
 if(input.operation==='lock')try{await deliverHostInvitation(db,next,String(input.coordinatorId),deliver);}catch{hostEmailWarning='Blind participation saved. Host email could not be sent; resend it from Event management.';}
 const invited=next.workflowVersion===2&&next.rosterInvited&&next.participants.some(p=>p.accountId===a.id);
 return {saved:true,blindParticipation:input.operation==='lock'?'blind':'unlocked',hostEmailWarning,nextUrl:input.operation==='unlock'?`/event/${event.id}?resume=current`:invited?`/event/${event.id}/welcome`:'/?hostHandoff=complete'};
}
