"use client";
import {eventDetailsFromForm} from "@/lib/event-details";
import {useState} from 'react';
import type {EventDetails} from '@/lib/event-details';
import {EventDetailsFields} from './EventDetails';
export default function EventDetailsEditor({initial,busy,send}:{initial?:EventDetails;busy:boolean;send:(value:{type:string;eventDetails:EventDetails})=>Promise<unknown>}){
 const [saved,setSaved]=useState(false);
 return <section className="panel"><h2>Event plans & bottle requirements</h2><form onChange={()=>setSaved(false)} onSubmit={async e=>{e.preventDefault();const fields=new FormData(e.currentTarget);setSaved(false);try{const result=await send({type:'event-details',eventDetails:eventDetailsFromForm(fields)});if(result)setSaved(true);}catch{/* The event page displays the save error. */}}}><EventDetailsFields initial={initial} disabled={busy}/><button disabled={busy}>{busy?'Saving…':'Save event details'}</button>{saved&&<p role="status" className="notice">Event details saved.</p>}<p className="fine">Previously delivered emails won’t change. Participants will see the latest details when they open the event.</p></form></section>;
}
