export type ComparisonEntry = {rank:number;score:number;anotherRound?:boolean};
export function comparisonRank(entry: ComparisonEntry, entries: Record<number,ComparisonEntry>, decisions: boolean) {
  if (!decisions) return entry.rank;
  return 1 + Object.values(entries).filter(other => other.score > entry.score + 1e-9).length;
}
