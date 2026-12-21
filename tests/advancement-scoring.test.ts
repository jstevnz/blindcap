import test from "node:test";
import assert from "node:assert/strict";
import { createEvent, applyCommand, metrics, results, snapshot, type Event, type Group, type Entry } from "../lib/engine";
import { tournamentPlan, championshipLabel, competitionBand, competitionScore } from "../lib/tournament";

const host = { id: "host", email: "host@example.com" };
function setup(count: number, fixed = false) {
  let event = createEvent(host.id, `New format ${count}`, count);
  event.scoringVersion = 2;
  if (fixed) event.cupNumbering = "fixed";
  event = applyCommand(event, host, {
    type: "setup",
    participants: Array.from({ length: count }, (_, i) => ({ name: `Person ${i}`, email: `person${i}@example.com` })),
    bottles: Array.from({ length: count }, (_, i) => ({ name: `Secret bottle ${i}`, ownerIndex: i })),
  });
  return applyCommand(event, host, { type: "start" });
}
function entriesFor(event: Event, group: Group, taster: number): Entry[] {
  const order = [...group.bottleIds].sort((a, b) => event.bottles.findIndex(x => x.id === a) - event.bottles.findIndex(x => x.id === b));
  if (group.stage === "final" && !group.runoffKey) order.reverse();
  return group.bottleIds.map(id => {
    const index = event.bottles.findIndex(x => x.id === id);
    return {
      bottleId: id,
      rank: group.stage === "opening" && !group.runoffKey ? 0 : order.indexOf(id) + 1,
      anotherRound: taster >= index,
      aroma: group.stage === "opening" ? 1 + index % 5 : 5,
      flavor: 3, smoothness: 3, enjoyment: 3,
    };
  });
}
function score(event: Event, group: Group) {
  event = applyCommand(event, host, { type: "open", groupId: group.id });
  for (let i = 0; i < event.participants.length; i++) {
    event = applyCommand(event, { id: `auth${i}`, email: event.participants[i].email }, {
      type: "ballot", groupId: group.id, entries: entriesFor(event, group, i),
    });
  }
  return applyCommand(event, host, { type: "close", groupId: group.id });
}

test("the new format gives every bottle an opening taste for every supported field", () => {
  for (let count = 2; count <= 16; count++) {
    const plan = tournamentPlan(count, 2);
    assert.deepEqual(plan.opening, [count]);
    assert.equal(plan.openingQualifiers, Math.max(2, Math.ceil(count / 2)));
    const event = setup(count);
    assert.equal(event.groups.length, 1);
    assert.equal(event.groups[0].bottleIds.length, count);
    assert.deepEqual(Object.values(event.groups[0].cupNumbers!).sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i + 1));
    assert.equal(event.groups[0].scoringVersion, 2);
  }
  assert.deepEqual(tournamentPlan(12, 2).semifinal, [6]);
  assert.equal(tournamentPlan(12, 2).final, 3);
  assert.deepEqual(tournamentPlan(16, 2).semifinal, [8]);
  assert.equal(tournamentPlan(16, 2).final, 4);
});

test("opening decisions can all be Another Round or all Pass with 1–5 profile scores", () => {
  let event = setup(3);
  const group = event.groups[0];
  event = applyCommand(event, host, { type: "open", groupId: group.id });
  const actor = { id: "person", email: event.participants[0].email };
  const entries = group.bottleIds.map(id => ({ bottleId: id, rank: 0, anotherRound: true, aroma: 5, flavor: 5, smoothness: 5, enjoyment: 5 }));
  assert.throws(() => applyCommand(event, actor, { type: "ballot", groupId: group.id, entries: entries.map(x => ({ ...x, aroma: 6 })) }), /1 to 5/);
  assert.throws(() => applyCommand(event, actor, { type: "ballot", groupId: group.id, entries: entries.map(x => ({ ...x, anotherRound: undefined })) }), /Another Round or Pass/);
  event = applyCommand(event, actor, { type: "ballot", groupId: group.id, entries });
  assert.equal(metrics(event.groups[0], group.bottleIds[0]).score, 100);
  event = applyCommand(event, actor, { type: "ballot", groupId: group.id, entries: entries.map(x => ({ ...x, anotherRound: false, aroma: 1, flavor: 1, smoothness: 1, enjoyment: 1 })) });
  assert.equal(metrics(event.groups[0], group.bottleIds[0]).score, 4);
});

