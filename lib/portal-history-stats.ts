type LiveResult={id:string;participating:boolean;host:boolean;bottle:{result:{place:number}|null}|null};
type AnnualResult={seriesId:string;year:number;eventId:string|null;participating?:boolean;host?:boolean;own:{place?:number}|null};
// Linked annual records and live results describe the same event, not two tastings.
export function portalHistoryStats(live:LiveResult[],annual:AnnualResult[]){
 const rows=new Map<string,{participating:boolean;host:boolean;place:number|null}>();
 const valid=(place:unknown):number|null=>typeof place==='number'&&Number.isInteger(place)&&place>0?place:null;
 for(const r of annual)rows.set(r.eventId?`event:${r.eventId}`:`series:${r.seriesId}:${r.year}`,{participating:!!(r.participating||r.own),host:!!r.host,place:valid(r.own?.place)});
 for(const r of live){const key=`event:${r.id}`,old=rows.get(key);rows.set(key,{participating:r.participating||!!old?.participating,host:r.host||!!old?.host,place:valid(r.bottle?.result?.place)??old?.place??null});}
 const tasted=[...rows.values()].filter(r=>r.participating),places=tasted.flatMap(r=>r.place===null?[]:[r.place]);
 return {tasted:tasted.length,hosted:[...rows.values()].filter(r=>r.host).length,averagePlace:places.length?places.reduce((a,b)=>a+b,0)/places.length:null,bestFinish:places.length?Math.min(...places):null};
}
