export type LeaderboardEntry={personId?:string;profileId?:string;name:string;place?:number|string;award?:string};
export type LeaderboardEdition={year:number;revealed?:boolean;entries:LeaderboardEntry[]|null};
export type LeaderboardMetrics={personId:string;profileId?:string;name:string;wins:number;swills:number;years:number[];participationCount:number;rankedYears:number;averagePlace:number|null;averageFieldBeaten:number|null;swillAvoidance:number};
export function seriesLeaderboardMetrics(editions:LeaderboardEdition[]){
 const people=new Map<string,{name:string;profileId?:string;latestYear:number;records:Map<number,{place:number|null;fieldBeaten:number|null;winner:boolean;swill:boolean}>}>();
 const recordedYears=new Set<number>();
 for(const edition of editions){if(edition.revealed===false||!edition.entries?.length)continue;recordedYears.add(edition.year);const size=edition.entries.length;
  for(const entry of edition.entries){const key=entry.profileId?`profile:${entry.profileId}`:entry.personId??`name:${entry.name.trim().toLowerCase()}`;const p=people.get(key)??{name:entry.name,profileId:entry.profileId,latestYear:edition.year,records:new Map()};
   if(p.records.has(edition.year))continue;
   if(edition.year>=p.latestYear){p.name=entry.name;p.latestYear=edition.year;}
   const n=Number(entry.place),place=Number.isInteger(n)&&n>=1&&n<=size?n:null;
   p.records.set(edition.year,{place,fieldBeaten:place!==null&&size>1?100*(size-place)/(size-1):null,winner:entry.award==='winner',swill:entry.award==='swill'});people.set(key,p);
  }
 }
 const rows:LeaderboardMetrics[]=[...people].map(([personId,p])=>{const records=[...p.records.values()],places=records.flatMap(r=>r.place===null?[]:[r.place]),finishes=records.flatMap(r=>r.fieldBeaten===null?[]:[r.fieldBeaten]),wins=records.filter(r=>r.winner).length,swills=records.filter(r=>r.swill).length;return {personId,profileId:p.profileId,name:p.name,wins,swills,years:[...p.records.keys()].sort((a,b)=>a-b),participationCount:p.records.size,rankedYears:finishes.length,averagePlace:places.length?places.reduce((a,b)=>a+b,0)/places.length:null,averageFieldBeaten:finishes.length?finishes.reduce((a,b)=>a+b,0)/finishes.length:null,swillAvoidance:1-swills/p.records.size};});
 return {rows,recordedYears:recordedYears.size};
}
export const SERIES_LEADERBOARD_WEIGHTS={wins:60,finish:20,participation:10,swill:10} as const;
export const SERIES_FINISH_ESTABLISHED_YEARS=3;
export type SeriesLeaderboardRow=LeaderboardMetrics&{rating:number;rank:number;finishConfidence:number;components:{wins:number;finish:number;participation:number;swill:number}};
const rounded=(value:number)=>Math.round(value*100)/100;
const compareNumber=(a:number,b:number)=>Math.abs(a-b)<1e-9?0:a-b;
export function rankedSeriesLeaderboard(editions:LeaderboardEdition[]):SeriesLeaderboardRow[]{
 const {rows,recordedYears}=seriesLeaderboardMetrics(editions),mostWins=Math.max(0,...rows.map(r=>r.wins)),w=SERIES_LEADERBOARD_WEIGHTS;
 const ranked=rows.map(row=>{const finishConfidence=Math.min(1,row.rankedYears/SERIES_FINISH_ESTABLISHED_YEARS);const components={wins:mostWins?w.wins*row.wins/mostWins:0,finish:w.finish*(row.averageFieldBeaten??0)/100*finishConfidence,participation:recordedYears?w.participation*row.participationCount/recordedYears:0,swill:w.swill*row.swillAvoidance};return {...row,finishConfidence,components,rating:rounded(components.wins+components.finish+components.participation+components.swill),rank:0};});
 const compare=(a:SeriesLeaderboardRow,b:SeriesLeaderboardRow)=>compareNumber(b.rating,a.rating)||b.wins-a.wins||compareNumber(b.averageFieldBeaten??-1,a.averageFieldBeaten??-1)||b.participationCount-a.participationCount||a.swills-b.swills;
 ranked.sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name)||a.personId.localeCompare(b.personId));
 ranked.forEach((row,index)=>{row.rank=index&&compare(row,ranked[index-1])===0?ranked[index-1].rank:index+1;});
 return ranked;
}

// Only order and familiar statistics are public; composite scores and confidence remain internal.
export function publicSeriesLeaderboard(editions:LeaderboardEdition[]){return rankedSeriesLeaderboard(editions).map(({rating,rank,components,finishConfidence,swillAvoidance,...row})=>row);}