test("all 2–16 formats finish with monotonic advancement totals, original profiles and unique places", () => {
  for (let count = 2; count <= 16; count++) {
    let event = setup(count);
    while (event.phase !== "complete") {
      for (const group of event.groups.filter(g => g.status === "waiting")) event = score(event, group);
      if (event.phase === "final") event = applyCommand(event, host, { type: "finish" });
      else event = applyCommand(event, host, { type: "advance" });
    }
    const standings = results(event);
    assert.deepEqual(standings.map(r => r.place), Array.from({ length: count }, (_, i) => i + 1));
    assert.ok(standings.every(r => Math.abs(r.score - competitionScore(r.roundScore!, r.scoreBand!)) < 1e-8));
    assert.ok(standings.every((r, i) => !i || standings[i - 1].score >= r.score));
    assert.equal(standings[0].tier, "final");
    const final = event.groups.find(g => g.stage === "final" && !g.runoffKey)!;
    assert.equal(standings[0].bottleId, [...final.bottleIds].sort((a, b) => event.bottles.findIndex(x => x.id === b) - event.bottles.findIndex(x => x.id === a))[0]);
    for (const group of event.groups.filter(g => g.stage !== "opening")) {
      for (const ballot of group.ballots) {
        const opening = event.groups[0].ballots.find(b => b.participantId === ballot.participantId)!;
        for (const entry of ballot.entries) assert.equal(entry.aroma, opening.entries.find(x => x.bottleId === entry.bottleId)!.aroma);
      }
    }
    assert.deepEqual(standings[0].scoreBand, count > 4 ? [67,100] : [50,100]);
    assert.ok(standings.every(r => r.score >= 0 && r.score <= 100));
    if (count > 2) assert.equal(standings.at(-1)!.tier, "opening");
    const r1 = event.groups[0];
    event = applyCommand(event, host, { type: "share-flight", groupId: r1.id });
    const blind = snapshot(event, { id: "person", email: event.participants[0].email });
    assert.equal(blind.results, null);
    assert.ok(blind.groups[0].recap!.cups.every(cup => !cup.bottle && !cup.owner));
    assert.ok(blind.groups[0].recap!.cups.every(cup => cup.anotherRounds + cup.passes === count));
    event = applyCommand(event, host, { type: "reveal" });
    const revealed = snapshot(event, { id: "person", email: event.participants[0].email });
    assert.equal(revealed.results!.length, count);
    assert.ok(revealed.groups.every(g => g.recap?.cups.every(cup => cup.bottle && cup.ownerParticipantId)));
  }
});

test("tied opening cutoffs and finishing places require blind runoffs", () => {
  let event = setup(5, true);
  const opening = event.groups[0];
  event = applyCommand(event, host, { type: "open", groupId: opening.id });
  for (const participant of event.participants) event = applyCommand(event, { id: participant.id, email: participant.email }, {
    type: "ballot", groupId: opening.id,
    entries: opening.bottleIds.map(bottleId => ({ bottleId, rank: 0, anotherRound: true, aroma: 3, flavor: 3, smoothness: 3, enjoyment: 3 })),
  });
  event = applyCommand(event, host, { type: "close", groupId: opening.id });
  event = applyCommand(event, host, { type: "advance" });
  assert.equal(event.phase, "opening");
  assert.ok(event.groups.some(g => g.runoffKey));
  assert.ok(event.groups.filter(g => g.runoffKey).every(g => g.bottleIds.every(id => g.cupNumbers![id] === opening.cupNumbers![id])));
  event = score(event, event.groups.find(g => g.runoffKey && g.status === "waiting")!);
  event = applyCommand(event, host, { type: "advance" });
  assert.equal(event.phase, "semifinal");
  event = score(event, event.groups.find(g => g.stage === "semifinal")!);
  event = applyCommand(event, host, { type: "advance" });
  event = score(event, event.groups.find(g => g.stage === "final")!);
  event = applyCommand(event, host, { type: "finish" });
  assert.equal(event.phase, "final");
  const runoff = event.groups.find(g => g.runoffKey?.startsWith("placement:") && g.status === "waiting")!;
  assert.ok(runoff);
  event = score(event, runoff);
  event = applyCommand(event, host, { type: "finish" });
  assert.equal(event.phase, "complete");
  assert.deepEqual(results(event).map(r => r.place), [1, 2, 3, 4, 5]);
});

test("championship choices keep their first and last labels for every final size", () => {
  for (let count = 2; count <= 4; count++) {
    assert.equal(championshipLabel(1, count), "Promoted and Laid");
    assert.equal(championshipLabel(count, count), "Long Day Solid Pour");
  }
  assert.equal(championshipLabel(2, 3), "Pre-Vacation Cheers");
});

