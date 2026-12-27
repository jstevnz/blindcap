export type InsightEntry={name:string;personId?:string;profileId?:string;bottle:string;distillery?:string;proof?:number|string;place?:number|string;award?:string};
export type InsightEdition={tasterPace?:import("./taster-pace.ts").TasterPace[];eventTiming?:import("./event-timing.ts").EventTiming|null;timings?:import("./round-timing.ts").RecordedRoundTiming[];year:number;revealed:boolean;entries:InsightEntry[]|null};
const aliases:Record<string,string>={
 'wilett':'Willett','willet':'Willett','willett':'Willett','buffalo trace':'Buffalo Trace',
 'wild turkey':'Wild Turkey','heaven hill':'Heaven Hill','woodford reserve':'Woodford Reserve',
 "james b. beam":'James B. Beam',"angel's envy":"Angel’s Envy",'louisville distilling company':'Angel’s Envy',
 'penelope bourbon / mgp':'Penelope / MGP','nashville barrel company / mgp':'Nashville Barrel Company',
 'nashville barrel company':'Nashville Barrel Company',
};
export function distilleryLabel(value:string){const trimmed=value.trim().replace(/\s+/g,' ');return aliases[trimmed.toLowerCase().replace(/[’]/g,"'")]??trimmed;}
const average=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
export function seriesInsights(editions:InsightEdition[]){
 const completed=editions.filter(e=>e.revealed&&e.entries?.length);
 const rows=completed.flatMap(e=>(e.entries??[]).map(row=>{
  const place=Number(row.place),proof=Number(row.proof),size=e.entries!.length;
  return {...row,year:e.year,producer:row.distillery?distilleryLabel(row.distillery):null,
   validProof:Number.isFinite(proof)&&proof>0&&proof<=200?proof:null,
   finish:Number.isInteger(place)&&place>=1&&place<=size&&size>1?100*(size-place)/(size-1):null,
   rank:Number.isInteger(place)&&place>=1&&place<=size?place:null};
 }));
 const ranked=rows.filter(r=>r.finish!==null),proofRows=rows.filter(r=>r.validProof!==null);
 const winners=rows.filter(r=>r.rank===1),podium=rows.filter(r=>r.rank!==null&&r.rank<=3);
 const groups=new Map<string,typeof rows>();
 for(const row of rows){if(!row.producer)continue;const group=groups.get(row.producer)??[];group.push(row);groups.set(row.producer,group);}
 const distilleries=[...groups].map(([name,entries])=>({name,count:entries.length,averageRank:average(entries.flatMap(r=>r.rank===null?[]:[r.rank])),ranked:entries.filter(r=>r.finish!==null).length,wins:entries.filter(r=>r.rank===1).length,podiums:entries.filter(r=>r.rank!==null&&r.rank<=3).length,finish:average(entries.flatMap(r=>r.finish===null?[]:[r.finish]))})).sort((a,b)=>b.count-a.count||b.wins-a.wins||a.name.localeCompare(b.name));
 const eligible=distilleries.filter(d=>d.ranked>=3&&d.finish!==null).sort((a,b)=>b.finish!-a.finish!||b.wins-a.wins||b.ranked-a.ranked||a.name.localeCompare(b.name));
 const bands=[{label:'Under 90',min:0,max:90},{label:'90–99.9',min:90,max:100},{label:'100–109.9',min:100,max:110},{label:'110+',min:110,max:201}].map(b=>{
  const entries=proofRows.filter(r=>r.validProof!>=b.min&&r.validProof!<b.max);
  return {label:b.label,count:entries.length,ranked:entries.filter(r=>r.finish!==null).length,wins:entries.filter(r=>r.rank===1).length,finish:average(entries.flatMap(r=>r.finish===null?[]:[r.finish]))};
 });
 const submitters=new Map<string,{name:string;count:number;wins:number;finish:number[]}>();
 for(const r of rows){const key=r.profileId??r.personId??r.name.toLowerCase();const p=submitters.get(key)??{name:r.name,count:0,wins:0,finish:[]};p.count++;p.wins+=Number(r.rank===1);if(r.finish!==null)p.finish.push(r.finish);submitters.set(key,p);}
 const consistent=[...submitters.values()].filter(p=>p.finish.length>=3).map(p=>({...p,average:average(p.finish)!})).sort((a,b)=>b.average-a.average||b.wins-a.wins||a.name.localeCompare(b.name));
 return {years:completed.length,yearsLabel:completed.length?`${Math.min(...completed.map(e=>e.year))}–${Math.max(...completed.map(e=>e.year))}`:'',bottles:rows.length,ranked:ranked.length,proofCount:proofRows.length,winnerProof:average(winners.flatMap(r=>r.validProof===null?[]:[r.validProof])),winnerProofCount:winners.filter(r=>r.validProof!==null).length,podiumProof:average(podium.flatMap(r=>r.validProof===null?[]:[r.validProof])),overallProof:average(proofRows.map(r=>r.validProof!)),distilleries,mostSubmitted:distilleries[0]??null,mostSuccessful:eligible[0]??null,bands,consistent:consistent[0]??null,mostWins:[...submitters.values()].sort((a,b)=>b.wins-a.wins||a.name.localeCompare(b.name))[0]??null};
}
