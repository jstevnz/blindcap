"use client";
import BlindcapLoading from "@/app/components/BlindcapLoading";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
type History = {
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
type Historical={seriesId:string;title:string;year:number;eventId:string|null;winnerAward:string;swillAward:string;own:{bottle:string;award?:string};entries:{name:string;bottle:string;place?:number;award?:string}[]};
export default function TastingHistory() {
  const [upcoming,setUpcoming]=useState<{id:string;title:string;phase:string;ownBottle?:{name:string;distillery?:string;proof?:number}|null}[]>([]),[historical,setHistorical]=useState<Historical[]>([]),[loading,setLoading]=useState(true);
  const [history, setHistory] = useState<History[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([request("/api/history"),request("/api/events/catalog"),request("/api/series",{operation:"personal-history"})])
      .then(([d,c,annual])=>{if(active){setHistory(d.events.filter((h:History)=>h.participating));setUpcoming(d.upcoming ?? c.events.filter((e:{participating:boolean;phase:string;revealed:boolean})=>e.participating&&!(e.phase==="complete"&&e.revealed)));setHistorical(annual.records.filter((r:Historical)=>!r.eventId));}})
      .catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return () => {
      active = false;
    };
  }, []);
  return (
    <div id="tasting-history">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>My Events & tasting history</h2>
        <p>
          Revisit each year’s awards and final standings, including your bottle’s place. Individual rankings and round comparisons remain saved in the event.
        </p>
        {loading&&<BlindcapLoading label="Loading your history…" />}
        {upcoming.map(e=><a className="event-link" key={e.id} href={`/event/${e.id}`}><strong>{e.title}</strong><span>{e.phase==="setup"?"Complete event profile":"Open event"} →</span>{e.ownBottle&&<small>Your bottle: {e.ownBottle.name}{e.ownBottle.proof?` · ${e.ownBottle.proof} proof`:""}</small>}</a>)}
        {!loading&&!history.length&&!historical.length&&!upcoming.length&&<p>Your participated events will appear here. Revealed results and recorded historical years are saved here.</p>}
        {historical.map(h=><details key={`${h.seriesId}:${h.year}`}><summary>{h.title} · {h.year}</summary><p><strong>Your bottle: {h.own.bottle || "Not recorded"}</strong></p>{h.own.award&&<p>Your award: {h.own.award==="winner"?h.winnerAward:h.swillAward}</p>}<p><a href={`/events?series=${h.seriesId}`}>Open series, participants & outcomes →</a></p><ul>{h.entries.map((e,i)=><li key={i}>{e.name} · {e.bottle||"Bottle not recorded"}{e.place?` · Place ${e.place}`:""}{e.award?` · ${e.award==="winner"?h.winnerAward:h.swillAward}`:""}</li>)}</ul></details>)}
        {history.map((h) => (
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
            <div className="table-scroll"><table>
              <thead><tr><th>Final place</th><th>Participant</th><th>Bottle brought</th><th>Overall score</th></tr></thead>
              <tbody>{[...h.results].sort((a,b)=>a.place-b.place).map(r => {
                const mine = h.bottle?.result?.bottleId === r.bottleId;
                return <tr key={r.bottleId} className={mine ? "history-own-result" : undefined}><td><strong>#{r.place}</strong></td><td>{r.ownerName}{mine && <small>Your bottle</small>}</td><td>{r.bottleName}</td><td>{r.score.toFixed(2)}</td></tr>;
              })}</tbody>
            </table></div>
            <p className="fine">Individual preferences and the group’s rankings are preserved with this event’s full results.</p>
          </details>
        ))}
      </section>
    </div>
  );
}
