import {distilleryLabel} from "./distilleries.ts";
import {tasterPace} from "./taster-pace.ts";
import {eventTiming} from "./event-timing.ts";
import {bottleEligible,eventDetails} from "./event-details.ts";
import {tastingHasStarted,type PreparationProgress} from "./preparation-progress.ts";
import {roundTiming} from "./round-timing.ts";
import {eventNames} from "./names.ts";
import { icebreakerCommand, icebreakerView, type IcebreakerState } from "./icebreaker.ts";
import {isBlindLocked} from "./blind-access.ts";
import {requireEventType,eventTypeFor,type EventType} from "./event-types.ts";
import { tournamentPlan, validCount, competitionBand, competitionScore } from "./tournament.ts";
import { randomInt, randomUUID } from "node:crypto";
export type Stage = "opening" | "semifinal" | "contender" | "final";
export type Participant = {
  bottleDroppedOffAt?: string;
  slot?: number;
  firstName?: string;
  lastName?: string;
  id: string;
  name: string;
  email: string;
  invitationEmail?: string;
  accountId?: string;
};
export type Bottle = {
  distilleryEntered?:string;
  bourbonConfirmed?:boolean;
  id: string;
  number: number;
  distillery?: string;
  proof?: number;
  name: string;
  ownerId: string;
};
export type Entry = {
  anotherRound?: boolean;
  bottleId: string;
  rank: number;
  aroma: number;
  flavor: number;
  smoothness: number;
  enjoyment: number;
};
export type Ballot = { participantId: string; submittedAt?:number; entries: Entry[] };
export type Group = {
  openedAt?:number;
  closedAt?:number;
  scoringVersion?: 2;
  decisionRound?:boolean;
  recapSharedAt?: number;
  cupNumbers?: Record<string,number>;
  publicIds?: Record<string,string>;
  id: string;
  name: string;
  stage: Stage;
  status: "waiting" | "open" | "closed";
  bottleIds: string[];
  ballots: Ballot[];
  runoffKey?: string;
};
export type Event = {
  startedAt?:number;
  revealedAt?:number;
  eventDetails?: import("./event-details.ts").EventDetails;
  preparedCupNumbers?: Record<string,number>;
  rosterChanges?: {at:string;actorId:string;mode:"remove"|"replace";previousCount:number;newCount:number;removed:{id:string;name:string;cup?:number}[]}[];
  createdBy?: string;
  hostInvitations?: {recipientId:string;invitedBy:string;createdAt:string;acceptedAt?:string}[];
  icebreaker?: IcebreakerState;
  cupNumbering?: "fixed" | "round";
  roundFormat?: "head-to-head" | "three-round";
  scoringVersion?: 2;
  workflowVersion?: 2;
  rosterInvited?: boolean;
  blindParticipantIds?: string[];
  blindUnlockedIds?: string[];
  blindAccessLog?: {actorId:string;action:"lock"|"unlock";at:string}[];
  eventType?: EventType;
  adminIds?: string[];
  id: string;
  title: string;
  tasterCount?: number;
  ownerId: string;
  revision: number;
  phase: "setup" | "opening" | "semifinal" | "contender" | "final" | "complete";
  revealed: boolean;
  participants: Participant[];
  bottles: Bottle[];
  groups: Group[];
  resolutions: Record<string, string[]>;
};
export type Actor = { id: string; email: string; guestParticipantId?: string };
export type Result = {
  cupNumber?: number;
  cups?: Partial<Record<Stage, number>>;
  roundScore?: number;
  scoreBand?: [number, number];
  profileScore?: number;
  bottleId: string;
  place: number;
  tier: Stage;
  score: number;
  preference: number;
  enjoyment: number;
  stages: Partial<Record<Stage, number>>;
};
const eps = 1e-8;
export function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function createEvent(
  ownerId: string,
  title: string,
  tasterCount = 12,
  eventType: unknown = "bourbon-tasting",
  details?: unknown,
): Event {
  const type=requireEventType(eventType);
  assert(
    validCount(tasterCount),
    "Choose a whole number of tasters from 2 to 16.",
  );
  assert(
    title.trim().length > 0 && title.length <= 100,
    "Enter an event name (up to 100 characters).",
  );
  return {
    id: randomUUID(),
    title: title.trim(),
    eventType:type,
    eventDetails:eventDetails(details),
    tasterCount,
    ownerId,
    revision: 0,
    phase: "setup",
    revealed: false,
    participants: [],
    bottles: [],
    groups: [],
    resolutions: {},
  };
}
export function member(e: Event, a: Actor) {
  return e.participants.find((p) =>
    a.guestParticipantId
      ? p.id === a.guestParticipantId
      : e.workflowVersion===2 ? false : !p.accountId && p.email.toLowerCase() === a.email.toLowerCase(),
  );
}
export function isEventAdmin(e: Event, a: Actor) {
  return !isBlindLocked(e,a.id) && (e.ownerId === a.id || !!e.adminIds?.includes(a.id) || !!e.blindUnlockedIds?.includes(a.id) || (e.phase === "complete" && e.revealed && e.createdBy === a.id));
}
export function canArrangeRoster(e:Event,a:Actor){
 return e.workflowVersion===2&&e.phase==="setup"&&isBlindLocked(e,a.id)&&(e.ownerId===a.id||e.createdBy===a.id)&&(e.ownerId!==a.id||!!e.adminIds?.some(id=>id!==a.id&&!isBlindLocked(e,id)));
}
export function authorized(e: Event, a: Actor) {
  return isEventAdmin(e,a) || canArrangeRoster(e,a) || !!member(e, a);
}
export function shuffle<T>(input: T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function group(stage: Stage, index: number, ids: string[], scoringVersion?: 2, fixedCups?: Record<string, number>, roundFormat?:"head-to-head"|"three-round"): Group {
  const order=shuffle(ids);
  return {
    scoringVersion,
    ...(roundFormat?{decisionRound:stage==="opening"||stage!=="final"&&ids.length!==3}:{}),
    cupNumbers:Object.fromEntries(order.map((id,i)=>[id,fixedCups?.[id] ?? i+1])),
    publicIds:Object.fromEntries(ids.map(id=>[id,randomUUID()])),
    id: randomUUID(),
    name: scoringVersion === 2 ? (stage === "opening" ? "Round 1 · All pours" : stage === "final" ? "Championship" : roundFormat ? `Round ${stage === "contender" ? 3 : 2} · ${ids.length===3 ? "Rank three" : "Another Round or Pass"}` : "Round 2 · Rank your favorites") : `${stage === "opening" ? "Opening" : stage === "semifinal" ? "Semifinal" : "Final"} ${index + 1}`,
    stage,
    status: "waiting",
    bottleIds: ids,
    ballots: [],
  };
}
export function isDecisionRound(g:Pick<Group,"stage"|"scoringVersion"|"runoffKey"|"decisionRound">){return g.scoringVersion===2&&!g.runoffKey&&(g.decisionRound??g.stage==="opening");}
function entryScore(entry: Entry, count: number, runoff: boolean, modern = false, opening = false) {
  if (modern && !runoff) {
    const preference = opening ? (entry.anotherRound ? 1 : 0) : (count - entry.rank) / (count - 1);
    return 80 * preference + entry.aroma + entry.flavor + entry.smoothness + entry.enjoyment;
  }
  const preference = (count - entry.rank) / (count - 1);
  return runoff
    ? 100 * preference
    : 80 * preference +
      (5 * (entry.aroma + entry.flavor + entry.smoothness + entry.enjoyment - 4)) / 9;
}
export function metrics(g: Group, id: string) {
  const n = g.bottleIds.length;
  assert(n >= 2, "A group needs two bottles.");
  const entries = g.ballots
    .map((b) => b.entries.find((x) => x.bottleId === id)!)
    .filter(Boolean);
  assert(entries.length > 0, "This group has no submitted scores.");
  const mean = (f: (x: Entry) => number) =>
    entries.reduce((s, x) => s + f(x), 0) / entries.length;
  return {
    bottleId: id,
    score: mean((entry) => entryScore(entry, n, !!g.runoffKey, g.scoringVersion === 2, isDecisionRound(g))),
    preference: mean((x) => isDecisionRound(g)
      ? (x.anotherRound ? 100 : 0) : (100 * (n - x.rank)) / (n - 1)),
    profileScore: mean((x) => g.scoringVersion === 2
      ? x.aroma + x.flavor + x.smoothness + x.enjoyment
      : (5 * (x.aroma + x.flavor + x.smoothness + x.enjoyment - 4)) / 9),
    ratings: Object.fromEntries((["aroma", "flavor", "smoothness", "enjoyment"] as const).map(k => [k, mean(x => x[k])])),
    enjoyment: mean((x) => (100 * (x.enjoyment - 1)) / (g.scoringVersion === 2 ? 4 : 9)),
  };
}
type Metric = {
  profileScore?: number;
  bottleId: string;
  score: number;
  preference: number;
  enjoyment: number;
};
export function compare(a: Metric, b: Metric) {
  for (const key of ["score", "preference", "enjoyment"] as const) {
    if (Math.abs(a[key] - b[key]) > eps) return b[key] - a[key];
  }
  return 0;
}
function ordered(e: Event, key: string, items: Metric[]) {
  return [...items].sort(
    (a, b) =>
      compare(a, b) || resolutionCompare(e, key, a.bottleId, b.bottleId),
  );
}
function resolutionCompare(e: Event, key: string, a: string, b: string) {
  const order = e.resolutions[key];
  return order?.includes(a) && order.includes(b)
    ? order.indexOf(a) - order.indexOf(b)
    : 0;
}
function ensureRunoff(e: Event, key: string, ids: string[], stage: Stage) {
  if (!e.groups.some((g) => g.runoffKey === key && g.status !== "closed")) {
    const g = group(stage, 0, ids, e.scoringVersion, e.cupNumbering === "fixed" ? normalGroups(e, "opening")[0]?.cupNumbers : e.cupNumbering === "round" ? normalGroups(e, stage).find(g=>ids.every(id=>g.bottleIds.includes(id)))?.cupNumbers : undefined);
    g.name = "Blind tie-break";
    g.runoffKey = key;
    e.groups.push(g);
  }
}
function normalGroups(e: Event, stage: Stage) {
  return e.groups.filter((g) => g.stage === stage && !g.runoffKey);
}
export function eventSize(e: Event) {
  return e.tasterCount ?? (e.participants.length || 12);
}
function placementTie(e: Event, a: string, b: string) {
  return (
    resolutionCompare(e, "award:top", a, b) ||
    resolutionCompare(e, "award:bottom", a, b) ||
    Object.keys(e.resolutions).filter(key => key.startsWith("placement:")).reduce((order, key) => order || resolutionCompare(e, key, a, b), 0)
  );
}
function advance(e: Event) {
  const plan = tournamentPlan(eventSize(e), e.scoringVersion,e.roundFormat);
  const stage = e.phase;
  assert(
    stage === "opening" || stage === "semifinal" || stage === "contender",
    "Only unfinished qualifying rounds advance.",
  );
  const gs = normalGroups(e, stage);
  assert(
    gs.length ===
      (stage === "opening" ? plan.opening.length : stage === "contender" ? plan.contender?.length??0 : plan.semifinal.length) &&
      gs.every((g) => g.status === "closed"),
    "Close every group in this stage first.",
  );
  const winners: string[][] = [];
  let pending = false;
  for (const g of gs) {
    const key = `advance:${g.id}`;
    const m = ordered(
      e,
      key,
      g.bottleIds.map((id) => metrics(g, id)),
    );
    const quota = stage === "opening" ? plan.openingQualifiers : e.scoringVersion === 2 ? stage === "semifinal" && plan.contender?.length ? plan.contender[0] : plan.final : 2;
    if (
      quota < m.length && compare(m[quota - 1], m[quota]) === 0 &&
      !resolutionCompare(e, key, m[quota - 1].bottleId, m[quota].bottleId)
    ) {
      const tied = m
        .filter((x) => compare(x, m[quota - 1]) === 0)
        .map((x) => x.bottleId);
      ensureRunoff(e, key, tied, stage);
      pending = true;
    } else winners.push(m.slice(0, quota).map((x) => x.bottleId));
  }
  if (pending) return;
  if (e.scoringVersion === 2) {
    const next = stage === "opening" && plan.semifinal.length ? "semifinal" : stage === "semifinal" && plan.contender?.length ? "contender" : "final";
    e.groups.push(group(next, 0, shuffle(winners.flat()), 2, e.cupNumbering === "fixed" ? normalGroups(e, "opening")[0]?.cupNumbers : undefined,e.roundFormat));
    e.phase = next;
  } else if (stage === "opening" && plan.semifinal.length) {
    // Each semifinal receives one qualifier from each opening group.
    const pairs = winners.map(shuffle);
    e.groups.push(
      group(
        "semifinal",
        0,
        pairs.map((p) => p[0]),
      ),
      group(
        "semifinal",
        1,
        pairs.map((p) => p[1]),
      ),
    );
    e.phase = "semifinal";
  } else {
    e.groups.push(group("final", 0, shuffle(winners.flat())));
    e.phase = "final";
  }
}
export function results(e: Event): Result[] {
  const finals = new Set(normalGroups(e, "final").flatMap((g) => g.bottleIds));
  const semis = new Set(
    normalGroups(e, "semifinal").flatMap((g) => g.bottleIds),
  );
  const tiers: Stage[] = ["final", "contender", "semifinal", "opening"];
  let offset = 0;
  const out: Result[] = [];
  for (const tier of tiers) {
    const ids = e.bottles
      .filter(b=>(tiers.find(stage=>normalGroups(e,stage).some(g=>g.bottleIds.includes(b.id)))??"opening")===tier)
      .map((b) => b.id);
    const ms = ids
      .map((id) => {
        const stageMetrics: Partial<Record<Stage, Metric>> = {};
        for (const s of tiers) {
          const g = normalGroups(e, s).find(
            (g) => g.bottleIds.includes(id) && g.status === "closed",
          );
          if (g) stageMetrics[s] = metrics(g, id);
        }
        if (e.scoringVersion === 2) {
          const current = stageMetrics[tier];
          assert(current, "Close all rounds before calculating final standings.");
          const scoreBand = competitionBand(tier, semis.size > 0, normalGroups(e, "opening").length > 0,!!tournamentPlan(eventSize(e),e.scoringVersion,e.roundFormat).contender?.length);
          return {
            bottleId: id, tier, score: competitionScore(current.score, scoreBand),
            roundScore: current.score, scoreBand,
            profileScore: current.profileScore,
            preference: current.preference, enjoyment: current.enjoyment,
            stages: Object.fromEntries(Object.entries(stageMetrics).map(([stage, metric]) => [stage, metric.score])),
          };
        }
        const rawWeights = { opening: 0.2, semifinal: 0.3, contender:0, final: 0.5 };
        const denominator = tiers.reduce(
          (sum, t) => sum + (stageMetrics[t] ? rawWeights[t] : 0),
          0,
        );
        const weights = Object.fromEntries(
          tiers.map((t) => [
            t,
            stageMetrics[t] ? rawWeights[t] / denominator : 0,
          ]),
        ) as Record<Stage, number>;
        const sum = (k: "score" | "preference" | "enjoyment") =>
          tiers.reduce(
            (s, t) => s + (stageMetrics[t]?.[k] ?? 0) * weights[t],
            0,
          );
        return {
          bottleId: id,
          score: sum("score"),
          preference: sum("preference"),
          enjoyment: sum("enjoyment"),
          tier,
          stages: Object.fromEntries(
            Object.entries(stageMetrics).map(([s, m]) => [s, m.score]),
          ),
        };
      })
      .sort((a, b) => compare(a, b) || placementTie(e, a.bottleId, b.bottleId));
    let place = offset + 1;
    ms.forEach((m, i) => {
      if (
        i &&
        (compare(m, ms[i - 1]) !== 0 ||
          placementTie(e, m.bottleId, ms[i - 1].bottleId) !== 0)
      )
        place = offset + i + 1;
      const cups = Object.fromEntries(tiers.flatMap(stage => {
        const round = normalGroups(e, stage).find(g => g.bottleIds.includes(m.bottleId));
        return round ? [[stage, round.cupNumbers?.[m.bottleId] ?? e.bottles.find(b => b.id === m.bottleId)!.number]] : [];
      }));
      out.push({ ...m, place, cups, ...(e.cupNumbering === "fixed" ? { cupNumber: cups.opening } : {}) });
    });
    offset += ids.length;
  }
  return out;
}
function finish(e: Event) {
  assert(
    e.phase === "final" &&
      normalGroups(e, "final").every((g) => g.status === "closed"),
    "Close the final first.",
  );
  const r = results(e);
  let pending = false;
  if (e.scoringVersion === 2) {
    for (let i = 0; i < r.length;) {
      const tied = r.filter(x => x.tier === r[i].tier && compare(x, r[i]) === 0);
      if (tied.length > 1 && tied.some((x, j) => j > 0 && !placementTie(e, tied[j - 1].bottleId, x.bottleId))) {
        const ids = tied.map(x => x.bottleId);
        ensureRunoff(e, `placement:${[...ids].sort().join(":")}`, ids, r[i].tier);
        pending = true;
      }
      i += tied.length;
    }
    if (!pending) e.phase = "complete";
    return;
  }
  for (const [key, index] of [
    ["award:top", 0],
    ["award:bottom", r.length - 1],
  ] as const) {
    const target = r[index];
    const tied = r.filter(
      (x) => x.tier === target.tier && compare(x, target) === 0,
    );
    if (
      tied.length > 1 &&
      !placementTie(e, tied[0].bottleId, tied[1].bottleId)
    ) {
      const ids = tied.map((x) => x.bottleId);
      // A head-to-head tie needs one runoff to settle both awards.
      if (
        !e.groups.some(
          (g) =>
            g.runoffKey &&
            g.status !== "closed" &&
            g.bottleIds.length === ids.length &&
            ids.every((id) => g.bottleIds.includes(id)),
        )
      )
        ensureRunoff(e, key, ids, target.tier);
      pending = true;
    }
  }
  if (!pending) e.phase = "complete";
}
export type Command = { type: string; [key: string]: unknown };
export function rosterCanChange(e:Pick<Event,"phase"|"revealed"|"groups"|"icebreaker">){
  return !e.revealed&&e.phase!=="complete"&&e.groups.every(g=>g.status==="waiting"&&!g.openedAt&&!g.closedAt&&!g.ballots.length)&&(!e.icebreaker||(e.icebreaker.status==="waiting"&&!e.icebreaker.openedAt&&!e.icebreaker.ballots.length&&!e.icebreaker.startedIds.length));
}
export function preparePours(e: Event) {
  if(e.workflowVersion!==2||e.phase!=="setup")return false;
  const count=eventSize(e);
  // Keep already-prepared cups stable if a seat changes before tasting.
  const prior={...e.preparedCupNumbers,...Object.assign({},...e.groups.map(g=>g.cupNumbers??{}))};
  e.preparedCupNumbers=Object.fromEntries(e.bottles.flatMap(b=>Number.isInteger(prior[b.id])&&prior[b.id]>0?[[b.id,prior[b.id]]]:[]));
  // Once pours have been prepared, replacements get a free cup immediately,
  // even while another replacement has not finished their bottle submission.
  if(e.scoringVersion===2&&(e.cupNumbering==="fixed"||e.cupNumbering==="round")&&(Object.keys(prior).length>0||e.rosterChanges?.some(change=>change.removed.some(row=>row.cup!==undefined)))){
    const used=new Set(Object.values(e.preparedCupNumbers));
    for(const bottle of e.bottles)if(!e.preparedCupNumbers[bottle.id]){let cup=1;while(used.has(cup))cup++;e.preparedCupNumbers[bottle.id]=cup;used.add(cup);}
  }
  const ready=e.participants.length===count&&e.bottles.length===count&&e.participants.every(p=>e.bottles.some(b=>b.ownerId===p.id&&b.name&&b.distillery&&b.proof&&bottleEligible(e.eventDetails,b)));
  if(!ready){const changed=e.groups.length>0;e.groups=[];return changed;}
  const existing=e.groups.flatMap(g=>g.bottleIds);
  if(existing.length===count&&new Set(existing).size===count&&e.bottles.every(b=>existing.includes(b.id)))return false;
  const plan=tournamentPlan(count,e.scoringVersion,e.roundFormat),ids=shuffle(e.bottles.map(b=>b.id));let offset=0;
  const fixed:Record<string,number>={...e.preparedCupNumbers};
  if(e.scoringVersion===2&&(e.cupNumbering==="fixed"||e.cupNumbering==="round")){
    const used=new Set(Object.values(fixed));
    for(const id of ids)if(!fixed[id]){let cup=1;while(used.has(cup))cup++;fixed[id]=cup;used.add(cup);}
  }
  const assignments=e.scoringVersion===2&&(e.cupNumbering==="fixed"||e.cupNumbering==="round")?fixed:undefined;
  e.groups=plan.opening.length?plan.opening.map((size,i)=>{const g=group("opening",i,ids.slice(offset,offset+size),e.scoringVersion,assignments,e.roundFormat);offset+=size;return g;}):[group("final",0,ids,e.scoringVersion,assignments,e.roundFormat)];
  e.preparedCupNumbers=Object.assign({},...e.groups.map(g=>g.cupNumbers??{}));
  return true;
}
export function applyCommand(original: Event, actor: Actor, c: Command): Event {
  assert(authorized(original, actor), "You are not invited to this event.");
  const e = structuredClone(original);
  const admin = isEventAdmin(e, actor);
  const count = eventSize(e);
  if(c.type.startsWith("icebreaker-")) {
    icebreakerCommand(e,actor,c,admin,member(e,actor)?.id);e.revision++;return e;
  }
  if(c.type === "open") assert(!e.icebreaker || e.icebreaker.status === "revealed", "Reveal the icebreaker before starting Round 1.");
  if(c.type==="bottle-dropoff"){
    assert(e.workflowVersion===2&&rosterCanChange(e),"Bottle drop-off status locks when tasting starts.");
    const seat=admin?e.participants.find(p=>p.id===c.participantId):member(e,actor);
    assert(seat&&(admin||!c.participantId||c.participantId===seat.id),"You can confirm only your own bottle drop-off.");
    assert(c.confirmed===true&&typeof c.delivered==="boolean","Confirm whether the bottle has physically been delivered.");
    const bottle=e.bottles.find(b=>b.ownerId===seat.id);
    assert(bottle?.name&&bottle.distillery&&bottle.proof&&bottleEligible(e.eventDetails,bottle),"Submit your bottle name, distillery and proof first.");
    if(c.delivered)seat.bottleDroppedOffAt??=new Date().toISOString();else delete seat.bottleDroppedOffAt;
    e.revision++;return e;
  }
  if(c.type==="bottle-entry") {
    assert(e.workflowVersion===2&&(e.phase==="setup"||(admin&&e.groups.length>0&&e.groups.every(g=>g.status==="waiting"))),"Bottle details lock when tasting begins.");
    const seat=admin?e.participants.find(p=>p.id===c.participantId):member(e,actor);
    assert(seat && (admin||!c.participantId||c.participantId===seat.id),"You can edit only your own bottle.");
    const name=String(c.name??"").trim(),distilleryEntered=String(c.distillery??"").trim(),distillery=distilleryLabel(distilleryEntered),proof=Number(c.proof);
    assert(name.length>0&&name.length<=150&&distillery.length>0&&distilleryEntered.length<=150&&Number.isFinite(proof)&&proof>0&&proof<=200,"Enter bottle name, distillery and proof (greater than 0 and no more than 200).");
    assert(!e.eventDetails?.bourbonOnly||c.bourbonConfirmed===true,"Confirm that your bottle is bourbon. Rye whiskey and other whiskey styles are not eligible for this event.");
    const previous=e.bottles.find(b=>b.ownerId===seat.id);
    if(previous&&(previous.name!==name||distilleryLabel(previous.distillery??"")!==distillery||previous.proof!==proof))delete seat.bottleDroppedOffAt;
    e.bottles=e.bottles.filter(b=>b.ownerId!==seat.id);
    e.bottles.push({id:previous?.id??randomUUID(),ownerId:seat.id,number:(seat.slot??e.participants.indexOf(seat))+1,name,distillery,proof,...(distilleryEntered!==distillery?{distilleryEntered}:previous&&distilleryLabel(previous.distillery??"")===distillery&&(previous.distilleryEntered||previous.distillery!==distillery)?{distilleryEntered:previous.distilleryEntered??previous.distillery}:{}),...(e.eventDetails?.bourbonOnly?{bourbonConfirmed:true}:{})});
    preparePours(e);e.revision++;return e;
  }

  e.tasterCount = count;
  if (c.type === "ballot") {
    const p = member(e, actor);
    assert(p, "Only registered tasters can submit a ballot.");
    const g = e.groups.find((g) => g.id === c.groupId);
    assert(g?.status === "open", "This tasting group is not open.");
    if(e.workflowVersion===2&&!admin&&!e.revealed&&Array.isArray(c.entries)) {
      c={...c,entries:(c.entries as Entry[]).map(x=>{
        const real=Object.entries(g.publicIds??{}).find(([,alias])=>alias===x.bottleId)?.[0];
        assert(real,"This cup does not belong to the current flight.");return {...x,bottleId:real};
      })};
    }
    assert(
      Array.isArray(c.entries) && c.entries.length === g.bottleIds.length,
      "Rank and score every bottle.",
    );
    const entries = (c.entries as Entry[]).map(entry => ({ ...entry }));
    const modern = e.scoringVersion === 2;
    const decisionRound = isDecisionRound(g);
    if (modern && (g.stage!=="opening" || g.runoffKey)) {
      const opening = normalGroups(e, "opening")[0];
      const original = opening?.ballots.find(b => b.participantId === p.id);
      assert(original, "Your opening-round profile scores are required.");
      for (const entry of entries) {
        const profile = original.entries.find(x => x.bottleId === entry.bottleId);
        assert(profile, "This pour has no opening-round profile scores.");
        for (const key of ["aroma", "flavor", "smoothness", "enjoyment"] as const) entry[key] = profile[key];
      }
    }
    assert(
      new Set(entries.map((x) => x.bottleId)).size === g.bottleIds.length &&
        entries.every((x) => g.bottleIds.includes(x.bottleId)),
      "Ballot bottles do not match this group.",
    );
    assert(
      decisionRound || new Set(entries.map((x) => x.rank)).size === entries.length,
      "Every preference rank must be unique.",
    );
    for (const x of entries) {
      if (decisionRound) assert(typeof x.anotherRound === "boolean", "Choose Another Round or Pass for every pour.");
      else assert(
        Number.isInteger(x.rank) && x.rank >= 1 && x.rank <= entries.length,
        "Invalid preference rank.",
      );
      for (const k of ["aroma", "flavor", "smoothness", "enjoyment"] as const)
        assert(
          Number.isInteger(x[k]) && x[k] >= 1 && x[k] <= (modern ? 5 : 10),
          modern ? "Each attribute must be a whole number from 1 to 5." : "Each attribute must be a whole number from 1 to 10.",
        );
    }
    const firstSubmittedAt=g.ballots.find(b=>b.participantId===p.id)?.submittedAt ?? (g.openedAt ? Date.now() : undefined);
    g.ballots = g.ballots.filter((b) => b.participantId !== p.id);
    g.ballots.push({
      participantId: p.id,
      submittedAt:firstSubmittedAt,
      entries: entries.map((x) => ({
        bottleId: x.bottleId,
        rank: decisionRound ? 0 : x.rank,
        ...(decisionRound ? { anotherRound: x.anotherRound } : {}),
        aroma: x.aroma,
        flavor: x.flavor,
        smoothness: x.smoothness,
        enjoyment: x.enjoyment,
      })),
    });
  } else {
    assert(admin || canArrangeRoster(e,actor)&&["roster-save","roster-seat","invite-roster"].includes(c.type), "Only the event admin can do that.");
    switch (c.type) {
      case "event-details": {
        const details=eventDetails(c.eventDetails);
        assert(!tastingHasStarted(e)||!!details.bourbonOnly===!!e.eventDetails?.bourbonOnly,"Bottle eligibility locks when tasting begins.");
        e.eventDetails=details;
        break;
      }
      case "roster-adjust": {
        assert(e.workflowVersion===2&&rosterCanChange(e),"Withdrawals and replacements lock once the Ice Breaker or any tasting round starts.");
        assert(c.confirmed===true,"Confirm the participants and bottles being removed.");
        assert(c.mode==="remove"||c.mode==="replace","Choose fewer tasters or replacement seats.");
        assert(Array.isArray(c.participantIds)&&c.participantIds.length>0&&new Set(c.participantIds).size===c.participantIds.length&&c.participantIds.every(id=>typeof id==="string"&&e.participants.some(p=>p.id===id)),"Choose distinct current participants.");
        const ids=new Set(c.participantIds as string[]),newCount=c.mode==="remove"?count-ids.size:count;
        assert(validCount(newCount),"An event must have at least two tasters. Use replacement seats instead.");
        const removed=e.participants.filter(p=>ids.has(p.id)).map(p=>{const bottle=e.bottles.find(b=>b.ownerId===p.id);return {id:p.id,name:p.name,...(bottle?{cup:e.groups.find(g=>g.cupNumbers?.[bottle.id])?.cupNumbers?.[bottle.id]??e.preparedCupNumbers?.[bottle.id]}:{})};});
        // Capture existing assignments before clearing an obsolete prepared draw.
        e.preparedCupNumbers={...e.preparedCupNumbers,...Object.assign({},...e.groups.map(g=>g.cupNumbers??{}))};
        const removedSlots=e.participants.filter(p=>ids.has(p.id)).map(p=>p.slot??e.participants.indexOf(p));
        e.participants=e.participants.filter(p=>!ids.has(p.id)).map(p=>c.mode==="remove"?{...p,slot:(p.slot??original.participants.indexOf(p))-removedSlots.filter(slot=>slot<(p.slot??original.participants.indexOf(p))).length}:p);
        e.bottles=e.bottles.filter(b=>!ids.has(b.ownerId));
        e.tasterCount=newCount;e.phase="setup";e.groups=[];e.resolutions={};
        e.rosterChanges=[...(e.rosterChanges??[]),{at:new Date().toISOString(),actorId:actor.id,mode:c.mode as "remove"|"replace",previousCount:count,newCount,removed}].slice(-100);
        break;
      }
      case "roster-save": {
        assert(e.workflowVersion===2&&e.phase==="setup","The participant list is locked after preparation.");
        assert(Array.isArray(c.seats)&&c.seats.length===count,"Enter every participant before saving.");
        let candidate={...e,participants:[] as Participant[],bottles:[] as Bottle[]};
        for(let slot=0;slot<count;slot++)candidate=applyCommand(candidate,actor,{...c.seats[slot],type:"roster-seat",slot});
        e.participants=candidate.participants.map(p=>{
          const old=original.participants.find(x=>x.slot===p.slot&&x.email===p.email&&x.accountId===p.accountId);
          return old?{...p,id:old.id,...(old.bottleDroppedOffAt?{bottleDroppedOffAt:old.bottleDroppedOffAt}:{})}:p;
        });
        e.bottles=e.bottles.filter(b=>e.participants.some(p=>p.id===b.ownerId));
        break;
      }
      case "roster-seat": {
        assert(e.workflowVersion===2&&e.phase==="setup","The participant list is locked after event preparation.");
        const slot=Number(c.slot);assert(Number.isInteger(slot)&&slot>=0&&slot<count,"Choose a valid participant slot.");
        const firstName=String(c.firstName??"").trim(),lastName=String(c.lastName??"").trim(),email=String(c.email??"").trim().toLowerCase(),accountId=typeof c.accountId==="string"?c.accountId:undefined;
        assert(firstName&&(accountId||lastName)&&(firstName+" "+lastName).length<=100&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),"Enter first name, last name and a valid email address.");
        assert(!accountId||/^[0-9a-f-]{36}$/i.test(accountId),"Choose a valid profile.");
        assert(!e.participants.some(p=>p.slot!==slot&&(p.email===email||(accountId&&p.accountId===accountId))),"This participant already has a seat.");
        const previous=e.participants.find(p=>p.slot===slot),same=previous&&previous.email===email&&previous.accountId===accountId;
        const id=same?previous.id:randomUUID();e.participants=e.participants.filter(p=>p.slot!==slot);
        e.participants.push({...(same&&previous?.bottleDroppedOffAt?{bottleDroppedOffAt:previous.bottleDroppedOffAt}:{}),id,slot,name:(firstName+" "+lastName).trim(),firstName,lastName,email,...(accountId?{accountId}:{})});e.participants.sort((a,b)=>(a.slot??0)-(b.slot??0));
        if(previous&&!same)e.bottles=e.bottles.filter(b=>b.ownerId!==previous.id);
        break;
      }
      case "invite-roster":
        assert(e.workflowVersion===2&&e.phase==="setup"&&e.participants.length===count,"Save every participant before sending invitations.");e.rosterInvited=true;break;
      case "setup": {
        assert(e.phase === "setup", "Setup is locked after the draw.");
        assert(
          Array.isArray(c.participants) && Array.isArray(c.bottles),
          "Participants and bottles are required.",
        );
        assert(
          c.participants.length === count && c.bottles.length === count,
          `Enter exactly ${count} tasters and ${count} bottles.`,
        );
        const ps = c.participants as { name: string; email: string; accountId?:string }[];
        const accountIds=ps.map(p=>p.accountId).filter(Boolean);
        assert(new Set(accountIds).size===accountIds.length,"Each member can have only one seat per event.");
        assert(ps.every(p=>!p.accountId||/^[0-9a-f-]{36}$/i.test(p.accountId)),"Select a valid member profile.");
        assert(
          ps.every(
            (p) =>
              typeof p.name === "string" &&
              p.name.trim().length > 0 &&
              p.name.length <= 100 &&
              typeof p.email === "string" &&
              (p.email.trim() === "" ||
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) &&
              p.email.length <= 254,
          ),
          "Each taster needs a name. Optional emails must be valid.",
        );
        assert(
          new Set(ps.map((p) => p.email.trim().toLowerCase()).filter(Boolean))
            .size === ps.filter((p) => p.email.trim()).length,
          "Taster emails must be unique.",
        );
        e.participants = ps.map((p) => ({
          id: randomUUID(),
          name: p.name.trim(),
          email: p.email.trim().toLowerCase(),
          ...(p.accountId?{accountId:p.accountId}:{}),
        }));
        const bs = c.bottles as { name: string; ownerIndex: number; distillery?: string; proof?: number | string }[];
        assert(
          bs.every(
            (b) =>
              typeof b.name === "string" &&
              b.name.trim().length > 0 &&
              b.name.length <= 150 &&
              Number.isInteger(b.ownerIndex) &&
              b.ownerIndex >= 0 &&
              b.ownerIndex < count,
          ) && new Set(bs.map((b) => b.ownerIndex)).size === count,
          "Each taster must own exactly one named bottle.",
        );
        for (const b of bs) {
          assert(b.distillery === undefined || (typeof b.distillery === "string" && b.distillery.length <= 150), "Keep distillery under 150 characters.");
          assert(b.proof === undefined || b.proof === "" || ((typeof b.proof === "number" || typeof b.proof === "string") && Number.isFinite(Number(b.proof)) && Number(b.proof) > 0 && Number(b.proof) <= 200), "Proof must be greater than 0 and no more than 200.");
        }
        e.bottles = bs.map((b, i) => ({
          id: randomUUID(),
          number: i + 1,
          name: b.name.trim(),
          ...(b.distillery?.trim() ? {distillery:distilleryLabel(b.distillery),...(b.distillery.trim()!==distilleryLabel(b.distillery)?{distilleryEntered:b.distillery.trim()}:{})} : {}),
          ...(b.proof !== undefined && b.proof !== "" ? {proof:Number(b.proof)} : {}),
          ownerId: e.participants[b.ownerIndex].id,
        }));
        break;
      }
      case "delivery-email": {
        const participant = e.participants.find(
          (p) => p.id === c.participantId,
        );
        assert(participant, "Select a registered taster.");
        assert(
          typeof c.email === "string" &&
            c.email.length <= 254 &&
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()),
          "Enter a valid invitation email address.",
        );
        participant.invitationEmail = c.email.trim().toLowerCase();
        break;
      }
      case "start": {
        assert(
          e.phase === "setup" && e.bottles.length === count,
          `Save all ${count} tasters and bottles first.`,
        );
        if(e.workflowVersion===2)assert(e.rosterInvited&&e.participants.length===count&&e.participants.every(p=>p.accountId)&&e.bottles.every(b=>b.name&&b.distillery&&b.proof&&bottleEligible(e.eventDetails,b)),"Every participant must join and complete their bottle before preparation.");
        if(e.workflowVersion===2)assert(e.participants.every(p=>!!p.bottleDroppedOffAt),"Every participant must confirm bottle drop-off before the event starts.");
        if(!e.groups.length){
        const plan = tournamentPlan(count, e.scoringVersion,e.roundFormat),
          ids = shuffle(e.bottles.map((b) => b.id));
        let offset = 0;
        e.groups = plan.opening.length
          ? plan.opening.map((size, i) => {
              const g = group("opening", i, ids.slice(offset, offset + size), e.scoringVersion,undefined,e.roundFormat);
              offset += size;
              return g;
            })
          : [group("final", 0, ids)];
        }
        e.startedAt??=Date.now();
        e.phase = e.groups[0].stage;
        break;
      }
      case "open": {
        if(e.workflowVersion===2&&!tastingHasStarted(e))assert(e.participants.every(p=>!!p.bottleDroppedOffAt),"Every participant must confirm bottle drop-off before the event starts.");
        assert(
          e.phase !== "setup" && e.phase !== "complete",
          "There is no active stage.",
        );
        const g = e.groups.find((g) => g.id === c.groupId);
        assert(
          g?.status === "waiting" && (g.stage === e.phase || !!g.runoffKey),
          "This group cannot be opened.",
        );
        assert(
          !e.groups.some((g) => g.status === "open"),
          "Close the current group before opening another.",
        );
        g.status = "open";
        g.openedAt=Date.now();
        break;
      }
      case "close": {
        const g = e.groups.find((g) => g.id === c.groupId);
        assert(g?.status === "open", "This group is not open.");
        assert(
          g.ballots.length === count &&
            new Set(g.ballots.map((b) => b.participantId)).size === count,
          `All ${count} tasters must submit before closing.`,
        );
        g.status = "closed";
        g.closedAt=Date.now();
        g.recapSharedAt = e.revision + 1;
        if (g.runoffKey) {
          const ms = g.bottleIds
            .map((id) => metrics(g, id))
            .sort((a, b) => b.score - a.score);
          if (
            ms.some(
              (m, i) => i > 0 && Math.abs(m.score - ms[i - 1].score) < eps,
            )
          ) {
            ensureRunoff(e, g.runoffKey, g.bottleIds, g.stage);
          } else e.resolutions[g.runoffKey] = ms.map((x) => x.bottleId);
        }
        break;
      }
      case "share-flight": {
        const flight = e.groups.find((group) => group.id === c.groupId);
        assert(flight?.status === "closed" && flight.ballots.length, "Close the flight before sharing its recap.");
        flight.recapSharedAt = e.revision + 1;
        break;
      }
      case "advance":
        advance(e);
        break;
      case "finish":
        finish(e);
        break;
      case "reveal":
        assert(
          e.phase === "complete",
          "Finish the event and resolve award ties before revealing.",
        );
        e.revealedAt??=Date.now();
        e.revealed = true;
        break;
      default:
        throw new Error("Unknown action.");
    }
  }
  preparePours(e);
  e.revision++;
  return e;
}
function flightRecap(event: Event, flight: Group) {
  if (flight.status !== "closed" || !flight.ballots.length) return null;
  const cupFor = (id: string) => flight.cupNumbers?.[id] ?? event.bottles.find((bottle) => bottle.id === id)!.number;
  const standings = flight.bottleIds.map((id) => metrics(flight, id)).sort(compare);
  const cups = standings.map((standing) => {
    const { bottleId, score } = standing;
    const cup = cupFor(bottleId);
    const ranks = flight.ballots.flatMap((ballot) =>
      ballot.entries.filter((entry) => entry.bottleId === bottleId).map((entry) => entry.rank),
    );
    const place = standings.findIndex((other) => compare(standing, other) === 0) + 1;
    const bottle = event.revealed ? event.bottles.find((entry) => entry.id === bottleId) : undefined;
    return {
      cup, score, place,
      profileScore: standing.profileScore,
      preferencePoints: score - (flight.runoffKey ? 0 : standing.profileScore),
      ratings: standing.ratings,
      scoreBand: competitionBand(flight.stage, tournamentPlan(eventSize(event), event.scoringVersion,event.roundFormat).semifinal.length > 0, normalGroups(event, "opening").length > 0,!!tournamentPlan(eventSize(event),event.scoringVersion,event.roundFormat).contender?.length),
      overallScore: competitionScore(score, competitionBand(flight.stage, tournamentPlan(eventSize(event), event.scoringVersion,event.roundFormat).semifinal.length > 0, normalGroups(event, "opening").length > 0,!!tournamentPlan(eventSize(event),event.scoringVersion,event.roundFormat).contender?.length)),
      anotherRounds: flight.ballots.filter(b => b.entries.find(x => x.bottleId === bottleId)?.anotherRound === true).length,
      passes: flight.ballots.filter(b => b.entries.find(x => x.bottleId === bottleId)?.anotherRound === false).length,
      first: ranks.filter((rank) => rank === 1).length,
      last: ranks.filter((rank) => rank === standings.length).length,
      ...(bottle ? {
        bottle: bottle.name,
        ownerParticipantId: bottle.ownerId,
        owner: event.participants.find((participant) => participant.id === bottle.ownerId)?.name ?? "",
      } : {}),
    };
  });
  const rankings = flight.ballots.map((ballot) => ({
    participantId: ballot.participantId,
    taster: event.participants.find((participant) => participant.id === ballot.participantId)?.name ?? "Taster",
    entries: Object.fromEntries(ballot.entries.map((entry) => [
      cupFor(entry.bottleId),
      { rank: entry.rank, anotherRound: entry.anotherRound, profileScore: entry.aroma + entry.flavor + entry.smoothness + entry.enjoyment, score: entryScore(entry, flight.bottleIds.length, !!flight.runoffKey, flight.scoringVersion === 2, isDecisionRound(flight)) },
    ])),
  }));
  return { cups, rankings, sharedAt: flight.recapSharedAt ?? 0 };
}

