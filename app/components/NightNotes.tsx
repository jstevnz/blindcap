"use client";
import {useState} from 'react';
import {request} from '@/lib/browser';
import {nightNoteFields,emptyNightNotes,type NightNotes as Notes} from '@/lib/night-notes';
export default function NightNotes({editionId}:{editionId:string}){
 const [open,setOpen]=useState(false),[notes,setNotes]=useState<Notes>(emptyNightNotes),[baseline,setBaseline]=useState(JSON.stringify(emptyNightNotes())),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const dirty=JSON.stringify(notes)!==baseline;
 async function run(operation:'load'|'save'){setBusy(true);setError('');setNotice('');try{const result=await request('/api/series/notes',{operation,editionId,...(operation==='save'?{notes,revision}:{})});setNotes(result.notes);setBaseline(JSON.stringify(result.notes));setRevision(result.revision);setOpen(true);if(operation==='save')setNotice('Private history saved. Nothing has been emailed or published.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="night-notes"><button className="secondary" disabled={busy} onClick={()=>{if(open){setOpen(false);}else void run('load');}}>{busy?'Loading…':open?'Close private notes':'Beyond the bottles · Private notes'}</button>
 {error&&<p className="error" role="alert">{error}</p>}
 {open&&<section className="recap-editor"><h3>Beyond the bottles</h3><p><strong>Admin-only history.</strong> These notes stay with this year and are never shown to participants. Check only the sections you want to offer for the recap. You’ll still choose to add them to the email, review the preview, and send it.</p>
 {nightNoteFields.map(field=><div className="night-note-field" key={field.key}><label>{field.label}<textarea rows={3} maxLength={2000} value={notes[field.key].text} placeholder={field.hint} disabled={busy} onChange={e=>{const text=e.target.value;setNotes(current=>({...current,[field.key]:{...current[field.key],text}}));}}/></label><label className="night-note-checkbox"><input type="checkbox" checked={notes[field.key].include} disabled={busy} onChange={e=>{const include=e.target.checked;setNotes(current=>({...current,[field.key]:{...current[field.key],include}}));}}/>Offer this section for the recap email</label></div>)}
 <button disabled={busy||!dirty} onClick={()=>void run('save')}>{busy?'Saving…':'Save private history'}</button>
 {notice&&<p className="notice" role="status">{notice}</p>}
 </section>}
 </div>;
}
