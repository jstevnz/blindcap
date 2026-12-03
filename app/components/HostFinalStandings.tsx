"use client";
import type { Snapshot } from "@/lib/engine";
import ResultPerson from "./ResultPerson";

export default function HostFinalStandings({ event, busy, onReveal, onResults }: {
  event: Snapshot; busy: boolean; onReveal: () => void; onResults: () => void;
}) {
  if (!event.admin || event.phase !== "complete" || !event.results) return null;
  const rows = [...event.results].sort((a, b) => a.place - b.place || b.score - a.score);
  return <section className="panel host-final-standings" aria-labelledby="host-final-heading">
    <p className="eyebrow">{event.revealed ? "FINAL RESULTS" : "PRIVATE HOST PREVIEW"}</p>
    <h2 id="host-final-heading">Final rankings · all {rows.length} bourbons</h2>
    <p>{event.revealed ? "The full field, from first place to last." : "Make your announcement with the full standings below. Tasters still see anonymous cups until you reveal the results."}</p>
    <p className="fine">{event.scoringVersion === 2 ? "Overall scores stay within 0–100. Advancement earns a higher scoring band, so finalists always finish above bottles eliminated earlier." : "Placement follows the stage reached, then the weighted score within that stage."}</p>
    <ol className="host-final-list" aria-label="Final bourbon rankings">
      {rows.map(row => {
        const bottle = event.bottles.find(bottle => bottle.id === row.bottleId);
        const ownerId = bottle && "ownerId" in bottle ? bottle.ownerId : undefined;
        const person = ownerId ? event.resultPeople[ownerId] ?? event.participants.find(person => person.id === ownerId) : undefined;
        return <li key={row.bottleId}>
          <strong className="host-final-place">#{row.place}</strong>
          <div className="host-final-bottle"><h3>{bottle && "name" in bottle ? bottle.name : "Bourbon"}</h3>
            <small>{row.cupNumber !== undefined ? `Cup ${row.cupNumber} · ` : ""}{row.place === 1 ? event.series?.winnerAward ?? "Yorktown Tumbler" : row.place === rows.length ? event.series?.swillAward ?? "Swill Award" : ""}</small>
            {person && <div className="host-final-owner"><span>Brought by</span><ResultPerson name={person.name} avatarUrl={"avatarUrl" in person ? person.avatarUrl : null} /></div>}
          </div>
          <div className="host-final-score"><strong>{row.score.toFixed(2)}</strong><span>Overall {event.scoringVersion === 2 ? "points" : "score"}</span></div>
        </li>;
      })}
    </ol>
    <div className="actions">
      {!event.revealed && <button disabled={busy} onClick={onReveal}>Reveal bottles & rankings to tasters</button>}
      <button className="secondary" onClick={onResults}>View round-by-round details</button>
    </div>
  </section>;
}
