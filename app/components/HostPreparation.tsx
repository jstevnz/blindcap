import ReplacementPours from "./ReplacementPours";
import WithdrawnPours from "./WithdrawnPours";
import type {Snapshot} from '@/lib/engine';
export default function HostPreparation({event}:{event:Snapshot}){
 if(!event.admin||event.phase!=='setup'||!event.groups.length||event.groups.some(g=>g.status!=='waiting'))return null;
 return <section className="panel host-preparation"><p className="eyebrow">HOST ONLY · READY TO PREPARE</p><h2>Your pour sheets are ready</h2><p>All bottle details are in. You can prepare these pours before guests arrive. Round 1 cup assignments are saved and will stay the same when the event starts. Keep this screen and bottle labels hidden from tasters.</p>
 <WithdrawnPours removed={event.withdrawnPours}/>
 <ReplacementPours event={event}/>
 <details open><summary>Round 1 pour sheet</summary><p>Use equal pours and the same numbered cups for every taster. Review any last-minute bottle changes here before serving.</p>{event.groups.map(g=><ol key={g.id}>{g.pourGuide?.map(r=><li key={r.cup}><strong>Cup {r.cup}</strong> · {r.name} · {r.owner}</li>)}</ol>)}</details>
 {event.icebreaker&&<details open><summary>Ice Breaker pour sheet</summary><p>Use a separate set of cups numbered 1–3. Give every taster the same assignments and equal pours. Keep the challenge a surprise until you start it.</p><ol>{event.icebreaker.pourGuide?.map(r=><li key={r.cup}><strong>Cup {r.cup}</strong> · {r.cola}</li>)}</ol></details>}
 {event.cupNumbering==="round"&&<p className="fine">Each later round gets a fresh randomized pour sheet numbered from 1. Do not reuse Round 1’s assignments. Scores remain tied to the bourbon.</p>}
 <p className="fine">Preparing pours does not start voting. When everyone is ready, choose Start Event above or below, then use the host controls to begin the Ice Breaker or Round 1.</p></section>;
}
