import AwardIcon from "./AwardIcon";
import FinalScore from "./FinalScore";
import ResultPerson from "./ResultPerson";
import type { Result } from "@/lib/engine";
export default function Awards({
  results,
  owner,
  label,
  winnerAward = "Yorktown Tumbler",
  swillAward = "Swill Award",
}: {
  winnerAward?: string;
  swillAward?: string;
  results: Result[];
  owner?: (id: string) => { name: string; avatarUrl?: string | null; fullName?:string } | undefined;
  label: (id: string) => string;
}) {
  const winner = results[0],
    loser = results.at(-1);
  if (!winner || !loser) return null;
  const winnerOwner = owner?.(winner.bottleId);
  const loserOwner = owner?.(loser.bottleId);
  return (
    <div className="award-grid">
      <section className="award winner">
        <p className="eyebrow">THE CHAMPION</p>
        <span className="award-mark"><AwardIcon kind="winner" /></span>
        <p className="award-title">{winnerAward}</p>
        <h2>{label(winner.bottleId)}</h2>
        {winnerOwner && <ResultPerson {...winnerOwner} name={winnerOwner.fullName ?? winnerOwner.name} />}
        <p>First place</p><FinalScore result={winner} modern={!!winner.scoreBand} />
      </section>
      <section className="award swill">
        <p className="eyebrow">LAST PLACE</p>
        <span className="award-mark"><AwardIcon kind="swill" /></span>
        <p className="award-title">{swillAward}</p>
        <h2>{label(loser.bottleId)}</h2>
        {loserOwner && <ResultPerson {...loserOwner} name={loserOwner.fullName ?? loserOwner.name} />}
        <p>A bottle to remember. For other reasons.</p>
      </section>
    </div>
  );
}
