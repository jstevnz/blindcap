import type { Snapshot, Stage } from "./engine";

type PlannedEvent = Pick<Snapshot, "plan">;
export function eventRounds(event: PlannedEvent) {
  const stages: Stage[] = [
    ...(event.plan.opening.length ? ["opening" as const] : []),
    ...(event.plan.semifinal.length ? ["semifinal" as const] : []),
    ...(event.plan.contender?.length ? ["contender" as const] : []),
    "final",
  ];
  return stages.map((id, index) => {
    const label = `Round ${index + 1} of ${stages.length}`;
    return { id, number: index + 1, total: stages.length, label,
      title: id === "final" ? `${label} — Final Champions Pour` : label };
  });
}
export function roundTitle(event: PlannedEvent, stage: Stage) {
  return eventRounds(event).find(round => round.id === stage)?.title ?? "Round";
}
