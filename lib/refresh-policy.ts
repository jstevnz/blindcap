export const LIVE_REFRESH_MS=5000;
export const PRE_EVENT_REFRESH_MS=60000;
// Zero disables interval polling; initial, resume and local-change checks remain active.
export const IDLE_REFRESH_MS=0;
export function eventRefreshInterval(event?:{phase?:string;revealed?:boolean;startedAt?:number;icebreaker?:{status:string}}|null){
 if(!event)return PRE_EVENT_REFRESH_MS;
 if(event.phase==='complete'&&event.revealed)return IDLE_REFRESH_MS;
 // Starting the event or Ice Breaker enables fast updates, including pauses between rounds.
 return event.startedAt||event.phase!=='setup'||event.icebreaker&&event.icebreaker.status!=='waiting'?LIVE_REFRESH_MS:PRE_EVENT_REFRESH_MS;
}
export function catalogRefreshInterval(events:readonly {phase?:string;revealed?:boolean;startedAt?:number;canOpen?:boolean}[]){
 const relevant=events.filter(e=>e.canOpen&&!(e.phase==='complete'&&e.revealed));
 return relevant.length?Math.min(...relevant.map(eventRefreshInterval)):IDLE_REFRESH_MS;
}
