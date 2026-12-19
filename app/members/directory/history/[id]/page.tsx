"use client";
import {useEffect,useState} from "react";
import {useParams,useRouter} from "next/navigation";
import {request} from "@/lib/browser";
import LoadingLink from "@/app/components/LoadingLink";
import Avatar from "@/app/components/Avatar";
type Member={id:string;full_name:string;display_name:string;email:string;status:string};
type RecordData={person:{id:string;name:string;profile_id:string|null};series:{title:string;winner_award:string;swill_award:string};history:{year:number;bottle:string;distillery?:string;proof?:number;place?:number;award?:string}[]};
export default function HistoricalProfile(){
 const {id}=useParams<{id:string}>(),router=useRouter();
 const [record,setRecord]=useState<RecordData|null>(null),[members,setMembers]=useState<Member[]>([]);
 const [selected,setSelected]=useState(""),[search,setSearch]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;Promise.all([request("/api/community",{operation:"historical-profile",personId:id}),request("/api/community",{operation:"participant-directory"})]).then(([r,d])=>{if(active){setRecord(r);setMembers(d.participants.filter((p:Member)=>p.status==="active"));}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[id]);
 async function link(e:React.FormEvent){e.preventDefault();const member=members.find(m=>m.id===selected);if(!member||!record||busy)return;
  if(!window.confirm(`Connect ${record.person.name}’s ${record.series.title} history and awards to ${member.full_name||member.display_name} (${member.email})?`))return;
  setBusy(true);setError("");try{await request("/api/community",{operation:"link-historical-profile",personId:id,profileId:member.id,email:member.email,confirmed:true});router.replace(`/members/directory/${member.id}`);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <main className="narrow"><LoadingLink href="/members/directory">← Participant directory</LoadingLink>
  {error&&<p className="error" role="alert">{error}</p>}
  {!record&&!error&&<p role="status">Loading historical profile…</p>}
  {record&&<><section className="panel"><Avatar name={record.person.name}/><h1>{record.person.name}</h1><p>Historical-only profile · {record.series.title}</p><p>No email or address is required. This record has no login or access to live events.</p>
   <h2>History and awards</h2>{record.history.map(row=><article key={row.year} className="panel"><h3>{row.year} · {row.bottle}</h3><p>{[row.distillery,row.proof?`${row.proof} proof`:null,row.place?`Place ${row.place}`:null].filter(Boolean).join(" · ")}</p>{row.award&&<p>{row.award==="winner"?"🏆 "+record.series.winner_award:"🥉 "+record.series.swill_award}</p>}</article>)}
  </section>{record.person.profile_id?<LoadingLink href={`/members/directory/${record.person.profile_id}`}>Open linked member profile →</LoadingLink>:<section className="panel"><h2>Connect a registered member</h2><p>After this person signs up, verifies their email, and is approved, select their account here. Their historical bottles, placements, and awards will follow their profile.</p><form onSubmit={link}><fieldset disabled={busy}><label>Search approved members<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setSelected("");}} placeholder="Name or email"/></label><label>Member account<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a member</option>{members.filter(m=>`${m.full_name} ${m.display_name} ${m.email}`.toLowerCase().includes(search.toLowerCase())).map(m=><option value={m.id} key={m.id}>{m.full_name||m.display_name} · {m.email}</option>)}</select></label><button disabled={!selected||busy}>{busy?"Connecting…":"Connect history and awards"}</button></fieldset></form></section>}</>}
 </main>;
}
