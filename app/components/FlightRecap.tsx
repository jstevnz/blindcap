import TasterRankCell from "./TasterRankCell";
import ResultPerson from "./ResultPerson";
import RevealedBottle from "./RevealedBottle";
import type { Snapshot } from "@/lib/engine";

type Flight = Snapshot["groups"][number];
type Recap = NonNullable<Flight["recap"]>;
type Ranking = Recap["rankings"][number];

function CupIdentity({ cup, people }: { cup: Recap["cups"][number]; people: Snapshot["resultPeople"] }) {
  if (!cup.bottle) return <>Cup {cup.cup}</>;
  return <RevealedBottle cup={cup.cup} bottle={cup.bottle} person={cup.owner ? people[cup.ownerParticipantId ?? ""] ?? { name: cup.owner } : undefined} />;
}

function TasterComparison({ ballot, cups, decisions, people, own = false }: {
  ballot: Ranking;
  cups: Recap["cups"];
  decisions: boolean;
  people: Snapshot["resultPeople"];
  own?: boolean;
}) {
  const orderedCups = cups.filter(cup => ballot.entries[cup.cup]).sort((a, b) =>
    ballot.entries[b.cup].score - ballot.entries[a.cup].score ||
    ballot.entries[a.cup].rank - ballot.entries[b.cup].rank || a.cup - b.cup,
  );
  return <div className="table-scroll"><table>
    <caption>{own ? "Your cups" : "Taster’s cups"} · highest score first</caption>
    <thead><tr><th scope="col">Cup / bourbon / participant</th><th scope="col">{own ? "Your score order" : "Taster’s score order"}</th><th scope="col">{decisions ? "Decision" : "Preference rank"}</th><th scope="col">{own ? "Your score" : "Taster’s score"}</th><th scope="col">Group place</th><th scope="col">Group score</th></tr></thead>
    <tbody>{orderedCups.map((cup, index) => {
      const entry = ballot.entries[cup.cup];
      return <tr key={cup.cup}><th scope="row"><CupIdentity cup={cup} people={people} /></th><td>#{index + 1}</td><td>{decisions ? entry.anotherRound ? "Another Round" : "Pass" : `#${entry.rank}`}</td><td><strong>{entry.score.toFixed(2)}</strong></td><td>#{cup.place}</td><td>{cup.score.toFixed(2)}</td></tr>;
    })}</tbody>
  </table></div>;
}

