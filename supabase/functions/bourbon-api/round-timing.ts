export type RoundTiming={openedAt:number;completedAt:number|null;averageSeconds:number|null;timedCount:number;submittedCount:number;expected:number};
export function roundTiming(round:{openedAt?:number;ballots:{participantId:string;submittedAt?:number}[]},expected:number):RoundTiming|null{
 if(!Number.isFinite(round.openedAt)||!round.openedAt||round.openedAt<0||expected<1)return null;
 const ballots=[...new Map(round.ballots.map(b=>[b.participantId,b])).values()];
 const times=ballots.flatMap(b=>Number.isFinite(b.submittedAt)&&b.submittedAt!>=round.openedAt!?[b.submittedAt!]:[]);
 return {openedAt:round.openedAt,completedAt:times.length===expected?Math.max(...times):null,averageSeconds:times.length?times.reduce((sum,t)=>sum+(t-round.openedAt!)/1000,0)/times.length:null,timedCount:times.length,submittedCount:ballots.length,expected};
}
export function duration(seconds:number|null){if(seconds===null||!Number.isFinite(seconds))return '—';const whole=Math.max(0,Math.round(seconds));const h=Math.floor(whole/3600),m=Math.floor(whole%3600/60),s=whole%60;return h?`${h}h ${m}m ${s}s`:`${m}m ${s}s`;}
export type RecordedRoundTiming={name:string;stage:string;runoff:boolean;pours:number;timing:RoundTiming};
export function recordedRoundTimings(event:{participants:unknown[];groups:{name:string;stage:string;status:string;runoffKey?:string;bottleIds:string[];openedAt?:number;ballots:{participantId:string;submittedAt?:number}[]}[];icebreaker?:{openedAt?:number;status:string;ballots:{participantId:string;submittedAt?:number}[]}}):RecordedRoundTiming[]{
 const rows:RecordedRoundTiming[]=[];
 if(event.icebreaker?.status==='revealed'){const timing=roundTiming(event.icebreaker,event.participants.length);if(timing)rows.push({name:'Ice Breaker',stage:'icebreaker',runoff:false,pours:3,timing});}
 for(const group of event.groups){if(group.status!=='closed')continue;const timing=roundTiming(group,event.participants.length);if(timing)rows.push({name:group.name,stage:group.stage,runoff:!!group.runoffKey,pours:group.bottleIds.length,timing});}
 return rows;
}
