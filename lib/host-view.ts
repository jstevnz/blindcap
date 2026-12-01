import type { Snapshot, Stage } from "./engine";
export type HostSection = "edit" | Stage;
export function hostStages(event: Snapshot): { id: Stage; label: string }[] {
  return [
    ...(event.plan.opening.length ? [{ id: "opening" as const, label: "Round 1" }] : []),
    ...(event.plan.semifinal.length ? [{ id: "semifinal" as const, label: "Semifinal" }] : []),
    { id: "final" as const, label: "Final" },
  ];
}
export function hostFocus(event: Snapshot): HostSection {
  if (event.phase === "setup") return "edit";
  return event.groups.find(group => group.status === "open")?.stage
    ?? event.groups.find(group => group.runoff && group.status === "waiting")?.stage
    ?? (event.phase === "complete" ? "final" : event.phase);
}
export function hostFocusKey(event: Snapshot) {
  const group = event.groups.find(group => group.status === "open")
    ?? event.groups.find(group => group.runoff && group.status === "waiting");
  return group?.id ?? event.phase;
}
export function resumeHostSection(event: Snapshot, stored: string | null): HostSection {
  try {
    const saved = JSON.parse(stored ?? "null");
    if (saved?.phase === event.phase && saved.focus === hostFocusKey(event)
      && (saved.section === "edit" || hostStages(event).some(stage => stage.id === saved.section && event.groups.some(group => group.stage === stage.id)))) return saved.section;
  } catch {}
  return hostFocus(event);
}
export function roundComplete(event: Snapshot, stage: Stage) {
  const groups = event.groups.filter(group => group.stage === stage);
  return groups.length > 0 && groups.every(group => group.status === "closed");
}
export function tasterStatus(group: Snapshot["groups"][number], participantId: string) {
  if (group.submittedIds?.includes(participantId)) return "done" as const;
  if (group.startedIds?.includes(participantId)) return "started" as const;
  return "waiting" as const;
}
