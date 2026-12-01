"use client";
import { useEffect, useRef } from "react";
import type { Snapshot } from "@/lib/engine";
import { eventRounds } from "@/lib/rounds";
import { hostFocus, roundComplete, type HostSection } from "@/lib/host-view";

export default function RoundNavigation({ event, selected, onSelect, host = false }: {
  event: Snapshot;
  selected: HostSection;
  onSelect: (section: HostSection) => void;
  host?: boolean;
}) {
  const menu = useRef<HTMLElement>(null);
  const focus = hostFocus(event);
  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  return <nav ref={menu} className="host-event-menu" aria-label={host ? "Host event menu" : "Tasting rounds"}>
    {host && <button type="button" aria-pressed={selected === "edit"} onClick={() => onSelect("edit")}>Edit event</button>}
    {eventRounds(event).map(round => {
      const complete = roundComplete(event, round.id);
      const available = event.groups.some(group => group.stage === round.id);
      const status = complete ? "Complete" : focus === round.id ? "Current" : available ? "Available" : "Upcoming";
      return <button type="button" key={round.id} disabled={!available} aria-pressed={selected === round.id}
        aria-current={focus === round.id ? "step" : undefined} onClick={() => onSelect(round.id)}>
        <span className={complete ? "host-round-check" : "host-round-dot"} aria-hidden="true">{complete ? "✓" : focus === round.id ? "●" : "○"}</span>
        <span className="round-menu-label">{round.label}<small>{round.id === "final" ? `Final Champions Pour · ${status}` : status}</small></span>
      </button>;
    })}
  </nav>;
}
