"use client";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
type Award = {id:string;seriesId:string|null;eventId:string|null;title:string;year:number;kind:"winner"|"swill";awardName:string;bottle:string};
function AwardIcon({ kind }: {kind:Award["kind"]}) {
  return <svg className="cabinet-icon" viewBox="0 0 80 80" role="img" aria-label={kind === "winner" ? "Gold trophy" : "Bronze medal with ribbon"}>
    {kind === "winner" ? <>
      <path d="M25 14h30v19c0 13-7 21-15 21S25 46 25 33z" fill="#d3a344" stroke="#8c6420" strokeWidth="3" />
      <path d="M25 19H14v9c0 12 8 17 16 17M55 19h11v9c0 12-8 17-16 17" fill="none" stroke="#b48a36" strokeWidth="5" />
      <path d="M40 53v12M28 68h24" stroke="#8c6420" strokeWidth="5" strokeLinecap="round" />
      <path d="m40 23 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff0bf" />
    </> : <>
      <path d="m23 9 8 31 14-5-7-26z" fill="#254d44" /><path d="m57 9-8 31-14-5 7-26z" fill="#427368" />
      <circle cx="40" cy="50" r="22" fill="#bd824e" stroke="#82512d" strokeWidth="3" /><circle cx="40" cy="50" r="16" fill="none" stroke="#e5b483" strokeWidth="2" />
      <path d="m40 37 4 8 9 1-7 7 2 9-8-4-8 4 2-9-7-7 9-1z" fill="#f2cca0" />
    </>}
  </svg>;
}
export default function ProfileAchievements() {
  const [rows,setRows]=useState<Award[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;request("/api/series",{operation:"achievements"}).then(d=>{if(active)setRows(d.awards ?? []);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  return <section className="panel"><h2>Your trophy cabinet</h2>
    {loading && <p>Loading your awards…</p>}
    {!loading && !rows.length && !error && <p>Your awards appear here when event results are revealed or historical records are connected to your profile.</p>}
    <div className="trophy-cabinet">{rows.map(award=><article key={award.id} className={`cabinet-award ${award.kind}`}>
      <AwardIcon kind={award.kind} /><div><p className="eyebrow">{award.kind === "winner" ? "FIRST PLACE" : "SWILL AWARD"}</p><h3>{award.awardName}</h3>
      <p><a href={award.eventId ? `/event/${award.eventId}` : `/events?series=${award.seriesId}`}>{award.title}</a> · <strong>{award.year}</strong></p><p className="fine">{award.bottle}</p></div>
    </article>)}</div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
