import test from "node:test";
import assert from "node:assert/strict";
import { eventRounds, roundTitle } from "../lib/rounds";
import { tournamentPlan } from "../lib/tournament";

test("round numbering follows every supported modern event format", () => {
  for (let count = 2; count <= 16; count++) {
    const event = { plan: tournamentPlan(count, 2) };
    const rounds = eventRounds(event);
    const total = count <= 4 ? 2 : 3;
    assert.equal(rounds.length, total);
    assert.deepEqual(rounds.map(round => round.number), Array.from({ length: total }, (_, i) => i + 1));
    assert.ok(rounds.every(round => round.total === total));
    assert.equal(rounds[0].label, `Round 1 of ${total}`);
    assert.equal(roundTitle(event, "final"), `Round ${total} of ${total} — Final Champions Pour`);
  }
});
test("older one-, two- and three-round plans keep accurate totals", () => {
  for (const [count, total] of [[2, 1], [5, 2], [12, 3]]) {
    const event = { plan: tournamentPlan(count) };
    assert.equal(eventRounds(event).length, total);
    assert.equal(roundTitle(event, "final"), `Round ${total} of ${total} — Final Champions Pour`);
  }
});
