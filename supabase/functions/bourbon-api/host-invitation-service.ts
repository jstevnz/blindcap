import {eventDetailsCopy} from "./event-details.ts";
import type {SupabaseClient} from '@supabase/supabase-js';
import {hostInvitationFor,hostInvitationEmail,hostingAssurance,acceptHostInvitation} from './host-invitation.ts';
import {type Event,type Actor} from './engine.ts';
import {isBlindLocked} from './blind-access.ts';
import {getProfile,rate} from './community.ts';
import {profileName} from './names.ts';
import {seriesLogoUrl} from './series-logos.ts';
import {invitationBranding} from './event-branding.ts';
import {emailPresentation} from './email-presentation.ts';
import type {Deliver} from './enrollment.ts';
export async function deliverHostInvitation(db:SupabaseClient,e:Event,recipientId:string,deliver:Deliver,resend=false){
 const invite=hostInvitationFor(e,{id:recipientId,email:''});
 const [host,creator]=await Promise.all([getProfile(db,recipientId),getProfile(db,invite.invitedBy)]);
 if(host?.status!=='active'||!host.email)throw new Error('The assigned host needs an approved profile with email.');
 await rate(db,`host-invitation:${e.id}:${recipientId}`,5,3600);
 const email=hostInvitationEmail(host.first_name||profileName(host).split(/\s+/)[0],e.title,creator?profileName(creator):'The event creator',isBlindLocked(e,invite.invitedBy),`https://blindcap.net/event/${e.id}/host`);
 email.text=email.text.replace("\n\nReview your instructions",`\n\n${eventDetailsCopy(e.eventDetails)}\n\nReview your instructions`);
 await deliver(host.email,email.subject,email.text,`host-invitation:${e.id}:${recipientId}:${invite.createdAt}${resend?':'+new Date().toISOString():''}`,emailPresentation(email.text,await invitationBranding(db,e.id,e.title))); 
}
export async function hostWelcome(db:SupabaseClient,e:Event,a:Actor){
 const invite=hostInvitationFor(e,a),creator=await getProfile(db,invite.invitedBy);
 const {data:edition}=await db.from('bourbon_editions').select('series_id').eq('event_id',e.id).maybeSingle();
 const {data:series}=edition?await db.from('bourbon_series').select('logo_path').eq('id',edition.series_id).maybeSingle():{data:null};
 const creatorName=creator?profileName(creator):'The event creator';
 return {id:e.id,title:e.title,eventDetails:e.eventDetails,revision:e.revision,accepted:!!invite.acceptedAt,creatorName,creatorBlind:isBlindLocked(e,invite.invitedBy),assurance:hostingAssurance(creatorName,isBlindLocked(e,invite.invitedBy)),logoUrl:await seriesLogoUrl(db,series?.logo_path),seriesId:edition?.series_id??null};
}
export async function hostInvitationAction(db:SupabaseClient,e:Event,a:Actor,input:Record<string,unknown>){
 if(input.operation==='welcome')return await hostWelcome(db,e,a);
 if(input.operation!=='accept')throw new Error('Choose a hosting invitation action.');
 const next=acceptHostInvitation(e,a,input.revision,input.confirmed,new Date().toISOString());
 if(next!==e){const {data:saved,error}=await db.rpc('save_bourbon_community_event',{p_id:e.id,p_revision:e.revision,p_state:next,p_member_emails:next.participants.map(p=>p.email).filter(Boolean)});if(error||!saved)throw new Error('The event changed. Refresh your hosting invitation and try again.');}
 return {accepted:true};
}
