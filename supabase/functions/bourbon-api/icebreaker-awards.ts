import type {Event} from "./engine.ts";
export type AwardKind = "winner" | "swill" | "pepsi-miss";
export type CabinetAward = {id:string;seriesId:string|null;eventId:string|null;title:string;year:number;kind:AwardKind;awardName:string;bottle:string};
export const PEPSI_MISS_AWARD = "“Pepsi Miss” Award";
export function isSteveBarth(name:string) {return name.trim().replace(/\s+/g," ").toLowerCase() === "steve barth";}
export function missedPepsi(event:Event,profileId:string,fullName:string) {
  if(!isSteveBarth(fullName) || event.icebreaker?.status !== "revealed")return false;
  const seat=event.participants.find(person=>person.accountId===profileId);
  const ballot=event.icebreaker.ballots.find(ballot=>ballot.participantId===seat?.id);
  const cup=event.icebreaker.cups.indexOf("Pepsi");
  return !!seat && !!ballot && cup>=0 && ballot.guesses[cup] !== "Pepsi";
}
export function editHistoricalPepsiMiss<T extends {personId?:string;pepsiMiss?:boolean}>(entries:readonly T[],personIds:readonly string[],missed:unknown) {
  if(typeof missed !== "boolean")throw new Error("Choose whether Steve missed Pepsi.");
  const matches=entries.filter(row=>personIds.includes(row.personId ?? ""));
  if(matches.length !== 1)throw new Error("Add Steve to this historical year and connect his profile first.");
  return entries.map(row=>{
    if(row!==matches[0])return row;
    const {pepsiMiss:ignored,...rest}=row;
    return (missed ? {...rest,pepsiMiss:true} : rest) as T;
  });
}
