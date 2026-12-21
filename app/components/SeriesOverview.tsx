import {seriesAwardArtwork} from "@/lib/award-art";
import AwardIcon from './AwardIcon';
import {seriesInsights,type InsightEdition,type InsightEntry} from '@/lib/series-insights';
export function seriesOverview(editions:InsightEdition[]){
 const revealed=editions.filter(e=>e.revealed&&e.entries?.length),latest=[...revealed].sort((a,b)=>b.year-a.year)[0];
 const people=new Set(revealed.flatMap(e=>(e.entries??[]).map(r=>r.profileId??r.personId??r.name.trim().toLowerCase())));
 const entries=latest?.entries??[],winner=entries.find(r=>r.award==='winner'||Number(r.place)===1),swill=entries.find(r=>r.award==='swill')??(entries.length>1&&entries.every(r=>Number(r.place)>0&&Number(r.place)<=entries.length)?[...entries].sort((a,b)=>Number(b.place)-Number(a.place))[0]:undefined);
 return {stats:seriesInsights(editions),people:people.size,latest,winner,swill};
}
export function SeriesSummary({title,editions}:{title:string;editions:InsightEdition[]}){
 const {stats,people}=seriesOverview(editions);
 return <header className="series-hero"><div className="series-title-wrap"><p className="eyebrow">YOUR SERIES · YEAR AFTER YEAR</p><h1>{title}</h1><p>Every bottle, every result, every story. One home for your table’s history.</p></div><dl className="series-summary-stats"><div><dt>Number of years</dt><dd>{stats.years}</dd></div><div><dt>Bottles tasted</dt><dd>{stats.bottles}</dd></div><div><dt>Tasters over the Years</dt><dd>{people}</dd></div></dl></header>;
}
export function LatestSeriesHonors({editions,winnerAward,swillAward,seriesId}:{editions:InsightEdition[];winnerAward:string;swillAward:string;seriesId?:string}){
 const {latest,winner,swill}=seriesOverview(editions);
 const honor=(row:InsightEntry|undefined,kind:'winner'|'swill',label:string)=>row?<article className={`series-honor series-honor-${kind}`}><AwardIcon kind={kind} seriesId={seriesId} variant="detailed"/><div>{!seriesAwardArtwork(kind,seriesId)&&<p className="eyebrow">{label}</p>}<h3>{row.name}</h3><p>{row.bottle||'Bottle not recorded'}{row.proof?` · ${row.proof} proof`:''}</p></div></article>:null;
 return <section className="series-card" id="series-honors"><p className="eyebrow">{latest?`THE LAST VERDICT · ${latest.year}`:'THE NEXT CHAPTER'}</p><h2>Latest honors</h2>{latest?<>{honor(winner,'winner',winnerAward)}{honor(swill,'swill',swillAward)}{!winner&&!swill&&<p>No awards have been recorded for this edition yet.</p>}<a className="series-text-link" href="#series-years">Explore every year →</a></>:<p>Your first revealed results will take their place here. Until then, the next champion is still a mystery.</p>}</section>;
}
export function YearHonors({entries,winnerAward,swillAward,seriesId}:{entries:InsightEntry[];winnerAward:string;swillAward:string;seriesId?:string}){
 const {winner,swill}=seriesOverview([{year:0,revealed:true,entries}]);
 return <div className="series-year-honors">{[{row:winner,kind:'winner' as const,label:winnerAward},{row:swill,kind:'swill' as const,label:swillAward}].flatMap(({row,kind,label})=>row?[<div key={kind}><AwardIcon kind={kind} seriesId={seriesId} variant="detailed"/><p>{!seriesAwardArtwork(kind,seriesId)&&<span>{label}</span>}<strong>{row.name}</strong><small>{row.bottle||'Bottle not recorded'}</small></p></div>]:[])}</div>;
}