export function snapshot(e: Event, a: Actor) {
  assert(authorized(e, a), "You are not invited to this event.");
  const admin = isEventAdmin(e, a);
  const p = member(e, a);
  const names = eventNames(e.participants);
  const hiddenCups=e.workflowVersion===2&&!admin&&!e.revealed;
  const ownBottle=e.bottles.find(b=>b.ownerId===p?.id);
  const initialCups = e.cupNumbering === "fixed" ? normalGroups(e, "opening")[0]?.cupNumbers : undefined;
  const visibleResults =
    (admin || e.revealed) && e.phase === "complete" ? results(e) : null;
  return {
    id: e.id,
    eventTiming:eventTiming(e),
    tasterPace:tasterPace(e),
    postEvent:null as import("./post-event-access.ts").PostEventAccess|null,
    icebreaker: icebreakerView(e,admin,p?.id),
    workflowVersion:e.workflowVersion,
    cupNumbering:e.cupNumbering,
    roundFormat:e.roundFormat,
    scoringVersion:e.scoringVersion,
    rosterInvited:!!e.rosterInvited,
    preparationProgress:null as PreparationProgress|null,
    canAdjustRoster:admin&&e.workflowVersion===2&&rosterCanChange(e),
    rosterChange:admin?e.rosterChanges?.at(-1)??null:null,
    withdrawnPours:admin?(e.rosterChanges??[]).flatMap(change=>change.removed).filter(row=>row.cup!==undefined):[],
    rosterCupNumbers:admin?Object.fromEntries(e.bottles.flatMap(b=>{const cup=e.groups.find(g=>g.cupNumbers?.[b.id])?.cupNumbers?.[b.id]??e.preparedCupNumbers?.[b.id];return cup===undefined?[]:[[b.ownerId,cup]];})):undefined,
    resultPeople: {} as Record<string, { name: string; fullName?: string; avatarUrl: string | null }>,
    ownBottle:e.workflowVersion===2&&ownBottle?{name:ownBottle.name,bourbonConfirmed:ownBottle.bourbonConfirmed,distillery:ownBottle.distillery??"",proof:ownBottle.proof??null}:null,
    series: null as {id:string;title:string;year:number;logoUrl?:string|null;winnerAward:string;swillAward:string}|null,
    title: e.title,
    eventDetails:e.eventDetails,
    eventType:eventTypeFor(e),
    tasterCount: eventSize(e),
    plan: tournamentPlan(eventSize(e), e.scoringVersion,e.roundFormat),
    revision: e.revision,
    phase: e.phase,
    revealed: e.revealed,
    admin,
    canArrangeParticipants:canArrangeRoster(e,a),
    rosterOwnSeatId:canArrangeRoster(e,a)?e.participants.find(p=>p.accountId===a.id)?.id??null:null,
    hostInvitationPending:admin&&!!e.hostInvitations?.some(i=>i.recipientId===a.id&&!i.acceptedAt),
    blindParticipation:isBlindLocked(e,a.id)?"blind" as const:e.blindUnlockedIds?.includes(a.id)?"unlocked" as const:"standard" as const,
    memberInvitations:[] as {participantId:string;status:string}[],
    participantId: p?.id ?? null,
    participants: admin || canArrangeRoster(e,a)
      ? e.participants.map(p=>({...p,name:names[p.id]}))
      : e.participants.map((p) => ({ id: p.id, name: names[p.id] })),
    bottles: (hiddenCups ? e.groups.flatMap(g=>g.bottleIds.map(id=>({id:g.publicIds![id],number:g.cupNumbers![id]}))) : e.bottles.map((b) => {
      const number = initialCups?.[b.id] ?? b.number;
      return admin || e.revealed ? { ...b, ...(b.distillery?{distillery:distilleryLabel(b.distillery)}:{}), number } : { id: b.id, number };
    })) as (Bottle | Pick<Bottle,"id"|"number">)[],
    groups: e.groups.map((g) => ({
      id: g.id,
      scoringVersion:g.scoringVersion,
      decisionRound:isDecisionRound(g),
      threeBottleRanking:!!e.roundFormat&&!g.runoffKey&&g.stage!=="opening"&&g.stage!=="final"&&g.bottleIds.length===3,
      timing:roundTiming(g,e.participants.length),
      name: g.name,
      stage: g.stage,
      status: g.status,
      bottleIds: hiddenCups?g.bottleIds.map(id=>g.publicIds![id]):g.bottleIds,
      cupNumbers:e.workflowVersion===2||!!e.cupNumbering?Object.fromEntries(g.bottleIds.map(id=>[hiddenCups?g.publicIds![id]:id,g.cupNumbers![id]])):undefined,
      pourGuide:admin&&(e.workflowVersion===2||!!e.cupNumbering)?g.bottleIds.map(id=>{const b=e.bottles.find(b=>b.id===id)!;return {cup:g.cupNumbers![id],bottleNumber:b.number,name:b.name,owner:names[b.ownerId]??""};}).sort((a,b)=>a.cup-b.cup):undefined,
      recap: g.stage === "final" && !admin && !e.revealed ? null : flightRecap(e, g),
      runoff: !!g.runoffKey,
      submitted: g.ballots.length,
      startedIds: admin ? [] as string[] : undefined,
      submittedIds: admin ? g.ballots.map((b) => b.participantId) : undefined,
      myBallot: (()=>{const ballot=g.ballots.find(b=>b.participantId===p?.id);return !ballot?null:hiddenCups?{...ballot,entries:ballot.entries.map(x=>({...x,bottleId:g.publicIds![x.bottleId]}))}:ballot;})(),
      scores:
        admin && g.status === "closed"
          ? g.bottleIds.map((id) => metrics(g, id))
          : undefined,
    })),
    results: visibleResults,
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
