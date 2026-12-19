"use client";
import PersonalTasteProfile from "./PersonalTasteProfile";
import type {TasteHistory} from "@/lib/taste-profile";
import HistoryStandings from "./HistoryStandings";
import BlindcapLoading from "@/app/components/BlindcapLoading";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
type History = Omit<TasteHistory, "results"> & {
  id: string;
  title: string;
  host: boolean;
  participating: boolean;
  participants: {id:string;name:string}[];
  results: {bottleId:string;bottleName:string;ownerName:string;place:number;score:number;roundScore?:number;scoreBand?:[number,number];cupNumber?:number;cups?:Partial<Record<"opening"|"semifinal"|"final",number>>;distillery?:string;proof?:number}[];
  bottle: {
    name: string;
    number: number;
    result: { bottleId: string; place: number; score: number; tier: string } | null;
  } | null;

};
type Historical={seriesId:string;title:string;year:number;eventId:string|null;winnerAward:string;swillAward:string;own:{personId?:string;bottle:string;award?:string};entries:{personId?:string;name:string;bottle:string;proof?:number;place?:number;award?:string}[]};
export default function TastingHistory() {
  const [upcoming,setUpcoming]=useState<{id:string;title:string;phase:string;ownBottle?:{name:string;distillery?:string;proof?:number}|null}[]>([]),[historical,setHistorical]=useState<Historical[]>([]),[loading,setLoading]=useState(true);
  const [history, setHistory] = useState<History[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([request("/api/history"),request("/api/events/catalog"),request("/api/series",{operation:"personal-history"})])
      .then(([d,c,annual])=>{if(active){setHistory(d.events.filter((h:History)=>h.participating));setUpcoming(d.upcoming ?? c.events.filter((e:{participating:boolean;phase:string;revealed:boolean})=>e.participating&&!(e.phase==="complete"&&e.revealed)));setHistorical(annual.records);}})
      .catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return () => {
      active = false;
    };
  }, []);
  const seriesGroups = [...historical.reduce((groups, record) => {
    const group=groups.get(record.seriesId) ?? {id:record.seriesId,title:record.title,years:[] as Historical[]};
    group.years.push(record);groups.set(record.seriesId,group);return groups;
  }, new Map<string,{id:string;title:string;years:Historical[]}>()).values()].sort((a,b)=>a.title.localeCompare(b.title));
  const linkedEvents = new Set(historical.flatMap(record=>record.eventId ? [record.eventId] : []));
  return (
    <div id="tasting-history">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <PersonalTasteProfile events={error ? null : history} loading={loading} compact={false} />
      <section className="panel">
        <h2>My Events & tasting history</h2>
        <p>
          Revisit each year’s awards and final standings, including your bottle’s place. Individual rankings and round comparisons remain saved in the event.
        </p>
        {loading&&<BlindcapLoading label="Loading your history…" />}
        {seriesGroups.map(series=><section className="history-series" key={series.id}>
          <div className="row-between"><h3><a href={`/events?series=${series.id}`}>{series.title}</a></h3><a href={`/events?series=${series.id}`}>View series →</a></div>
          <p className="fine">Open the series for all years, its leaderboard, and group insights—or choose a year below.</p>
          {[...series.years].sort((a,b)=>b.year-a.year).map(h=><details key={h.year} className="history-series-year">
            <summary>{h.year} · Results</summary>
            <p><a href={`/events?series=${h.seriesId}&year=${h.year}`}>Open {h.year} in the series →</a></p>
            <p><strong>Your bottle: {h.own.bottle || "Not recorded"}</strong></p>
            {h.own.award&&<p>Your award: {h.own.award==="winner"?h.winnerAward:h.swillAward}</p>}
            <HistoryStandings entries={h.entries.map(e=>({...e,id:e.personId,mine:!!e.personId&&e.personId===h.own.personId}))} winnerAward={h.winnerAward} swillAward={h.swillAward}/>
            {h.eventId&&<p><a href={`/event/${h.eventId}`}>Open event reveal →</a></p>}
          </details>)}
        </section>)}
        {upcoming.map(e=><a className="event-link" key={e.id} href={`/event/${e.id}`}><strong>{e.title}</strong><span>{e.phase==="setup"?"Complete event profile":"Open event"} →</span>{e.ownBottle&&<small>Your bottle: {e.ownBottle.name}{e.ownBottle.proof?` · ${e.ownBottle.proof} proof`:""}</small>}</a>)}
        {!loading&&!history.length&&!historical.length&&!upcoming.length&&<p>Your participated events will appear here. Revealed results and recorded historical years are saved here.</p>}

        {history.filter(h=>!linkedEvents.has(h.id)).map((h) => (
          <details key={h.id}>
            <summary>
              {h.title}
              {h.host ? " · Host" : ""}
            </summary>
            <p>
              <a href={`/event/${h.id}`}>
                Open event’s full ranking history →
              </a>
            </p>
            {h.bottle && (
              <p>
                <strong>Your bottle: {h.bottle.name}</strong>
                {h.bottle.result
                  ? ` · Place ${h.bottle.result.place} · ${h.bottle.result.score.toFixed(2)} points`
                  : ""}
              </p>
            )}
            <div className="history-award-summary">
              {[
                { label: "Yorktown Tumbler winner", row: h.results.find(r => r.place === 1) },
                { label: "Swill Award", row: h.results.find(r => r.place === h.results.length) },
              ].map(({ label, row }) => row && <p key={label}><strong>{label}: {row.ownerName}</strong><br />{row.bottleName}</p>)}
            </div>
            <h3>Final participant & bottle rankings</h3>
            <HistoryStandings entries={h.results.map(r=>({id:r.bottleId,name:r.ownerName,bottle:r.bottleName,proof:r.proof,place:r.place,score:r.score,mine:h.bottle?.result?.bottleId===r.bottleId,award:r.place===1?"winner":r.place===h.results.length?"swill":undefined}))}/>
            <p className="fine">Individual preferences and the group’s rankings are preserved with this event’s full results.</p>
          </details>
        ))}
      </section>
    </div>
  );
}