test("new workflow ballots stay anonymous and ranking rounds reject duplicate ranks", () => {
  let event = setup(6);
  event.workflowVersion = 2;
  // This scoring fixture represents bottles already physically received.
  event.participants.forEach(p=>p.bottleDroppedOffAt='2026-12-01T00:00:00Z');
  const opening = event.groups[0];
  event = applyCommand(event, host, { type: "open", groupId: opening.id });
  for (let i = 0; i < event.participants.length; i++) {
    const actor = { id: `auth${i}`, email: `hidden${i}@example.com`, guestParticipantId: event.participants[i].id };
    const view = snapshot(event, actor);
    const flight = view.groups[0];
    assert.ok(flight.bottleIds.every(id => !event.bottles.some(b => b.id === id)));
    event = applyCommand(event, actor, { type: "ballot", groupId: opening.id, entries: entriesFor(event, opening, i).map(entry => ({ ...entry, bottleId: opening.publicIds![entry.bottleId] })) });
  }
  event = applyCommand(event, host, { type: "close", groupId: opening.id });
  event = applyCommand(event, host, { type: "share-flight", groupId: opening.id });
  const actor = { id: "auth0", email: "hidden0@example.com", guestParticipantId: event.participants[0].id };
  const blind = snapshot(event, actor);
  const serialized = JSON.stringify(blind);
  for (const bottle of event.bottles.slice(1)) {
    assert.ok(!serialized.includes(bottle.name));
    assert.ok(!serialized.includes(bottle.id));
  }
  assert.equal(blind.groups[0].recap!.rankings.length, 6);
  assert.ok(blind.groups[0].recap!.rankings.every(ballot => Object.values(ballot.entries).every(entry => typeof entry.anotherRound === "boolean")));
  event = applyCommand(event, host, { type: "advance" });
  const next = event.groups.find(g => g.stage === "semifinal")!;
  event = applyCommand(event, host, { type: "open", groupId: next.id });
  const entries = entriesFor(event, next, 0).map(entry => ({ ...entry, bottleId: next.publicIds![entry.bottleId], rank: 1 }));
  assert.throws(() => applyCommand(event, actor, { type: "ballot", groupId: next.id, entries }), /rank must be unique/);
});


test("fixed Cup numbers stay with their bottles across every supported tournament", () => {
  for (let count = 2; count <= 16; count++) {
    let event = setup(count, true);
    const original = structuredClone(event.groups[0].cupNumbers!);
    while (event.phase !== "complete") {
      for (const group of event.groups.filter(g => g.status === "waiting")) event = score(event, group);
      event = applyCommand(event, host, { type: event.phase === "final" ? "finish" : "advance" });
      for (const group of event.groups) for (const id of group.bottleIds) assert.equal(group.cupNumbers![id], original[id]);
    }
    const standings = results(event);
    for (const row of standings) {
      assert.equal(row.cupNumber, original[row.bottleId]);
      assert.ok(Object.values(row.cups!).every(cup => cup === original[row.bottleId]));
    }
    event = applyCommand(event, host, { type: "reveal" });
    const view = snapshot(event, host);
    assert.equal(view.cupNumbering, "fixed");
    for (const bottle of view.bottles) assert.equal(bottle.number, original[bottle.id]);
    for (const group of view.groups) {
      for (const cup of group.recap!.cups) {
        const bottle = event.bottles.find(b => b.name === cup.bottle)!;
        assert.equal(cup.cup, original[bottle.id]);
      }
    }
  }
});

test("older round assignments remain recorded independently in final results", () => {
  let event = setup(6);
  const opening = structuredClone(event.groups[0]);
  event = score(event, event.groups[0]);
  event = applyCommand(event, host, { type: "advance" });
  assert.deepEqual(event.groups[0].cupNumbers, opening.cupNumbers);
  while (event.phase !== "complete") {
    for (const group of event.groups.filter(g => g.status === "waiting")) event = score(event, group);
    event = applyCommand(event, host, { type: event.phase === "final" ? "finish" : "advance" });
  }
  for (const result of results(event)) {
    assert.equal(result.cupNumber, undefined);
    for (const group of event.groups.filter(g => !g.runoffKey && g.bottleIds.includes(result.bottleId))) assert.equal(result.cups![group.stage], group.cupNumbers![result.bottleId]);
  }
});

 test("competition bands strictly separate stages even at extreme tasting scores", () => {
  for (const hasRanking of [false, true]) {
    const stages = hasRanking ? ["opening", "semifinal", "final"] as const : ["opening", "final"] as const;
    for (let i=1;i<stages.length;i++) assert.ok(competitionScore(100, competitionBand(stages[i-1],hasRanking)) < competitionScore(0,competitionBand(stages[i],hasRanking)));
  }
  assert.equal(competitionScore(90,[67,100]),96.7);
  assert.equal(competitionScore(0,[0,100]),0);
  assert.equal(competitionScore(100,[0,100]),100);
});
