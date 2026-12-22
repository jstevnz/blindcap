import type {SupabaseClient} from '@supabase/supabase-js';
import {isEventAdmin,eventSize,type Event} from './engine.ts';
import type {Deliver} from './enrollment.ts';
export function pourRecipients(e:Event){return [...new Set([e.ownerId,...(e.adminIds??[])])].filter(id=>isEventAdmin(e,{id,email:''}));}
export async function notifyPourReady(db:SupabaseClient,e:Event,deliver:Deliver){
 if(e.phase!=='setup'||e.workflowVersion!==2||!e.groups.length||e.participants.length!==eventSize(e)||e.bottles.length!==eventSize(e)||e.bottles.some(b=>!b.name||!b.distillery||!b.proof))return;
 const {data:accepted,error}=await db.from('bourbon_member_invites').select('participant_id,invitee_id').eq('event_id',e.id).eq('status','accepted');
 if(error||!e.participants.every(p=>p.accountId&&accepted?.some(i=>i.participant_id===p.id&&i.invitee_id===p.accountId)))return;
 for(const id of pourRecipients(e)){
  const {data:profile,error:pe}=await db.from('bourbon_profiles').select('email,status').eq('id',id).maybeSingle();if(pe||profile?.status!=='active'||!profile.email)continue;
  const {error:ie}=await db.from('bourbon_pour_notifications').upsert({event_id:e.id,recipient_id:id},{onConflict:'event_id,recipient_id',ignoreDuplicates:true});if(ie)throw new Error('Unable to queue pour-sheet notification.');
  const now=new Date().toISOString(),cutoff=new Date(Date.now()-300000).toISOString();
  const {data:claim,error:ce}=await db.from('bourbon_pour_notifications').update({claimed_at:now}).eq('event_id',e.id).eq('recipient_id',id).is('sent_at',null).or(`claimed_at.is.null,claimed_at.lt.${cutoff}`).select('recipient_id').maybeSingle();if(ce)throw new Error('Unable to claim pour-sheet notification.');if(!claim)continue;
  const text=`All participants have accepted and submitted their bottle details for ${e.title}. Your private Round 1${e.icebreaker?' and Ice Breaker':''} pour sheets are ready. You can prepare before guests arrive.\n\nSign in with your assigned event-admin account:\nhttps://blindcap.net/event/${e.id}?pourSheet=1#host-pour-sheets\n\nThese links do not grant access. Only authorized event admins can view the sheets. Blind participants, including site admins participating blind, cannot view them. Bottle names and cup assignments are never included in this email.\n\nLater-round pour sheets become available as bottles advance.${e.cupNumbering==='round'?' Each later round restarts cup numbers at 1 with newly randomized bottle assignments. Scores stay with each bourbon. Empty or replace previous pours and follow the new sheet.':''} Review the sheet again if a bottle changes before serving.`;
  await deliver(profile.email,`Pour sheets ready: ${e.title.replace(/[\r\n]/g,' ')}`,text,`pour-ready:${e.id}:${id}`);
  const {error:se}=await db.from('bourbon_pour_notifications').update({sent_at:new Date().toISOString()}).eq('event_id',e.id).eq('recipient_id',id).eq('claimed_at',now);if(se)throw new Error('Unable to record pour-sheet notification.');
 }
}
