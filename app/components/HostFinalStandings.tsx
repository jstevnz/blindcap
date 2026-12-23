"use client";
import type { Snapshot } from "@/lib/engine";
import HostRevealSheet from "./HostRevealSheet";
import FinalScore from "./FinalScore";
import ResultPerson from "./ResultPerson";

export default function HostFinalStandings({ event, busy, onReveal, onResults }: {
  event: Snapshot; busy: boolean; onReveal: () => void; onResults: () => void;
}) {
  if (!event.admin || event.phase !== "complete" || !event.results) return null;
  const rows = [...event.results].sort((a, b) => a.place - b.place || b.score - a.score);
  return <><HostRevealSheet event={event} busy={busy} onReveal={onReveal}/><details className="panel host-final-standings" open={event.revealed?true:undefined}><summary>{event.revealed?"Full final rankings":"Full final rankings · host reference"}</summary><section aria-labelledby="host-final-heading">
    <p className="eyebrow">{event.revealed ? "FINAL RESULTS" : "PRIVATE HOST PREVIEW"}</p>
    <h2 id="host-final-heading">Final rankings · all {rows.length} bourbons</h2>
    <p>{event.revealed ? "The full field, from first place to last." : "Host only. Announce the results when ready, then choose Reveal to show tasters."}</p>

    <ol className="host-final-list" aria-label="Final bourbon rankings">
      {rows.map(row => {
        const bottle = event.bottles.find(bottle => bottle.id === row.bottleId);
        const ownerId = bottle && "ownerId" in bottle ? bottle.ownerId : undefined;
        const person = ownerId ? event.resultPeople[ownerId] ?? event.participants.find(person => person.id === ownerId) : undefined;
        return <li key={row.bottleId}>
          <strong className="host-final-place">#{row.place}</strong>
          <div className="host-final-bottle"><h3>{bottle && "name" in bottle ? bottle.name : "Bourbon"}</h3>
            <small>{row.place === 1 ? event.series?.winnerAward ?? "Yorktown Tumbler" : row.place === rows.length ? event.series?.swillAward ?? "Swill Award" : ""}</small>
            {person && <div className="host-final-owner"><span>Brought by</span><ResultPerson name={person.name} avatarUrl={"avatarUrl" in person ? person.avatarUrl : null} /></div>}
          </div>
          <div className="host-final-score"><FinalScore result={row} modern={event.scoringVersion === 2} /></div>
        </li>;
      })}
    </ol>
    <div className="actions">
      <button className="secondary" onClick={onResults}>View round-by-round details</button>
    </div>
  </section></details></>;
}
