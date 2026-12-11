import { eventRounds } from "@/lib/rounds";
import type { Snapshot } from "@/lib/engine";
export default function EventSteps({plan, modern=true, icebreaker=false}:{plan:Snapshot["plan"];modern?:boolean;icebreaker?:boolean}) {
  const rounds=eventRounds({plan});
  return <ol className="event-step-guide">{icebreaker && <li><strong>Icebreaker · Three blind colas</strong><p>The same tasters match three cups to Coca-Cola, Pepsi and RC Cola. The host reveals the correct answers and everyone’s guesses, then continues to the bourbon pour sheet and starts Round 1. Icebreaker points do not affect bourbon awards.</p></li>}{rounds.map(round=>{
    const count=round.id==="opening" ? plan.opening.reduce((a,b)=>a+b,0) : round.id==="semifinal" ? plan.semifinal.reduce((a,b)=>a+b,0) : plan.final;
    return <li key={round.id}><strong>{round.title} · {count} bottles</strong><p>{!modern ? "Rank the pours in each group and rate the four profile attributes from 1–10, using this event’s original rules." : round.id==="opening" ? "Everyone samples every bottle. Rate the four profile attributes from 1–5, then choose Another Round or Pass." : "Rank every remaining pour once, favorite first. Original profile ratings carry forward."}</p><p className="fine">When the host closes this round, compare everyone’s choices in the blind Cup # chart. The host then prepares and starts the next step.</p></li>;
  })}<li><strong>The Reveal</strong><p>After the Final Champions Pour and any tie-breaks, the host reviews the private final standings and clicks Reveal. The Reveal menu changes from yellow waiting to a green check. Open it to see bottle names, owners, final rankings, and awards.</p></li></ol>;
}
