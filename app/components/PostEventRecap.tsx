"use client";
import {appendNightStory} from "@/lib/night-notes";
import {useState} from 'react';
import {request} from '@/lib/browser';
type Preview={hasNightHistory?:boolean;nightStory?:string;id:string;revision:number;status:'draft'|'sending'|'sent';sentAt:string|null;subject:string;message:string;html:string;hostName:string;recipients:{name:string;email:string}[];missing:string[];deliveries:{name:string;email:string;status:string;sent_at:string|null}[]};
export default function PostEventRecap({editionId,title,onPublished,buttonLabel="Post-event recap"}:{editionId:string;title:string;onPublished?:(complete?:boolean)=>void;buttonLabel?:string}){
 const [preview,setPreview]=useState<Preview|null>(null),[subject,setSubject]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false);
 const dirty=!!preview&&(subject!==preview.subject||message!==preview.message);
 async function run(operation:'preview'|'send',edit=false){setBusy(true);setError('');try{const data:Preview=await request('/api/series/recap',{operation,editionId,...(edit?{subject,message,revision:preview?.revision}:{}),...(operation==='send'?{confirmed:true,revision:preview?.revision}:{})});setPreview(data);setSubject(data.subject);setMessage(data.message);setOpen(true);if(operation==='send'&&data.deliveries.some(d=>d.status==='sent')){if(data.status==='sent')setOpen(false);onPublished?.(data.status==='sent');}}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="post-recap"><button className="secondary" disabled={busy} onClick={()=>{if(open){setOpen(false);}else void run('preview');}}>{busy?'Preparing…':open?'Close recap':buttonLabel}</button>
 {error&&<p role="alert" className="error">{error}</p>}
 {open&&preview&&<section className="recap-editor" aria-label={`${title} recap email`}><h3>Post-event recap email</h3><p>Review the message and recipients before sending. {preview.hasNightHistory&&"Once sent, this recap will also be saved in this year’s participant and host history."} The stat tiles and standings use saved results. Edit the event record to correct those facts.</p>
 {preview.sentAt&&<p className="notice" role="status">Sent {new Date(preview.sentAt).toLocaleString()}. Already-sent recipients will not receive another copy.</p>}
 {!preview.hostName&&preview.status==='draft'&&<p className="notice">No pouring host is recorded for this historical year. Add their name to the thank-you in the message below.</p>}
 {preview.hasNightHistory&&preview.status==='draft'&&<div className="recap-night-story"><p>Saved private notes stay private. Only details you explicitly add to this message will be emailed and published in the year’s history.</p>
 <button className="secondary" disabled={busy||dirty} onClick={()=>void run('preview')}>Load saved night details</button>
 <button className="secondary" disabled={busy||!preview.nightStory||!!preview.nightStory&&message.includes(preview.nightStory)} onClick={()=>{try{setMessage(appendNightStory(message,preview.nightStory??""));}catch(e){setError((e as Error).message);}}}>Add selected night details to message</button>
 {!preview.nightStory&&<p className="fine">Save your private notes and check the sections you want to offer for this email first.</p>}
 </div>}
 <label>Subject<input value={subject} maxLength={200} disabled={busy||preview.status!=='draft'} onChange={e=>setSubject(e.target.value)}/></label>
 <label>Message<textarea rows={16} value={message} maxLength={16000} disabled={busy||preview.status!=='draft'} onChange={e=>setMessage(e.target.value)}/></label>
 {preview.status==='draft'&&<button className="secondary" disabled={busy||!dirty||!subject.trim()||!message.trim()} onClick={()=>void run('preview',true)}>Save edits & update preview</button>}
 <details><summary>Recipients ({preview.recipients.length})</summary><ul>{preview.recipients.map(r=><li key={r.email}>{r.name} · {r.email}</li>)}</ul></details>
 {preview.missing.length>0&&<p className="notice">No email available for: {preview.missing.join(', ')}. They won’t receive this recap. Add their details before sending if you want to include them.</p>}
 <h4>Email preview</h4>{dirty&&<p className="notice">Save your edits to update the preview and enable sending.</p>}
 <iframe title={`${title} email preview`} sandbox="" srcDoc={preview.html} className="recap-email-preview"/>
 {preview.deliveries.length>0&&<ul className="recap-delivery-status">{preview.deliveries.map(d=><li key={d.email}>{d.name}: {d.status==='sent'?'✓ Sent':d.status==='pending'?'Not sent yet':d.status==='sending'?'Sending or awaiting confirmation':'Delivery not confirmed—check with the site owner before attempting a resend'}</li>)}</ul>}
 {preview.status!=='sent'&&<button disabled={busy||dirty||!preview.recipients.length||preview.status==='sending'&&!preview.deliveries.some(d=>d.status==='pending')} onClick={()=>{if(window.confirm(`Send this recap to ${preview.status==='draft'?preview.recipients.length:preview.deliveries.filter(d=>d.status==='pending').length} participants?`))void run('send');}}>{busy?'Sending…':preview.status==='draft'?'Send recap to participants':'Send remaining unsent recipients'}</button>}
 {preview.status==='sending'&&<button className="secondary" disabled={busy} onClick={()=>void run('preview')}>Refresh delivery status</button>}
 </section>}
 </div>;
}
