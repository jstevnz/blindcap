import {duration} from './round-timing.ts';
export type TasterPace={participantId:string;profileId?:string;name:string;averageSeconds:number|null;complete:boolean;expectedRounds:number;rounds:{name:string;stage:string;pours:number;seconds:number}[]};
type TimedEvent={revealed:boolean;participants:{id:string;accountId?:string;name:string}[];groups:{name:string;stage:string;status:string;runoffKey?:string;bottleIds:string[];openedAt?:number;closedAt?:number;ballots:{participantId:string;submittedAt?:number}[]}[]};
export function tasterPace(event:TimedEvent):TasterPace[]{
 if(!event.revealed)return [];
 const groups=event.groups.filter(g=>!g.runoffKey&&['opening','semifinal','contender','final'].includes(g.stage));
 if(!groups.length||!groups.some(g=>Number.isFinite(g.openedAt)&&g.openedAt!>0))return [];
 return event.participants.map(p=>{
  const rounds=groups.flatMap(g=>{
   if(g.status!=='closed'||!Number.isFinite(g.openedAt)||g.openedAt!<=0)return [];
   const times=g.ballots.filter(b=>b.participantId===p.id&&Number.isFinite(b.submittedAt)&&b.submittedAt!>=g.openedAt!&&(!g.closedAt||b.submittedAt!<=g.closedAt)).map(b=>b.submittedAt!);
   return times.length?[{name:g.name,stage:g.stage,pours:g.bottleIds.length,seconds:(Math.min(...times)-g.openedAt!)/1000}]:[];
  });
  return {participantId:p.id,...(p.accountId?{profileId:p.accountId}:{}),name:p.name,averageSeconds:rounds.length?rounds.reduce((s,r)=>s+r.seconds,0)/rounds.length:null,complete:rounds.length===groups.length,expectedRounds:groups.length,rounds};
 }).sort((a,b)=>Number(b.complete)-Number(a.complete)||(a.averageSeconds??Infinity)-(b.averageSeconds??Infinity)||a.name.localeCompare(b.name));
}
export function paceHighlights(rows:TasterPace[]){
 const eligible=rows.filter(r=>r.complete&&r.averageSeconds!==null);if(eligible.length<2)return {fastest:[] as TasterPace[],slowest:[] as TasterPace[]};
 const low=Math.min(...eligible.map(r=>r.averageSeconds!)),high=Math.max(...eligible.map(r=>r.averageSeconds!));
 return {fastest:eligible.filter(r=>Math.abs(r.averageSeconds!-low)<0.001),slowest:eligible.filter(r=>Math.abs(r.averageSeconds!-high)<0.001)};
}
export function paceRecap(rows:TasterPace[]){
 if(!rows.length)return '';
 const {fastest,slowest}=paceHighlights(rows),lines:string[]=[];
 if(fastest.length)lines.push(`Fastest${fastest.length>1?' (tie)':''}: ${fastest.map(r=>r.name).join(', ')} — ${duration(fastest[0].averageSeconds)} per round. Decisive pours, decisive picks.`);
 if(slowest.length)lines.push(`Slowest${slowest.length>1?' (tie)':''}: ${slowest.map(r=>r.name).join(', ')} — ${duration(slowest[0].averageSeconds)} per round. Giving every sip the attention it deserves—and the rest of us time to discuss it.`);
 for(const r of rows)lines.push(`${r.name}: ${duration(r.averageSeconds)} average · ${r.rounds.length}/${r.expectedRounds} rounds timed${r.complete?'':' · incomplete; excluded from fastest/slowest'}.`);
 return 'THE PACE OF THE POUR\n'+lines.map(l=>'- '+l).join('\n')+'\n\nTimed from each bourbon round opening to first valid submission. Edits do not restart the timer. Ice Breaker and tie-breaks excluded. Round sizes are recorded in BlindCap; different flights take different amounts of time.';
}
