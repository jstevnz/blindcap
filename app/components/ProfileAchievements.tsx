"use client";
import { useEffect, useState } from "react";
import {seriesAwardArtwork} from "@/lib/award-art";
import AwardIcon from "./AwardIcon";
import { request } from "@/lib/browser";
import type {CabinetAward as Award} from "@/lib/icebreaker-awards";

export default function ProfileAchievements() {
  const [rows,setRows]=useState<Award[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;const refresh=()=>{if(document.visibilityState!=="visible")return;void request("/api/series",{operation:"achievements"}).then(d=>{if(active){setRows(d.awards ?? []);setError("");}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});};refresh();window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{active=false;window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[]);
  const hasArtwork=(award:Award)=>award.kind!=="pepsi-miss"&&!!seriesAwardArtwork(award.kind,award.seriesId);
  return <section className="panel"><h2>Your trophy cabinet</h2>
    {loading && <p>Loading your awards…</p>}
    {!loading && !rows.length && !error && <p>Your awards appear here when event results are revealed or historical records are connected to your profile.</p>}
    <div className="trophy-cabinet">{rows.map(award=><article key={award.id} className={`cabinet-award ${award.kind}${hasArtwork(award)?" cabinet-award-custom":""}`}>
      <AwardIcon kind={award.kind} seriesId={award.seriesId} variant="detailed" /><div>{!hasArtwork(award)&&<><p className="eyebrow">{award.kind === "winner" ? "FIRST PLACE" : award.kind === "pepsi-miss" ? "ICE BREAKER AWARD" : "SWILL AWARD"}</p><h3>{award.awardName}</h3></>}
      <p><a href={award.seriesId ? `/events?series=${encodeURIComponent(award.seriesId)}&year=${award.year}` : award.eventId ? `/event/${award.eventId}` : "/events/history"}>{award.title} · <strong>{award.year}</strong></a></p><p className="fine">{award.bottle}</p></div>
    </article>)}</div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
