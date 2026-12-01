"use client";
import { useState } from "react";
import type { Command, Snapshot, Stage } from "@/lib/engine";
import { hostFocus, hostStages, roundComplete, tasterStatus, type HostSection } from "@/lib/host-view";
import FlightRecap from "./FlightRecap";
import ResultPerson from "./ResultPerson";

export function HostRoundMenu({ event, selected, onSelect }: {
  event: Snapshot; selected: HostSection; onSelect: (section: HostSection) => void;
}) {
  const focus = hostFocus(event);
  return <nav className="host-event-menu" aria-label="Host event menu">
    <button type="button" aria-pressed={selected === "edit"} onClick={() => onSelect("edit")}>Edit event</button>
    {hostStages(event).map(stage => {
      const complete = roundComplete(event, stage.id);
      const available = event.groups.some(group => group.stage === stage.id);
      return <button type="button" key={stage.id} disabled={!available} aria-pressed={selected === stage.id}
        aria-current={focus === stage.id ? "step" : undefined} onClick={() => onSelect(stage.id)}>
        <span className={complete ? "host-round-check" : "host-round-dot"} aria-hidden="true">{complete ? "✓" : focus === stage.id ? "●" : "○"}</span>
        <span>{stage.label}<small>{complete ? "Complete" : focus === stage.id ? "Current" : available ? "Available" : "Upcoming"}</small></span>
      </button>;
    })}
  </nav>;
}

export default function HostRoundPanel({ event, stage, busy, send, confirm, onSection, onResults }: {
  event: Snapshot;
  stage: Stage;
  busy: boolean;
  send: (command: Command) => Promise<void>;
  confirm: (command: Command) => void;
  onSection: (section: HostSection) => void;
  onResults: () => void;
}) {
  const groups = event.groups.filter(group => group.stage === stage);
  const preferred = groups.find(group => group.status === "open")
    ?? groups.find(group => group.runoff && group.status === "waiting")
    ?? groups.find(group => group.status === "waiting") ?? groups.at(-1);
  const [selectedId, setSelectedId] = useState(preferred?.id);
  const group = groups.find(group => group.id === selectedId) ?? preferred;
  if (!group) return <section className="panel"><h2>This round is upcoming.</h2><button type="button" onClick={() => onSection(hostFocus(event))}>Go to the current step</button></section>;
  const open = event.groups.find(group => group.status === "open");
  const pendingTie = event.groups.find(group => group.runoff && group.status !== "closed");
  const nextFlight = groups.find(flight => flight.status === "waiting" && flight.id !== group.id);
  const allClosed = groups.every(group => group.status === "closed");
  const title = groups.length > 1 ? group.name : hostStages(event).find(item => item.id === stage)?.label ?? group.name;
  const submitted = group.submittedIds?.length ?? group.submitted;
  const people = event.participants.map(person => ({ person, status: tasterStatus(group, person.id) }));
  const priority = { waiting: 0, started: 1, done: 2 };
  people.sort((a, b) => priority[a.status] - priority[b.status] || a.person.name.localeCompare(b.person.name));
  const started = people.filter(person => person.status === "started").length;
  const waiting = people.filter(person => person.status === "waiting").length;
  const labels = { done: "Submitted", started: "In progress", waiting: "Not started" };
  const symbols = { done: "☑", started: "●", waiting: "✕" };
  return <div className="host-round-view">
    {groups.length > 1 && <nav className="host-flight-menu" aria-label="Flights and tie-breaks in this round">
      {groups.map((flight, index) => <button type="button" key={flight.id} aria-pressed={flight.id === group.id} onClick={() => setSelectedId(flight.id)}>
        {flight.status === "closed" && <span className="host-round-check" aria-hidden="true">✓ </span>}{flight.runoff ? `Tie-break ${index + 1}` : flight.name}
      </button>)}
    </nav>}
    <section className="panel host-progress-panel">
      <div className="row-between"><h2>{title}</h2><span className="pill">{group.status === "open" ? "Tasting" : group.status === "closed" ? "Voting complete" : "Ready to pour"}</span></div>
      <div className="host-round-actions" aria-label="Round actions">
        <strong>{submitted}/{event.tasterCount} submitted</strong>
        {group.status === "waiting" && (stage === event.phase || group.runoff) && <button disabled={busy || !!open} onClick={() => send({ type: "open", groupId: group.id })}>Begin {group.runoff ? "tie-break" : "round"}</button>}
        {group.status === "open" && <button disabled={busy || submitted !== event.tasterCount} onClick={() => confirm({ type: "close", groupId: group.id })}>Close round & show comparison</button>}
        {group.status === "closed" && nextFlight && <button disabled={busy} onClick={() => setSelectedId(nextFlight.id)}>Go to next flight</button>}
        {allClosed && stage === event.phase && !pendingTie && event.phase !== "final" && <button disabled={busy} onClick={() => send({ type: "advance" })}>Advance to {stage === "opening" && event.plan.semifinal.length ? "Semifinal" : "Final"}</button>}
        {allClosed && stage === "final" && event.phase === "final" && !pendingTie && <button disabled={busy} onClick={() => send({ type: "finish" })}>Finalize results & check ties</button>}
        {pendingTie && pendingTie.stage !== stage && <button disabled={busy} onClick={() => onSection(pendingTie.stage)}>Go to required tie-break</button>}
        {stage === "final" && event.phase === "complete" && !event.revealed && <button disabled={busy} onClick={() => confirm({ type: "reveal" })}>Reveal cups, bottles & awards</button>}
        {stage === "final" && event.revealed && <button onClick={onResults}>View final results</button>}
        {stage !== hostFocus(event) && !pendingTie && event.phase !== "complete" && <button className="secondary" onClick={() => onSection(hostFocus(event))}>Go to current round</button>}
      </div>
      <progress max={event.tasterCount} value={submitted} aria-label={`${submitted} of ${event.tasterCount} tasters submitted`} />
      <p className="host-progress-counts"><span className="host-status-done">☑ {submitted} submitted</span><span className="host-status-started">● {started} in progress</span><span className="host-status-waiting">✕ {waiting} not started</span></p>
      <p className="fine">In progress means the taster has begun entering their ballot. Submitted ballots can be revised until you close the round.</p>
      <ul className="host-taster-list" aria-label="Taster progress">
        {people.map(({ person, status }) => <li key={person.id} className={`host-taster-${status}`}>
          <span className={`host-status-icon host-status-${status}`} aria-hidden="true">{symbols[status]}</span>
          <ResultPerson {...(event.resultPeople[person.id] ?? { name: person.name })} />
          <span className={`host-taster-status host-status-${status}`}>{labels[status]}</span>
        </li>)}
      </ul>
      {group.pourGuide && <details className="pour-sheet" open={group.status === "waiting"}>
        <summary>Private cup guide · {group.bottleIds.length} cups</summary>
        <p>Keep this guide and bottle labels out of sight. Serve every taster the same numbered cups with equal pours.</p>
        <ol>{group.pourGuide.map(row => <li key={row.cup}><strong>Cup {row.cup}</strong> · {row.name} · {row.owner}</li>)}</ol>
        <p className="fine">{event.cupNumbering === "fixed" ? "Each bottle keeps its Cup # throughout the tasting." : "Use these recorded assignments for this round."}</p>
      </details>}
    </section>
    {group.recap && <FlightRecap flight={group} people={event.resultPeople} participantId={event.participantId} />}
  </div>;
}
