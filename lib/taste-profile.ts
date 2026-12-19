import {distilleryLabel} from './series-insights';
export type TasteHistory={id:string;participating:boolean;results:{bottleId:string;bottleName:string;proof?:number;distillery?:string}[];ballots?:{stage?:string;runoff?:boolean;entries:{bottleId:string;rank:number}[]}[]};
export function tasteProfile(events:TasteHistory[]){
 const seen=new Set<string>();let tastings=0,proofEvents=0,abvTotal=0;
 const bottles=new Map<string,{name:string;producer:string;appearances:number;firsts:number;preference:number}>();
 const producers=new Map<string,{name:string;appearances:number;firsts:number;preference:number}>();
 for(const event of events){
  if(!event.participating||seen.has(event.id))continue;seen.add(event.id);
  const finals=event.ballots?.filter(b=>b.stage==='final'&&!b.runoff)??[];
  // A completed event has one regular championship ballot for this taster.
  if(finals.length!==1)continue;const ballot=finals[0],n=ballot.entries.length;
  if(n<2||new Set(ballot.entries.map(e=>e.bottleId)).size!==n||new Set(ballot.entries.map(e=>e.rank)).size!==n||ballot.entries.some(e=>!Number.isInteger(e.rank)||e.rank<1||e.rank>n))continue;
  if(ballot.entries.some(e=>!event.results.some(r=>r.bottleId===e.bottleId)))continue;
  tastings++;let weightedProof=0,proofWeight=0;
  for(const entry of ballot.entries){const result=event.results.find(r=>r.bottleId===entry.bottleId)!;
   const preference=(n-entry.rank)/(n-1),first=Number(entry.rank===1),proof=Number(result.proof);
   if(Number.isFinite(proof)&&proof>0&&proof<=200&&preference>0){weightedProof+=proof*preference;proofWeight+=preference;}
   const producer=result.distillery?distilleryLabel(result.distillery):'';
   const name=result.bottleName.trim().replace(/\s+/g,' '),key=name.toLowerCase().replace(/’/g,"'")+'|'+producer.toLowerCase();
   const b=bottles.get(key)??{name,producer,appearances:0,firsts:0,preference:0};b.appearances++;b.firsts+=first;b.preference+=preference;bottles.set(key,b);
   if(producer){const p=producers.get(producer)??{name:producer,appearances:0,firsts:0,preference:0};p.appearances++;p.firsts+=first;p.preference+=preference;producers.set(producer,p);}
  }
  if(proofWeight>0){abvTotal+=weightedProof/proofWeight/2;proofEvents++;}
 }
 const order=<T extends {name:string;appearances:number;firsts:number;preference:number}>(rows:T[])=>rows.map(r=>({...r,average:r.preference/r.appearances})).sort((a,b)=>b.average-a.average||b.firsts-a.firsts||b.appearances-a.appearances||a.name.localeCompare(b.name));
 return {tastings,proofEvents,abv:proofEvents?abvTotal/proofEvents:null,bottles:order([...bottles.values()]),producers:order([...producers.values()])};
}
