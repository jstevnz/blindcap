import TasterPace from "./TasterPace";
import {eventElapsedSeconds,type EventTiming} from "@/lib/event-timing";
import {duration,type RecordedRoundTiming} from '@/lib/round-timing';
export default function SeriesRoundTimings({editions,hideYear=false}:{editions:{year:number;revealed:boolean;tasterPace?:import("@/lib/taster-pace").TasterPace[];timings?:RecordedRoundTiming[];eventTiming?:EventTiming|null}[];hideYear?:boolean}){
 const rows=editions.filter(e=>e.revealed).flatMap(e=>(e.timings??[]).map(r=>({...r,year:e.year})));
 const totals=editions.filter(e=>e.revealed&&e.eventTiming?.endedAt!==null&&e.eventTiming).map(e=>({year:e.year,seconds:eventElapsedSeconds(e.eventTiming!,e.eventTiming!.endedAt!)})).sort((a,b)=>b.year-a.year);
 const stages=new Map<string,{name:string;seconds:number[]}>();for(const r of rows){if(r.runoff||!r.timing.completedAt)continue;const row=stages.get(r.stage)??{name:r.name,seconds:[]};row.seconds.push((r.timing.completedAt-r.timing.openedAt)/1000);stages.set(r.stage,row);}
 return <details className="round-timing-history"><summary>{hideYear?'Event & round timings':'Event & round timing through the years'}</summary>
 {editions.filter(e=>e.revealed&&e.tasterPace?.length).sort((a,b)=>b.year-a.year).map(e=><div key={e.year}>{!hideYear&&<h3>{e.year}</h3>}<TasterPace rows={e.tasterPace}/></div>)}
 {totals.length>0&&<><h3>Overall event time · Start to Reveal</h3>{!hideYear&&<p>Average: {duration(totals.reduce((sum,t)=>sum+t.seconds,0)/totals.length)} across {totals.length} timed {totals.length===1?'event':'events'}.</p>}<div className="table-scroll"><table><thead><tr>{!hideYear&&<th>Year</th>}<th>Total event time</th></tr></thead><tbody>{totals.map(t=><tr key={t.year}>{!hideYear&&<td>{t.year}</td>}<td>{duration(t.seconds)}</td></tr>)}</tbody></table></div><p className="fine">Includes the Ice Breaker, all rounds, breaks and the wait for The Reveal. Only events with recorded start and reveal times are included.</p></>}
 {!rows.length?<p>No round timing has been recorded yet. Timers begin with future rounds; past results are not estimated.</p>:<>
 {!hideYear&&<p>{[...stages.values()].map(r=>`${r.name}: ${duration(r.seconds.reduce((a,b)=>a+b,0)/r.seconds.length)} average group completion (${r.seconds.length} rounds)`).join(' · ')}</p>}
 <div className="table-scroll"><table><thead><tr>{!hideYear&&<th>Year</th>}<th>Round</th><th>Pours</th><th>Tasters timed</th><th>Average first submission</th><th>Whole group finished</th></tr></thead><tbody>{rows.sort((a,b)=>b.year-a.year).map((r,i)=><tr key={`${r.year}:${i}`}>{!hideYear&&<td>{r.year}</td>}<th>{r.name}{r.runoff?' · Tie-break':''}</th><td>{r.pours}</td><td>{r.timing.timedCount}/{r.timing.expected}</td><td>{duration(r.timing.averageSeconds)}</td><td>{duration(r.timing.completedAt?(r.timing.completedAt-r.timing.openedAt)/1000:null)}</td></tr>)}</tbody></table></div>
 <p className="fine">Starts when the host opens scoring. Uses first successful submissions; edits and the host’s delay before closing don’t increase completion time. Tie-breaks are listed separately and excluded from typical-round averages. Different pour counts affect duration, so compare similar-sized rounds.</p>
 </>}
 </details>;
}
