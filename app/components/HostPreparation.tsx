import type {Snapshot} from '@/lib/engine';
export default function HostPreparation({event}:{event:Snapshot}){
 if(!event.admin||event.phase!=='setup'||!event.groups.length||event.groups.some(g=>g.status!=='waiting'))return null;
 return <section className="panel host-preparation" id="host-pour-sheets"><p className="eyebrow">HOST ONLY · READY TO PREPARE</p><h2>Your pour sheets are ready</h2><p>All bottle details are in. You can prepare these pours before guests arrive. Cup assignments are saved and will stay the same when the event starts. Keep this screen and bottle labels hidden from tasters.</p>
 {event.rosterChange&&<p className="notice">Roster updated: {event.tasterCount} tasters / bottles planned. Remaining bottles keep their Cup #, so numbers may have gaps. Set aside withdrawn pours and use this current sheet before serving.</p>}
 <details open><summary>Round 1 pour sheet</summary><p>Use equal pours and the same numbered cups for every taster. Review any last-minute bottle changes here before serving.</p>{event.groups.map(g=><ol key={g.id}>{g.pourGuide?.map(r=><li key={r.cup}><strong>Cup {r.cup}</strong> · {r.name} · {r.owner}</li>)}</ol>)}</details>
 {event.icebreaker&&<details open><summary>Ice Breaker pour sheet</summary><p>Use a separate set of cups numbered 1–3. Give every taster the same assignments and equal pours. Keep the challenge a surprise until you start it.</p><ol>{event.icebreaker.pourGuide?.map(r=><li key={r.cup}><strong>Cup {r.cup}</strong> · {r.cola}</li>)}</ol></details>}
 <p className="fine">Preparing pours does not start voting. When everyone is ready, continue to event start below, then use the host controls to begin the Ice Breaker or Round 1.</p></section>;
}