export default function FlightRecap({ flight, people, participantId, roundLabel, finalResults }: {
  flight: Flight;
  people: Snapshot["resultPeople"];
  participantId?: string | null;
  roundLabel?: string;
  finalResults?: Snapshot["results"];
}) {
  const recap = flight.recap;
  if (!recap) return null;
  const modern = flight.scoringVersion === 2;
  const decisions = modern && flight.stage === "opening" && !flight.runoff;
  const cups = [...recap.cups].sort((a, b) => b.score - a.score || a.place - b.place || a.cup - b.cup);
  const revealed = cups.some(cup => cup.bottle);
  const finalPlace = (cup: Recap["cups"][number]) => finalResults?.find(row => (flight.cupNumbers?.[row.bottleId] ?? row.cups?.[flight.stage]) === cup.cup)?.place;
  const matrixCups = revealed && finalResults ? [...cups].sort((a,b)=>(finalPlace(a) ?? a.place)-(finalPlace(b) ?? b.place)) : cups;
  const leaders = cups.filter(cup => cup.place === 1);
  const splitCups = cups.filter(cup => decisions ? cup.anotherRounds && cup.passes : cup.first && cup.last);
  const ownBallot = recap.rankings.find(ballot => ballot.participantId === participantId);
  const otherBallots = recap.rankings.filter(ballot => ballot.participantId !== participantId);
  return (
    <section className="panel flight-recap">
      <p className="eyebrow">{cups.some(cup => cup.bottle) ? "REVEALED ROUND RESULTS" : "BLIND ROUND RESULTS"}</p>
      <h3>{roundLabel ?? flight.name}{roundLabel && flight.runoff ? " · Tie-break" : ""}</h3>
      <p>{cups.some(cup => cup.bottle) ? "Each cup is now matched to its bottle and the person who brought it. Compare your order with the group’s order for this round." : "Compare notes while the host prepares the next round. Cups remain anonymous."}</p>
      <div className="recap-highlights">
        <div><span>{leaders.length === 1 ? "Leading cup" : "Joint leaders"}</span><strong>{leaders.map(cup => `Cup ${cup.cup}`).join(", ")}</strong></div>
        <div><span>Group round score</span><strong>{leaders[0]?.score.toFixed(2)}<small> / 100</small></strong></div>
      </div>
      {ownBallot && <section aria-label="Your order compared with the group">
        <h4>Your order vs. the group</h4>
        <TasterComparison ballot={ownBallot} cups={cups} decisions={decisions} people={people} own />
      </section>}
      <h4>Overall group order</h4>
      <div className="table-scroll"><table className={revealed ? "comparison-matrix" : undefined}>
        <caption>{revealed ? "Bottles in final finishing order · each taster’s rank and round score · first choices highlighted" : "Group scores · highest to lowest · out of 100"}</caption>
        <thead><tr><th scope="col">Group place</th><th scope="col">Cup</th><th scope="col">Group score</th>{!revealed && <><th scope="col" className="recap-count-heading">{decisions ? "Number of people choosing Another Round" : "Number of people who ranked first"}</th><th scope="col" className="recap-count-heading">{decisions ? "Number of people choosing Pass" : "Number of people who ranked last"}</th></>}{revealed && recap.rankings.map(ballot => <th scope="col" key={ballot.participantId}><ResultPerson {...(people[ballot.participantId] ?? {name:ballot.taster})} /></th>)}</tr></thead>
        <tbody>{matrixCups.map(cup => <tr key={cup.cup}>
          <td className="place">{cup.place}{revealed && finalPlace(cup) !== undefined && <small>Final #{finalPlace(cup)}</small>}</td>
          <th scope="row"><CupIdentity cup={cup} people={people} /></th>
          <td><strong>{cup.score.toFixed(2)}</strong></td>{!revealed && <><td>{decisions ? cup.anotherRounds : cup.first}</td><td>{decisions ? cup.passes : cup.last}</td></>}
          {revealed && recap.rankings.map(ballot => <TasterRankCell key={ballot.participantId} entry={ballot.entries[cup.cup]} entries={ballot.entries} decisions={decisions} />)}
        </tr>)}</tbody>
      </table></div>
      {splitCups.map(cup => <p key={cup.cup} className="notice"><strong>Split opinions on Cup {cup.cup}.</strong> {decisions ? `${cup.anotherRounds} chose Another Round and ${cup.passes} chose Pass.` : `${cup.first} ranked it first and ${cup.last} ranked it last.`}</p>)}
      {revealed && decisions && <p className="fine">Round 1 uses Another Round or Pass, so its # numbers show each taster’s score order, with shared places for equal scores. They are not submitted preference ranks.</p>}
      {!revealed && <details><summary>Compare everyone’s cup order</summary>
        {otherBallots.map(ballot => <details key={ballot.participantId}>
          <summary><ResultPerson {...(people[ballot.participantId] ?? { name: ballot.taster })} /></summary>
          <TasterComparison ballot={ballot} cups={cups} decisions={decisions} people={people} />
        </details>)}
      </details>}
      {modern && !flight.runoff && <details><summary>Score breakdown and competition band</summary>
        <p>{decisions ? "Another Round earns 80 points; Pass earns zero. " : "Unique preference ranks contribute up to 80 points. "}Original profile ratings contribute up to 20 points. The group score is the average of all tasters’ scores. Advancement determines the competition band; this round’s score determines the points within it.</p>
        <div className="table-scroll"><table>
          <thead><tr><th scope="col">Cup</th><th scope="col">{decisions ? "Decision / 80" : "Ranking / 80"}</th><th scope="col">Profile / 20</th><th scope="col">Scoring band</th><th scope="col">Overall points</th></tr></thead>
          <tbody>{cups.map(cup => <tr key={cup.cup}><th scope="row"><CupIdentity cup={cup} people={people} /></th><td>{cup.preferencePoints.toFixed(2)}</td><td>{cup.profileScore.toFixed(2)}</td><td>{cup.scoreBand.join("–")}</td><td>{cup.overallScore.toFixed(2)}</td></tr>)}</tbody>
        </table></div>
      </details>}
      {!flight.runoff && <details><summary>Compare average profile ratings</summary><div className="table-scroll"><table>
        <caption>{modern ? "Original Round 1 ratings carried forward · out of 5" : "Attribute averages · out of 10"}</caption>
        <thead><tr><th scope="col">Cup</th>{["Aroma", "Flavor", "Smoothness", "Enjoyment"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{cups.map(cup => <tr key={cup.cup}><th scope="row"><CupIdentity cup={cup} people={people} /></th>{["aroma", "flavor", "smoothness", "enjoyment"].map(key => <td key={key}>{cup.ratings[key]?.toFixed(2)}</td>)}</tr>)}</tbody>
      </table></div></details>}
    </section>
  );
}
