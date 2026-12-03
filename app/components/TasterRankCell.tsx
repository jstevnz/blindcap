import { comparisonRank, type ComparisonEntry } from "@/lib/round-comparison";
export default function TasterRankCell({entry,entries,decisions,roundLabel}:{entry?:ComparisonEntry;entries:Record<number,ComparisonEntry>;decisions:boolean;roundLabel?:string}) {
  if(!entry)return <td>—</td>;
  const rank=comparisonRank(entry,entries,decisions);
  return <td className={rank===1 ? "taster-first-choice" : undefined}>
    <strong className="comparison-rank">#{rank}{rank===1 && <span aria-hidden="true"> ★</span>}</strong>
    <small>{entry.score.toFixed(2)} / 100</small>
    {decisions && <small>{entry.anotherRound ? "Another Round" : "Pass"} · score order</small>}
    {roundLabel && <small>{roundLabel}</small>}
  </td>;
}
