export type EventTiming={startedAt:number;endedAt:number|null;observedAt:number};
export function eventTiming(event:{startedAt?:number;revealedAt?:number;revealed:boolean},now=Date.now()):EventTiming|null{
 if(typeof event.startedAt!=='number'||!Number.isFinite(event.startedAt)||event.startedAt<=0)return null;
 if(event.revealed&&(typeof event.revealedAt!=='number'||!Number.isFinite(event.revealedAt)||event.revealedAt<event.startedAt))return null;
 return {startedAt:event.startedAt,endedAt:event.revealed?event.revealedAt!:null,observedAt:now};
}
export function eventElapsedSeconds(timing:EventTiming,now:number){return Math.max(0,Math.floor(((timing.endedAt??now)-timing.startedAt)/1000));}
