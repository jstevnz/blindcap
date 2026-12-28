import {distilleryLabel} from "./distilleries.ts";
import {tasterPace} from "./taster-pace.ts";
import {seriesYearAccess} from "./series-year-access.ts";
import {nightStoryForRecap} from "./night-notes.ts";
import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {type Actor,type Event} from './engine.ts';
import {profileName} from './names.ts';
import {rate,send} from './community.ts';
import {revealedEntries,type HistoryEntry} from './series-shared.ts';
import {recapDraft,recapRecipients,recapPresentation,type RecapModel} from './post-event-recap-shared.ts';
import {invitationBranding} from './event-branding.ts';
import {logoBucket} from './series-logos.ts';
import {Buffer} from 'node:buffer';
import type {EmailBranding} from './email-presentation.ts';
const fail=(error:unknown)=>{if(error)throw new Error('Unable to load or save the recap. Refresh and try again.');};
async function context(db:SupabaseClient,a:Actor,editionId:string){
 const {edition,series,state,profile}=await seriesYearAccess(db,a,editionId);
 if(profile.role!=='owner')throw new Error('Only the site administrator can prepare or send close-out emails.');
 if(state&&(state.phase!=='complete'||!state.revealed))throw new Error('Reveal the final results before preparing a recap.');
 const editions=await db.from('bourbon_editions').select('year,event_id,historical_entries').eq('series_id',series.data.id).lt('year',edition.data.year).order('year');fail(editions.error);
 const people=await db.from('bourbon_series_people').select('id,profile_id').eq('series_id',series.data.id);fail(people.error);
 const oldIds=(editions.data??[]).flatMap(e=>e.event_id?[e.event_id]:[]);
 const oldEvents=oldIds.length?await db.from('bourbon_events').select('id,state').in('id',oldIds):{data:[],error:null};fail(oldEvents.error);
 const historical=(rows:HistoryEntry[])=>rows.map(r=>({...r,...(r.distillery?{distillery:distilleryLabel(r.distillery)}:{}),profileId:people.data?.find(p=>p.id===r.personId)?.profile_id??r.profileId}));
 const entries=state?revealedEntries(state):historical(edition.data.historical_entries??[]);if(!entries?.length)throw new Error('Record this year’s results before preparing a recap.');
 // Hosting credit follows the assigned hosts, not restored organizer access after Reveal.
 const eligibleHostIds=state?[...new Set([state.ownerId,...(state.adminIds??[])])].filter(id=>!state.blindParticipantIds?.includes(id)&&!state.blindUnlockedIds?.includes(id)):[];
 const invitedHostIds=state?.hostInvitations?.map(invite=>invite.recipientId).filter(id=>eligibleHostIds.includes(id))??[];
 const hostIds=invitedHostIds.length?[...new Set(invitedHostIds)]:eligibleHostIds;
 const ids=[...new Set(entries.flatMap(r=>r.profileId?[r.profileId]:[]).concat(hostIds))];
 const profiles=ids.length?await db.from('bourbon_profiles').select('id,email,first_name,last_name,full_name,display_name').in('id',ids):{data:[],error:null};fail(profiles.error);
 const prior=(editions.data??[]).map(e=>{const ev=e.event_id?oldEvents.data?.find(x=>x.id===e.event_id)?.state as Event|undefined:undefined;const rows=e.event_id?(ev?revealedEntries(ev):null):historical(e.historical_entries??[]);return {year:e.year,revealed:!!rows,entries:rows};});
 const anomalies:string[]=[];
 if(state)for(const g of state.groups.filter(g=>g.stage==='final'&&g.status==='closed'&&!g.runoffKey))for(const id of g.bottleIds){const first=g.ballots.filter(b=>b.entries.find(e=>e.bottleId===id)?.rank===1).length,last=g.ballots.filter(b=>b.entries.find(e=>e.bottleId===id)?.rank===g.bottleIds.length).length;if(first&&last){const bottle=state.bottles.find(b=>b.id===id);anomalies.push(`${bottle?.name??'A finalist'} split the table in the championship: ${first} ranked it first and ${last} ranked it last. Same pour, very different opinions.`);}}
 const model:RecapModel={tasterPace:state?tasterPace(state).map(row=>({...row,name:profileName(profiles.data?.find(p=>p.id===row.profileId)??{full_name:row.name})})):[],seriesId:series.data.id,title:series.data.title,year:edition.data.year,winnerAward:series.data.winner_award,swillAward:series.data.swill_award,hostName:hostIds.flatMap(id=>{const p=profiles.data?.find(p=>p.id===id);return p?[profileName(p)]:[];}).join(' and '),entries:entries.map(r=>{const p=profiles.data?.find(p=>p.id===r.profileId);return {...r,name:p?profileName(p):r.name,email:r.profileId?(p?.email??null):null};}),prior,anomalies};
 // Associate guests by stable person id; never match duplicate bottle names.
 if(state)for(const row of model.entries)if(!row.profileId){const seat=state.participants.find(p=>row.personId===`guest:${state.id}:${p.id}`);row.email=seat?.invitationEmail??seat?.email??null;}
 const recipients=recapRecipients([...model.entries,...hostIds.map(id=>{const p=profiles.data?.find(p=>p.id===id);return {name:p?profileName(p):'Assigned host',email:p?.email??null,bottle:''};})]);
 return {model,recipients,series:series.data,event:state,source:JSON.stringify({model,recipients,revision:edition.data.revision,eventRevision:state?.revision})};
}
async function branding(db:SupabaseClient,ctx:Awaited<ReturnType<typeof context>>):Promise<EmailBranding>{
 if(ctx.event)return invitationBranding(db,ctx.event.id,`${ctx.model.title} ${ctx.model.year}`);
 const base={title:`${ctx.model.title} ${ctx.model.year}`};if(!ctx.series.logo_path)return base;
 try{const {data,error}=await db.storage.from(logoBucket).download(ctx.series.logo_path);if(error||!data||data.size>1048576)return base;const bytes=new Uint8Array(await data.arrayBuffer());if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return base;return {...base,logo:{filename:'event-logo.png',content:Buffer.from(bytes).toString('base64'),content_type:'image/png',content_id:'recap-event-logo'}};}catch{return base;}
}
const stableModel=(value:unknown)=>JSON.stringify(value,(_key,entry)=>entry&&typeof entry==='object'&&!Array.isArray(entry)?Object.fromEntries(Object.entries(entry).sort(([a],[b])=>a.localeCompare(b))):entry);
function edited(value:unknown,fallback:string,max:number){if(value===undefined)return fallback;if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error(`Enter 1–${max} characters.`);return value.trim();}
export async function postEventRecap(input:Record<string,any>,db:SupabaseClient,a:Actor,req:Request){
 if(!['preview','send'].includes(input.operation)||typeof input.editionId!=='string')throw new Error('Choose a series year and recap action.');
 if(input.subject!==undefined&&(typeof input.subject!=='string'||/[\r\n]/.test(input.subject)))throw new Error('Keep the subject on one line.');
 const ctx=await context(db,a,input.editionId);
 let {data:campaign,error}=await db.from('bourbon_recap_campaigns').select('*').eq('edition_id',input.editionId).maybeSingle();fail(error);
 if(input.operation==='preview'){
  if(!campaign){const draft=recapDraft(ctx.model);const created=await db.from('bourbon_recap_campaigns').insert({id:randomUUID(),edition_id:input.editionId,created_by:a.id,subject:draft.subject,message:draft.message,model:ctx.model,source:ctx.source,recipients:ctx.recipients.recipients,missing:ctx.recipients.missing}).select('*').single();fail(created.error);campaign=created.data;}
  else if(campaign.status==='draft'&&(input.subject!==undefined||campaign.source!==ctx.source)){
   if(input.subject!==undefined&&input.revision!==campaign.revision)throw new Error('This draft changed. Reopen the preview before editing.');
   const sameModel=stableModel(campaign.model)===stableModel(ctx.model);
   const draft=recapDraft(ctx.model);const updated=await db.from('bourbon_recap_campaigns').update({subject:edited(input.subject,sameModel?campaign.subject:draft.subject,200),message:edited(input.message,sameModel?campaign.message:draft.message,16000),model:ctx.model,source:ctx.source,recipients:ctx.recipients.recipients,missing:ctx.recipients.missing,revision:campaign.revision+1}).eq('id',campaign.id).eq('status','draft').eq('revision',campaign.revision).select('*').maybeSingle();fail(updated.error);if(!updated.data)throw new Error('The recap changed. Reopen its preview.');campaign=updated.data;
  }
 }else{
  if(!campaign||input.confirmed!==true||input.revision!==campaign.revision)throw new Error('Preview the saved recap and confirm sending first.');
  if(!req.headers.get('x-blindcap-email-key'))throw new Error('Email sending is not configured.');
  if(campaign.status==='draft'){
   if(campaign.source!==ctx.source)throw new Error('Results or recipients changed. Preview the recap again before sending.');
   if(!campaign.recipients.length)throw new Error('No participant email addresses are available.');
   await rate(db,'recap-send:'+a.id,10,3600);
   const claimed=await db.from('bourbon_recap_campaigns').update({status:'sending',started_at:new Date().toISOString()}).eq('id',campaign.id).eq('status','draft').eq('revision',input.revision).select('*').maybeSingle();fail(claimed.error);if(!claimed.data)throw new Error('Sending has already started. Refresh to see its status.');campaign=claimed.data;
  }
  if(campaign.status!=='sent'){
   const queued=await db.from('bourbon_recap_deliveries').upsert(campaign.recipients.map((r:{name:string;email:string})=>({campaign_id:campaign.id,email:r.email,name:r.name})),{onConflict:'campaign_id,email',ignoreDuplicates:true});fail(queued.error);
   const pending=await db.from('bourbon_recap_deliveries').select('*').eq('campaign_id',campaign.id).eq('status','pending');fail(pending.error);
   const visual=recapPresentation(campaign.model,campaign.subject,campaign.message,await branding(db,ctx));
   for(let i=0;i<(pending.data??[]).length;i+=4)await Promise.all((pending.data??[]).slice(i,i+4).map(async row=>{
    const claim=await db.from('bourbon_recap_deliveries').update({status:'sending'}).eq('campaign_id',campaign.id).eq('email',row.email).eq('status','pending').select('email').maybeSingle();fail(claim.error);if(!claim.data)return;
    try{await send(db,req,row.email,campaign.subject,visual.text,`recap:${campaign.id}:${row.email}`,{html:visual.html,attachments:visual.attachments});const saved=await db.from('bourbon_recap_deliveries').update({status:'sent',sent_at:new Date().toISOString()}).eq('campaign_id',campaign.id).eq('email',row.email);fail(saved.error);}catch{await db.from('bourbon_recap_deliveries').update({status:'unconfirmed'}).eq('campaign_id',campaign.id).eq('email',row.email);}
   }));
  }
 }
 const deliveries=campaign.status==='draft'?{data:[],error:null}:await db.from('bourbon_recap_deliveries').select('email,name,status,sent_at').eq('campaign_id',campaign.id);fail(deliveries.error);
 if(!campaign.published_at&&ctx.event&&ctx.model.year>=2026&&(deliveries.data??[]).some(d=>d.status==='sent')){const published=await db.from('bourbon_recap_campaigns').update({published_at:new Date().toISOString()}).eq('id',campaign.id).is('published_at',null).select('*').maybeSingle();fail(published.error);if(published.data)campaign=published.data;}
 if(campaign.status==='sending'&&deliveries.data?.length===campaign.recipients.length&&(deliveries.data??[]).every(d=>d.status==='sent')){const saved=await db.from('bourbon_recap_campaigns').update({status:'sent',sent_at:new Date().toISOString()}).eq('id',campaign.id).select('*').single();fail(saved.error);campaign=saved.data;}
 const visual=recapPresentation(campaign.model,campaign.subject,campaign.message,await branding(db,ctx));
 // Embed the approved logo as a data URI only for the browser preview; outgoing mail uses CID attachments.
 let html=visual.html;for(const logo of visual.attachments??[])html=html.replace(`cid:${logo.content_id}`,`data:${logo.content_type};base64,${logo.content}`);
 return {hasNightHistory:!!ctx.event&&ctx.model.year>=2026,nightStory:ctx.event&&ctx.model.year>=2026?await nightStoryForRecap(db,input.editionId):'',id:campaign.id,revision:campaign.revision,status:campaign.status,sentAt:campaign.sent_at,subject:campaign.subject,message:campaign.message,html,recipients:campaign.recipients,missing:campaign.missing,deliveries:deliveries.data,hostName:campaign.model.hostName};
}
