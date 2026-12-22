"use client";
import ReplacementPours from "./ReplacementPours";
import PreparationProgress from "./PreparationProgress";
import WithdrawnPours from "./WithdrawnPours";
import RoundTimer from "./RoundTimer";
import { useState } from "react";
import type { Command, Snapshot, Stage } from "@/lib/engine";
import { hostFocus, tasterStatus, type HostSection } from "@/lib/host-view";
import RoundNavigation from "./RoundNavigation";
import { roundTitle } from "@/lib/rounds";
import FlightRecap from "./FlightRecap";
import ResultPerson from "./ResultPerson";
import HostFinalStandings from "./HostFinalStandings";

export function HostRoundMenu({ event, selected, onSelect, revealSelected, onReveal }: {
  event: Snapshot; selected: HostSection; onSelect: (section: HostSection) => void; revealSelected?: boolean; onReveal?: () => void;
}) {
  return <RoundNavigation event={event} selected={selected} onSelect={onSelect} host revealSelected={revealSelected} onReveal={onReveal} />;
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
  const preStart=event.workflowVersion===2&&event.groups.every(g=>g.status==='waiting')&&(!event.icebreaker||event.icebreaker.status==='waiting');
  const groups = event.groups.filter(group => group.stage === stage);
  const preferred = groups.find(group => group.status === "open")
    ?? groups.find(group => group.runoff && group.status === "waiting")
    ?? groups.find(group => group.status === "waiting") ?? groups.at(-1);
  const [selectedId, setSelectedId] = useState(preferred?.id);
  const group = groups.find(group => group.id === selectedId) ?? preferred;
  if (!group) return <section className="panel"><h2>This round is upcoming.</h2><button type="button" onClick={() => onSection(hostFocus(event))}>Go to the current step</button></section>;
  if (stage === "final" && event.admin && event.phase === "complete" && event.results) {
    return <><RoundTimer timing={group.timing} running={false}/><HostFinalStandings event={event} busy={busy} onReveal={() => confirm({ type: "reveal" })} onResults={onResults} /></>;
  }
  const open = event.groups.find(group => group.status === "open");
  const pendingTie = event.groups.find(group => group.runoff && group.status !== "closed");
  const nextFlight = groups.find(flight => flight.status === "waiting" && flight.id !== group.id);
  const allClosed = groups.every(group => group.status === "closed");
  const title = `${roundTitle(event, stage)}${group.runoff ? " · Tie-break" : ""}`;
  const submitted = group.submittedIds?.length ?? group.submitted;
  const people = event.participants.map(person => ({ person, status: tasterStatus(group, person.id) }));
  const priority = { waiting: 0, started: 1, done: 2 };
  people.sort((a, b) => priority[a.status] - priority[b.status] || a.person.name.localeCompare(b.person.name));
  const started = people.filter(person => person.status === "started").length;
  const waiting = people.filter(person => person.status === "waiting").length;
  const labels = { done: "Submitted", started: "In progress", waiting: "Not started" };
  const symbols = { done: "☑", started: "●", waiting: "✕" };
  if (group.status === "waiting" && !group.runoff && !open && (stage === event.phase)) {
    const guide = group.pourGuide ?? group.bottleIds.map(id => {
      const bottle = event.bottles.find(bottle => bottle.id === id);
      return { cup: group.cupNumbers?.[id] ?? bottle?.number, name: bottle && "name" in bottle ? bottle.name : "Bourbon", owner: bottle && "ownerId" in bottle ? event.participants.find(person => person.id === bottle.ownerId)?.name ?? "" : "" };
    });
    return <div className="host-round-view">
      {preStart&&<PreparationProgress progress={event.preparationProgress}/>}
      <section className="panel">
        <p className="eyebrow">READY TO BEGIN</p><h2>{title}</h2>
        <h3>Tasters · {event.participants.length}</h3>
        <ul className="host-ready-tasters">{event.participants.map(person => <li key={person.id}><ResultPerson {...(event.resultPeople[person.id] ?? { name: person.name })} /></li>)}</ul>
        {event.canAdjustRoster&&<button type="button" className="secondary" onClick={()=>onSection('edit')}>Withdrawals or replacements</button>}
        <details><summary>Event setup & other controls</summary><p>Return to Edit event to review the event team, invitations, and bottle details.</p><button className="secondary" onClick={() => onSection("edit")}>Edit event</button></details>
      </section>

      <section className="panel pour-sheet">
        <p className="eyebrow">HOST ONLY</p><h2>Pour sheet</h2>
        {stage==="opening"&&<><WithdrawnPours removed={event.withdrawnPours}/><ReplacementPours event={event}/></>}
        <p>{event.cupNumbering === "round" && "Cup numbers are randomized for each round. Use this round’s sheet only; empty or replace earlier pours. "}Keep bottles and this sheet hidden. Pour the same bourbon into each matching numbered cup for every taster, using equal pours.</p>
        <ol>{guide.map(row => <li key={row.cup}><strong>Cup {row.cup}</strong> · {row.name} · {row.owner}</li>)}</ol>
        <p>Serve the numbered cups to everyone, then press START to open scoring.</p>
        <button disabled={busy||(preStart&&!event.preparationProgress?.ready)} onClick={() => send({ type: "open", groupId: group.id })}>START · {roundTitle(event, stage)}</button>
      </section>
    </div>;
  }
  return <div className="host-round-view">
    {groups.length > 1 && <nav className="host-flight-menu" aria-label="Flights and tie-breaks in this round">
      {groups.map((flight, index) => <button type="button" key={flight.id} aria-pressed={flight.id === group.id} onClick={() => setSelectedId(flight.id)}>
        {flight.status === "closed" && <span className="host-round-check" aria-hidden="true">✓ </span>}{flight.runoff ? `Tie-break ${index + 1}` : `${roundTitle(event, flight.stage)} · Group ${index + 1}`}
      </button>)}
    </nav>}
    <section className="panel host-progress-panel">
      <div className="row-between"><h2>{title}</h2><span className="pill">{group.status === "open" ? "Tasting" : group.status === "closed" ? "Voting complete" : "Ready to pour"}</span></div>
      <RoundTimer timing={group.timing} running={group.status==="open"} />
      <div className="host-round-actions" aria-label="Round actions">
        <strong>{submitted}/{event.tasterCount} submitted</strong>
        {group.status === "waiting" && (stage === event.phase || group.runoff) && <button disabled={busy || !!open} onClick={() => send({ type: "open", groupId: group.id })}>Begin {group.runoff ? "tie-break" : "round"}</button>}
        {group.status === "open" && <button disabled={busy || submitted !== event.tasterCount} onClick={() => confirm({ type: "close", groupId: group.id })}>{stage === "final" ? group.runoff ? "Complete tie-break" : "Complete championship round" : "Close round & show comparison"}</button>}
        {group.status === "closed" && nextFlight && <button disabled={busy} onClick={() => setSelectedId(nextFlight.id)}>Go to next flight</button>}
        {allClosed && stage === event.phase && !pendingTie && event.phase !== "final" && <button disabled={busy} onClick={() => send({ type: "advance" })}>Prepare {roundTitle(event, stage === "opening" && event.plan.semifinal.length ? "semifinal" : stage === "semifinal" && event.plan.contender?.length ? "contender" : "final")}</button>}
        {allClosed && stage === "final" && event.phase === "final" && !pendingTie && <button disabled={busy} aria-describedby="host-final-preview-note" onClick={() => send({ type: "finish" })}>Host-only results &amp; tie check</button>}
        {pendingTie && pendingTie.stage !== stage && <button disabled={busy} onClick={() => onSection(pendingTie.stage)}>Go to required tie-break</button>}
        {stage === "final" && event.phase === "complete" && !event.revealed && <button disabled={busy} onClick={() => confirm({ type: "reveal" })}>Reveal cups, bottles & awards</button>}
        {stage === "final" && event.revealed && <button onClick={onResults}>View final results</button>}
        {stage !== hostFocus(event) && !pendingTie && event.phase !== "complete" && <button className="secondary" onClick={() => onSection(hostFocus(event))}>Go to current round</button>}
      </div>
      {allClosed && stage === "final" && event.phase === "final" && !pendingTie && <p id="host-final-preview-note" className="fine">Tasters stay blind. Announce the results first, then choose Reveal when ready.</p>}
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
        <p className="fine">{event.cupNumbering === "round" ? "New round, new cup assignments. Empty or replace the previous round’s cups, then follow this sheet only. Scores stay with each bourbon; tie-breaks use this round’s cup numbers." : event.cupNumbering === "fixed" ? "Each bottle keeps its Cup # throughout the tasting." : "Use these recorded assignments for this round."}</p>
      </details>}
    </section>
    {group.recap && <FlightRecap flight={group} people={event.resultPeople} participantId={event.participantId} roundLabel={roundTitle(event, group.stage)} />}
  </div>;
}
