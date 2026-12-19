import LoadingLink from './LoadingLink';
import {tasteProfile,type TasteHistory} from '@/lib/taste-profile';
export default function PersonalTasteProfile({events,loading}:{events:TasteHistory[]|null;loading:boolean}){
 const stats=tasteProfile(events??[]),bottle=stats.bottles[0],producer=stats.producers[0];
 return <section className="portal-card personal-taste-profile"><div className="portal-card-heading"><h2>Your taste profile</h2><LoadingLink href="/events/history">Full history →</LoadingLink></div>
 {loading?<p>Loading your taste profile…</p>:events===null?<p>Your taste profile couldn’t be loaded. Refresh to try again.</p>:!stats.tastings?<p>Your personal preferences will appear after you rank a championship round and the host reveals the event. Historical group results stay in your history and awards.</p>:<>
 <p>{stats.tastings} revealed {stats.tastings===1?'tasting':'tastings'} · {stats.tastings<3?'Your profile is just getting started.':'Built from your own championship rankings.'}</p>
 <dl className="personal-taste-stats"><div><dt>Preferred ABV</dt><dd>{stats.abv===null?'Not recorded':`${stats.abv.toFixed(1)}%`}</dd>{stats.abv!==null&&<small>{(stats.abv*2).toFixed(1)} proof · rank-weighted average</small>}</div>
 <div><dt>Current favorite bottle</dt><dd>{bottle?.name??'Not recorded'}</dd>{bottle&&<small>{bottle.firsts} first {bottle.firsts===1?'choice':'choices'} · {bottle.appearances} championship {bottle.appearances===1?'appearance':'appearances'}</small>}</div>
 <div><dt>Preferred distillery / producer</dt><dd>{producer?.name??'Not recorded'}</dd>{producer&&<small>{producer.firsts} first {producer.firsts===1?'choice':'choices'} · {producer.appearances} ranked {producer.appearances===1?'bottle':'bottles'}</small>}</div></dl>
 <details><summary>About your profile</summary><p>Only your own submitted championship rankings from revealed events count. Higher-ranked pours carry more weight in your preferred ABV; last place carries zero weight. Each event with usable proof contributes equally. Proof is divided by two to calculate ABV. {stats.proofEvents} of your {stats.tastings} tastings have usable proof for this average.</p><p>Favorite bottles and producers are ordered by average personal ranking, adjusted for the number of finalists. First-choice counts and appearances help resolve ties. These are emerging preferences, not flavor predictions. Different labels and bottle names stay separate; producer naming variants are grouped. Historical group placements and the bottle you brought don’t determine your preferences.</p></details>
 </>}
 </section>;
}
