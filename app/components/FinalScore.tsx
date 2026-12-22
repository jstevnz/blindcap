import type { Result } from "@/lib/engine";

export default function FinalScore({ result, modern }: { result: Result; modern: boolean }) {
  return <details className="final-score-details">
    <summary aria-label={`Final score ${result.score.toFixed(2)} out of 100. How this score was calculated`}><strong>{result.score.toFixed(2)}</strong><span> / 100</span></summary>
    <div className="final-score-explanation">
      <strong>How this score was calculated</strong>
      {modern && result.scoreBand && result.roundScore !== undefined ? <>
        <p>Scoring band: {result.scoreBand.join("–")}.</p>
        <p>Last round tasting score: {result.roundScore.toFixed(2)} / 100, combining 80% decision or preference rank and 20% original profile ratings.</p>
        <p>{result.scoreBand[0]} + ({result.roundScore.toFixed(2)} ÷ 100 × {result.scoreBand[1] - result.scoreBand[0]}) = {result.score.toFixed(2)}.</p>
        <p>Advancement earns the band. The Final Champions Pour determines the winner. Calculations use full precision; values shown are rounded.</p>
      </> : <p>Placement follows the stage reached. The weighted score combines the rounds played using this event’s original rules.</p>}
      <ul>{(["opening", "semifinal", "contender", "final"] as const).filter(stage => result.stages[stage] !== undefined).map(stage => <li key={stage}>{stage === "opening" ? "Round 1" : stage === "semifinal" ? "Round 2" : stage === "contender" ? "Round 3" : `Round ${result.stages.contender !== undefined ? 4 : result.stages.semifinal !== undefined ? 3 : result.stages.opening !== undefined ? 2 : 1} · Final Champions Pour`}: {result.stages[stage]!.toFixed(2)} / 100{result.cups?.[stage] !== undefined ? ` · Cup ${result.cups[stage]}` : ""}</li>)}</ul>
    </div>
  </details>;
}
