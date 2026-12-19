"use client";
import { useEffect, useRef } from "react";
import type { Snapshot } from "@/lib/engine";
import { eventRounds } from "@/lib/rounds";
import { hostFocus, roundComplete, type HostSection } from "@/lib/host-view";

export default function RoundNavigation({ event, selected, onSelect, host = false, revealSelected = false, onReveal }: {
  event: Snapshot;
  selected: HostSection;
  onSelect: (section: HostSection) => void;
  host?: boolean;
  revealSelected?: boolean;
  onReveal?: () => void;
}) {
  const menu = useRef<HTMLElement>(null);
  const focus = hostFocus(event);
  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected, revealSelected]);
  return <nav ref={menu} className="host-event-menu" aria-label={host ? "Host event menu" : "Tasting rounds"}>
    {host && <button type="button" aria-pressed={!revealSelected && selected === "edit"} onClick={() => onSelect("edit")}>Edit event</button>}
    {event.icebreaker && <button type="button" disabled={event.phase === "setup"} aria-pressed={!revealSelected && selected === "icebreaker"} onClick={() => onSelect("icebreaker")}><span className={event.icebreaker.status === "revealed" ? "host-round-check" : "host-status-started"} aria-hidden="true">{event.icebreaker.status === "revealed" ? "☑" : "●"}</span><span className="round-menu-label">Ice Breaker<small>{event.icebreaker.status === "revealed" ? "Results ready" : event.icebreaker.status === "open" ? "Tasting" : "Before Round 1"}</small></span></button>}
    {eventRounds(event).map(round => {
      const complete = roundComplete(event, round.id);
      const available = event.phase !== "setup" && event.groups.some(group => group.stage === round.id);
      const status = complete ? "Complete" : focus === round.id ? "Current" : available ? "Available" : "Upcoming";
      return <button type="button" key={round.id} disabled={!available || (!!event.icebreaker && event.icebreaker.status !== "revealed")} aria-pressed={!revealSelected && selected === round.id}
        aria-current={focus === round.id ? "step" : undefined} onClick={() => onSelect(round.id)}>
        <span className={complete ? "host-round-check" : "host-round-dot"} aria-hidden="true">{complete ? "✓" : focus === round.id ? "●" : "○"}</span>
        <span className="round-menu-label">{round.label}<small>{round.id === "final" ? `Final Champions Pour · ${status}` : status}</small></span>
      </button>;
    })}
    {<button type="button" disabled={host ? event.phase !== "complete" : !event.revealed} aria-pressed={revealSelected}
      onClick={onReveal} className={!event.revealed ? "reveal-waiting" : undefined}>
      <span className={event.revealed ? "host-round-check" : "host-status-started"} aria-hidden="true">{event.revealed ? "☑" : "●"}</span>
      <span className="round-menu-label">The Reveal<small>{event.revealed ? "Results ready" : host ? event.phase === "complete" ? "Preview & reveal results" : "Finish all rounds first" : "Host to Soon Reveal Results"}</small></span>
    </button>}
  </nav>;
}
