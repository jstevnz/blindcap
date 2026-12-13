"use client";
import {useEffect,useState} from "react";
import {request} from "@/lib/browser";
import AwardIcon from "./AwardIcon";
type RecordRow={seriesId:string;title:string;editionId:string;year:number;revision:number;missed:boolean};
export default function PepsiMissHistory({profileId}:{profileId:string}) {
 const [rows,setRows]=useState<RecordRow[]|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[saving,setSaving]=useState<string|null>(null),[reload,setReload]=useState(0);
 useEffect(()=>{let active=true;setError("");setRows(null);request("/api/series",{operation:"icebreaker-history",profileId}).then(data=>{if(active)setRows(data.records);}).catch(error=>{if(active)setError(error.message);});return()=>{active=false;};},[profileId,reload]);
 async function save(row:RecordRow) {
  if(saving)return;setSaving(row.editionId);setError("");setNotice("");
  try {const result=await request("/api/series",{operation:"save-icebreaker-history",profileId,seriesId:row.seriesId,editionId:row.editionId,revision:row.revision,missed:row.missed});setRows(current=>current?.map(item=>item.editionId===row.editionId?{...item,revision:result.revision}:item) ?? null);setNotice(`${row.title} · ${row.year}: ${row.missed?"Pepsi Miss Award recorded":"Pepsi Miss Award removed"}.`);}catch(error){setError((error as Error).message);}finally{setSaving(null);}
 }
 return <section className="panel"><div className="row-between"><h2>Historical Ice Breaker results</h2><AwardIcon kind="pepsi-miss" /></div><p>Record years when Steve missed Pepsi. These results add the “Pepsi Miss” Award to his trophy cabinet without changing bourbon standings.</p>
 {rows===null&&!error&&<p>Loading historical years…</p>}
 {rows?.length===0&&<p>Add the year and Steve’s participant entry in the series history, connect it to his profile, then return here. Live-event results are awarded automatically after the Ice Breaker reveal.</p>}
 {rows?.map(row=><form className="pepsi-history-row" key={row.editionId} onSubmit={event=>{event.preventDefault();void save(row);}}><h3>{row.title} · {row.year}</h3><label className="checkbox-label"><input type="checkbox" checked={row.missed} disabled={!!saving} onChange={event=>setRows(current=>current?.map(item=>item.editionId===row.editionId?{...item,missed:event.target.checked}:item) ?? null)} /><span>Steve missed Pepsi · “Pepsi Miss” Award</span></label><button disabled={!!saving}>{saving===row.editionId?"Saving…":"Save Ice Breaker result"}</button></form>)}
 {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}<button className="text-button" type="button" disabled={!!saving} onClick={()=>setReload(value=>value+1)}>Reload historical years</button>
 </section>;
}
