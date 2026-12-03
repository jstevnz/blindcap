export type Stage = "opening" | "semifinal" | "final";
export function validCount(n: number) {
  return Number.isInteger(n) && n >= 2 && n <= 16;
}
export function tournamentPlan(n: number, scoringVersion?: number) {
  if (!validCount(n))
    throw new Error("Choose a whole number of tasters from 2 to 16.");
  if (scoringVersion === 2) {
    const qualifiers = Math.max(2, Math.ceil(n / 2));
    const semifinal = n > 4 ? [qualifiers] : [];
    return {
      opening: [n],
      semifinal,
      final: semifinal.length ? Math.max(2, Math.ceil(qualifiers / 2)) : 2,
      openingQualifiers: qualifiers,
      weights: { opening: 0, semifinal: 0, final: 1 },
    };
  }
  const groupCount = n <= 4 ? 0 : n === 5 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : 4;
  const opening = Array.from(
    { length: groupCount },
    (_, i) => Math.floor(n / groupCount) + (i < n % groupCount ? 1 : 0),
  );
  const semifinal = groupCount >= 3 ? [groupCount, groupCount] : [];
  const final = n <= 4 ? n : 4;
  const weights = semifinal.length
    ? { opening: 0.2, semifinal: 0.3, final: 0.5 }
    : opening.length
      ? { opening: 2 / 7, semifinal: 0, final: 5 / 7 }
      : { opening: 0, semifinal: 0, final: 1 };
  return {
    opening,
    semifinal,
    final,
    openingQualifiers: n === 5 ? 4 : 2,
    weights,
  };
}

export function championshipLabel(rank: number, count: number) {
  if (rank === 1) return "Promoted and Laid";
  if (rank === count) return "Long Day Solid Pour";
  return ["Pre-Vacation Cheers", "Friday Night Favorite", "Good Company Pour"][rank - 2] ?? "Worth Breaking Out";
}

export function competitionBand(stage: Stage, hasRankingRound: boolean, hasOpeningRound = true): [number, number] {
  if (!hasOpeningRound) return [0, 100];
  if (hasRankingRound) return stage === "opening" ? [0, 33] : stage === "semifinal" ? [34, 66] : [67, 100];
  return stage === "final" ? [50, 100] : [0, 49];
}

export function competitionScore(roundScore: number, band: [number, number]) {
  return band[0] + (band[1] - band[0]) * Math.max(0, Math.min(100, roundScore)) / 100;
}
