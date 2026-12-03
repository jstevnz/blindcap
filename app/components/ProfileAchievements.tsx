"use client";
import { useEffect, useState } from "react";
import AwardIcon from "./AwardIcon";
import { request } from "@/lib/browser";
type Award = {id:string;seriesId:string|null;eventId:string|null;title:string;year:number;kind:"winner"|"swill";awardName:string;bottle:string};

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
