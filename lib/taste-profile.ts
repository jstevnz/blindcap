import {distilleryLabel} from './series-insights';
type TasteEntry={bottleId:string;rank:number;anotherRound?:boolean;aroma?:number;flavor?:number;smoothness?:number;enjoyment?:number};
export type TasteHistory={id:string;participating:boolean;results:{bottleId:string;bottleName:string;proof?:number;distillery?:string}[];ballots?:{stage?:string;runoff?:boolean;decisionRound?:boolean;entries:TasteEntry[]}[]};
export function tasteProfile(events:TasteHistory[]){
 const seen=new Set<string>();let tastings=0,proofEvents=0,proofTotal=0,rounds=0;
 const bottles=new Map<string,{name:string;producer:string;appearances:number;observations:number;firsts:number;preference:number}>();
 const producers=new Map<string,{name:string;appearances:number;observations:number;firsts:number;preference:number}>();
 for(const event of events){
  if(!event.participating||seen.has(event.id))continue;seen.add(event.id);
  const personal=new Map<string,{scores:number[];first:boolean}>();
  for(const ballot of event.ballots??[]){
   if(ballot.runoff||!['opening','semifinal','contender','final'].includes(ballot.stage??''))continue;
   const n=ballot.entries.length;if(n<2||new Set(ballot.entries.map(e=>e.bottleId)).size!==n||ballot.entries.some(e=>!event.results.some(r=>r.bottleId===e.bottleId)))continue;
   const decisions=ballot.decisionRound??(ballot.stage==='opening'&&ballot.entries.every(e=>typeof e.anotherRound==='boolean'));
   if(decisions){
    if(ballot.entries.some(e=>[e.aroma,e.flavor,e.smoothness,e.enjoyment].some(v=>typeof v!=='number'||!Number.isInteger(v)||v<1||v>5)))continue;
   }else if(new Set(ballot.entries.map(e=>e.rank)).size!==n||ballot.entries.some(e=>!Number.isInteger(e.rank)||e.rank<1||e.rank>n))continue;
   rounds++;
   for(const entry of ballot.entries){
    // Round 1 uses the app's 80% decision + four 5% profile ratings.
    // Ranking rounds use the taster's relative rank, independent of group advancement.
    const preference=decisions?0.8*Number(entry.anotherRound)+(entry.aroma!+entry.flavor!+entry.smoothness!+entry.enjoyment!)/100:(n-entry.rank)/(n-1);
    const observation=personal.get(entry.bottleId)??{scores:[],first:false};observation.scores.push(preference);observation.first ||= !decisions&&entry.rank===1;personal.set(entry.bottleId,observation);
   }
  }
  if(!personal.size)continue;tastings++;let weightedProof=0,proofWeight=0;
  for(const [id,observed] of personal){
   const result=event.results.find(r=>r.bottleId===id)!;
   // One averaged contribution per event/bottle prevents repeat pours from adding weight.
   const preference=observed.scores.reduce((a,b)=>a+b,0)/observed.scores.length,first=Number(observed.first),proof=Number(result.proof);
   if(Number.isFinite(proof)&&proof>0&&proof<=200&&preference>0){weightedProof+=proof*preference;proofWeight+=preference;}
   const producer=result.distillery?distilleryLabel(result.distillery):'';
   const name=result.bottleName.trim().replace(/\s+/g,' '),key=name.toLowerCase().replace(/’/g,"'")+'|'+producer.toLowerCase();
   const b=bottles.get(key)??{name,producer,appearances:0,observations:0,firsts:0,preference:0};b.appearances++;b.observations+=observed.scores.length;b.firsts+=first;b.preference+=preference;bottles.set(key,b);
   if(producer){const p=producers.get(producer)??{name:producer,appearances:0,observations:0,firsts:0,preference:0};p.appearances++;p.observations+=observed.scores.length;p.firsts+=first;p.preference+=preference;producers.set(producer,p);}
  }
  if(proofWeight>0){proofTotal+=weightedProof/proofWeight;proofEvents++;}
 }
 const order=<T extends {name:string;appearances:number;firsts:number;preference:number}>(rows:T[])=>rows.map(r=>({...r,average:r.preference/r.appearances})).sort((a,b)=>b.average-a.average||b.firsts-a.firsts||b.appearances-a.appearances||a.name.localeCompare(b.name));
 return {tastings,rounds,proofEvents,proof:proofEvents?proofTotal/proofEvents:null,bottles:order([...bottles.values()]),producers:order([...producers.values()])};
}
