import type {Snapshot} from "./engine";
export function championshipAwaitingReveal(event:Pick<Snapshot,"groups"|"revealed">) {
 const final=event.groups.filter(group=>group.stage === "final" && !group.runoff);
 return !event.revealed && final.length>0 && final.every(group=>group.status === "closed")
   && !event.groups.some(group=>group.status === "open");
}
