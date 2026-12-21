import {roundTiming} from "./round-timing.ts";
import { randomInt } from "node:crypto";
import type { Event, Actor, Command } from "./engine.ts";
import { COLAS, type Cola } from "./colas.ts";
export type IcebreakerState = { openedAt?:number;cups:Cola[];status:"waiting"|"open"|"revealed";startedIds:string[];ballots:{participantId:string;submittedAt?:number;guesses:Cola[]}[] };
export function newIcebreaker():IcebreakerState {
  const cups:Cola[]=[...COLAS];
  for(let i=cups.length-1;i>0;i--){const j=randomInt(i+1);[cups[i],cups[j]]=[cups[j],cups[i]];}
  return {cups,status:"waiting",startedIds:[],ballots:[]};
}
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Error(message);}
export function icebreakerCommand(event:Event,actor:Actor,command:Command,admin:boolean,participantId?:string) {
  if(command.type==="icebreaker-config"){
    check(admin && event.phase==="setup","Only the host can change the icebreaker before event preparation.");
    check(typeof command.enabled==="boolean","Choose whether to include the icebreaker.");
    if(command.enabled)event.icebreaker ??= newIcebreaker();else delete event.icebreaker;
    return;
  }
  const ice=event.icebreaker;check(ice,"This event has no icebreaker.");
  if(command.type==="icebreaker-start") {
    check(admin && event.phase!=="setup" && event.groups.length>0 && event.groups.every(group=>group.status==="waiting"),"Prepare the event before starting its icebreaker.");
    check(event.workflowVersion!==2||event.participants.every(p=>!!p.bottleDroppedOffAt),"Every participant must confirm bottle drop-off before the event starts.");
    check(ice.status==="waiting","The icebreaker has already started.");ice.status="open";ice.openedAt=Date.now();return;
  }
  if(command.type==="icebreaker-reveal") {
    check(admin && ice.status==="open","Only the host can reveal an open icebreaker.");
    check(event.participants.every(person=>ice.ballots.some(ballot=>ballot.participantId===person.id)),"Every taster must submit before revealing.");
    ice.status="revealed";return;
  }
  check(ice.status==="open" && participantId,"Only an assigned taster can enter guesses while the icebreaker is open.");
  if(command.type==="icebreaker-progress") {if(!ice.startedIds.includes(participantId))ice.startedIds.push(participantId);return;}
  check(command.type==="icebreaker-ballot","Unknown icebreaker action.");
  check(Array.isArray(command.guesses) && command.guesses.length===3 && command.guesses.every(guess=>COLAS.includes(guess as Cola)) && new Set(command.guesses).size===3,"Match each cola to exactly one cup. Choose Coca-Cola, Pepsi and RC Cola once each.");
  const submittedAt=ice.ballots.find(b=>b.participantId===participantId)?.submittedAt ?? (ice.openedAt?Date.now():undefined);
  ice.ballots=ice.ballots.filter(ballot=>ballot.participantId!==participantId);
  ice.ballots.push({participantId,submittedAt,guesses:[...command.guesses] as Cola[]});
  if(!ice.startedIds.includes(participantId))ice.startedIds.push(participantId);
}
export function icebreakerView(event:Event,admin:boolean,participantId?:string) {
  const ice=event.icebreaker;if(!ice)return null;
  const revealed=ice.status==="revealed";
  const rows=revealed ? ice.ballots.map(ballot=>({participantId:ballot.participantId,correct:ballot.guesses.filter((guess,i)=>guess===ice.cups[i]).length,picks:ballot.guesses.map((guess,i)=>({cup:i+1,selected:guess,actual:ice.cups[i],correct:guess===ice.cups[i]}))})).sort((a,b)=>b.correct-a.correct) : [];
  return {timing:roundTiming(ice,event.participants.length),status:ice.status,submitted:ice.ballots.length,submittedIds:ice.ballots.map(ballot=>ballot.participantId),startedIds:admin?ice.startedIds:[],myGuesses:ice.ballots.find(ballot=>ballot.participantId===participantId)?.guesses ?? null,
    pourGuide:admin?ice.cups.map((cola,i)=>({cup:i+1,cola})):null,
    results:revealed?rows.map(row=>({...row,place:rows.findIndex(other=>other.correct===row.correct)+1})):null};
}
