import ResultPerson from "./ResultPerson";
import {paceHighlights,type TasterPace as Pace} from '@/lib/taster-pace';
import {duration} from '@/lib/round-timing';
export default function TasterPace({rows,people={}}:{rows?:Pace[];people?:Record<string,{name:string;fullName?:string;avatarUrl?:string|null}>}){
 if(!rows?.length)return null;
 const {fastest,slowest}=paceHighlights(rows);
 const person=(r:Pace)=>({...people[r.participantId],name:people[r.participantId]?.fullName??r.name});
 return <section className="panel taster-pace"><p className="eyebrow">THE PACE OF THE POUR</p><h3>Who kept the table waiting?</h3>
 <div className="pace-highlights">{[{label:'Fastest',rows:fastest},{label:'Slowest',rows:slowest}].filter(x=>x.rows.length).map(x=><div key={x.label}><small>{x.label}{x.rows.length>1?' · tie':''}</small><div className="pace-people">{x.rows.map(r=><ResultPerson key={r.participantId} {...person(r)}/>)}</div><span>{duration(x.rows[0].averageSeconds)} average per round</span></div>)}</div>
 <p className="fine">Round opening to first valid submission, including tasting and discussion. Edits do not restart the timer. Ice Breaker and tie-breaks excluded. Only fully timed participants qualify for fastest/slowest.</p>
 <details><summary>Everyone’s times by round</summary><div className="table-scroll"><table><thead><tr><th>Taster</th><th>Average / round</th><th>Rounds timed</th><th>Round details</th></tr></thead><tbody>{rows.map(r=><tr key={r.participantId}><th scope="row"><ResultPerson {...person(r)}/></th><td>{duration(r.averageSeconds)}</td><td>{r.rounds.length}/{r.expectedRounds}{!r.complete?' · incomplete':''}</td><td>{r.rounds.map((g,i)=><div key={i}>{g.name} · {g.pours} pours · {duration(g.seconds)}</div>)}</td></tr>)}</tbody></table></div></details>
 </section>;
}
