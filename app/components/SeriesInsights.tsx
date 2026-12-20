import SeriesRoundTimings from "./SeriesRoundTimings";
import {seriesInsights,type InsightEdition} from "@/lib/series-insights";
const value=(n:number|null)=>n===null?'—':n.toFixed(1);
export default function SeriesInsights({editions,seriesName}:{editions:InsightEdition[];seriesName:string}){
 const stats=seriesInsights(editions);if(!stats.bottles)return null;
 const bestBand=[...stats.bands].filter(b=>b.ranked>=3&&b.finish!==null).sort((a,b)=>b.finish!-a.finish!)[0];
 return <section className="panel series-insights"><p className="eyebrow">{stats.yearsLabel} · {stats.years} editions · {stats.bottles} bottles</p><h2>Historical {seriesName} Stats</h2><p>A look at what finishes well when the labels are hidden.</p>
  <div className="series-insight-cards">
   <article><span>Average winning proof</span><strong>{value(stats.winnerProof)}</strong><small>{stats.winnerProofCount} winners with proof recorded</small></article>
   <article><span>Average top-three proof</span><strong>{value(stats.podiumProof)}</strong><small>Compared with {value(stats.overallProof)} across all submitted bottles</small></article>
   {stats.mostSubmitted&&<article><span>Most submitted distiller</span><strong>{stats.mostSubmitted.name}</strong><small>{stats.mostSubmitted.count} bottles · {stats.mostSubmitted.wins} wins</small></article>}
   {stats.mostSuccessful&&<article><span>Strongest average finish distiller</span><strong>{stats.mostSuccessful.name}</strong><small>{value(stats.mostSuccessful.finish)}% of the field beaten · {stats.mostSuccessful.ranked} ranked bottles · minimum 3</small></article>}
  </div>
  <h3>Does proof make a difference?</h3>
  {bestBand&&<p><strong>{bestBand.label} proof</strong> has the strongest average finish among proof ranges with at least three ranked bottles: {value(bestBand.finish)}% of the field beaten. This describes these tastings; it doesn’t establish that higher or lower proof causes a better result.</p>}
  <div className="table-scroll"><table><thead><tr><th>Proof range</th><th>Bottles</th><th>Wins</th><th>Average field beaten</th></tr></thead><tbody>{stats.bands.filter(b=>b.count).map(b=><tr key={b.label}><th>{b.label}</th><td>{b.count}</td><td>{b.wins}</td><td>{value(b.finish)}{b.finish!==null?'%':''}</td></tr>)}</tbody></table></div>
  <details><summary>Explore all {stats.distilleries.length} distilleries & producers</summary><p className="fine">Ordered by submissions. “Strongest average finish” requires at least three ranked bottles, so a single great bottle doesn’t take the title.</p>
  <div className="table-scroll"><table><thead><tr><th>Distillery / producer</th><th>Submitted</th><th>Wins</th><th>Top-three finishes</th><th>Average field beaten</th></tr></thead><tbody>{stats.distilleries.map(d=><tr key={d.name}><th>{d.name}</th><td>{d.count}</td><td>{d.wins}</td><td>{d.podiums}</td><td>{value(d.finish)}{d.finish!==null?'%':''}</td></tr>)}</tbody></table></div></details>
  {stats.consistent&&<p className="series-consistency"><strong>Consistently strong picks: {stats.consistent.name}.</strong> Their {stats.consistent.finish.length} ranked bottles beat an average of {stats.consistent.average.toFixed(1)}% of the field. {stats.consistent.wins} Tumbler wins. Minimum three appearances.</p>}
  <SeriesRoundTimings editions={editions}/>
  <details><summary>How to read these stats</summary><p>First place beats 100% of the other bottles; last place beats 0%. Each bottle’s placement is adjusted for that year’s field size, then averaged. These are finish comparisons, not tasting scores. Winning and top-three proof averages use the recorded proof, with equal weight per bottle.</p><p>Only revealed results and recorded historical years are included. Missing proof, producer, or placement is left out of the relevant calculation. Producer spelling variants are grouped; Angel’s Envy and Louisville Distilling Company are grouped together. Sourced brands such as Penelope and Nashville Barrel Company remain separate, even when both source from MGP. This is a producer comparison, not a claim about where every bottle was distilled. Rye and wheat whiskey entries are included where they were submitted.</p><p>{stats.proofCount} of {stats.bottles} bottles have recorded proof; {stats.ranked} have usable final placements. Historical proofs and results are used as entered. Proof and producer can suggest patterns, but do not identify specific flavor preferences.</p></details>
 </section>;
}
