import ResultPerson from "./ResultPerson";
import type { Snapshot } from "@/lib/engine";

type Flight = Snapshot["groups"][number];

export default function FlightRecap({ flight, people }: { flight: Flight; people: Snapshot["resultPeople"] }) {
  const recap = flight.recap;
  if (!recap) return null;
  const modern = flight.scoringVersion === 2;
  const decisions = modern && flight.stage === "opening" && !flight.runoff;
  const cups = [...recap.cups].sort((a, b) => a.cup - b.cup);
  const leaders = recap.cups.filter(cup => cup.place === 1);
  const splitCups = cups.filter(cup => decisions ? cup.anotherRounds && cup.passes : cup.first && cup.last);
  return (
    <section className="panel flight-recap">
      <p className="eyebrow">{recap.cups.some(cup => cup.bottle) ? "REVEALED ROUND RESULTS" : "BLIND ROUND RESULTS"}</p>
      <h3>{flight.name}</h3>
      <div className="recap-highlights">
        <div><span>{leaders.length === 1 ? "Leading pour" : "Joint leaders"}</span><strong>{leaders.map(cup => `Pour ${cup.cup}`).join(", ")}</strong></div>
        <div><span>Round score</span><strong>{leaders[0]?.score.toFixed(2)}<small> / 100</small></strong></div>
        {modern && !flight.runoff && <div><span>Advancement points earned</span><strong>+{leaders[0]?.advancementPoints}</strong></div>}
      </div>
      {modern && !flight.runoff && <p className="fine">{decisions ? "Another Round earns 80 points; Pass earns 0. " : "Unique preference ranks contribute up to 80 points. "}The original four profile ratings contribute up to 20 points. Scores below are averages across all tasters.</p>}
      <div className="table-scroll">
        <table>
          <caption>{decisions ? "Decisions and opening scores" : "Round standings"}</caption>
          <thead><tr><th scope="col">Place</th><th scope="col">Pour</th>{modern && !flight.runoff && <th scope="col">Overall points</th>}<th scope="col">Round / 100</th>
            {modern && !flight.runoff && <><th scope="col">{decisions ? "Decision / 80" : "Ranking / 80"}</th><th scope="col">Profile / 20</th><th scope="col">Advancement</th></>}
            <th scope="col">{decisions ? "Another Round" : "First"}</th><th scope="col">{decisions ? "Pass" : "Last"}</th>
          </tr></thead>
          <tbody>{recap.cups.map(cup => <tr key={cup.cup}>
            <td className="place">{cup.place}</td>
            <th scope="row">Pour {cup.cup}{cup.bottle && <div className="flight-recap-identity"><div>{cup.bottle}</div>{cup.owner && <ResultPerson {...(people[cup.ownerParticipantId ?? ""] ?? { name: cup.owner })} />}</div>}</th>
            {modern && !flight.runoff && <td><strong>{(cup.score + cup.advancementPoints).toFixed(2)}</strong></td>}
            <td><strong>{cup.score.toFixed(2)}</strong></td>
            {modern && !flight.runoff && <><td>{cup.preferencePoints.toFixed(2)}</td><td>{cup.profileScore.toFixed(2)}</td><td>+{cup.advancementPoints}</td></>}
            <td>{decisions ? cup.anotherRounds : cup.first}</td><td>{decisions ? cup.passes : cup.last}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {splitCups.map(cup => <p key={cup.cup} className="notice"><strong>Split opinions on Pour {cup.cup}.</strong> {decisions ? `${cup.anotherRounds} chose Another Round and ${cup.passes} chose Pass.` : `${cup.first} ranked it first and ${cup.last} ranked it last.`}</p>)}
      {!flight.runoff && <details><summary>Compare average profile ratings</summary><div className="table-scroll"><table>
        <caption>{modern ? "Original Round 1 ratings carried forward · out of 5" : "Attribute averages · out of 10"}</caption>
        <thead><tr><th scope="col">Pour</th>{["Aroma", "Flavor", "Smoothness", "Enjoyment"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{cups.map(cup => <tr key={cup.cup}><th scope="row">Pour {cup.cup}</th>{["aroma", "flavor", "smoothness", "enjoyment"].map(key => <td key={key}>{cup.ratings[key]?.toFixed(2)}</td>)}</tr>)}</tbody>
      </table></div></details>}
      <details><summary>{decisions ? "See everyone’s decisions and scores" : "See everyone’s rankings and scores"}</summary>
        <div className="table-scroll"><table>
          <caption>{decisions ? "Each taster’s decision and round score" : "Rank and round score · rank 1 is favorite"}</caption>
          <thead><tr><th scope="col">Taster</th>{cups.map(cup => <th scope="col" key={cup.cup}>Pour {cup.cup}</th>)}</tr></thead>
          <tbody>{recap.rankings.map(ballot => <tr key={ballot.participantId}>
            <th scope="row"><ResultPerson {...(people[ballot.participantId] ?? { name: ballot.taster })} /></th>
            {cups.map(cup => { const entry = ballot.entries[cup.cup]; return <td key={cup.cup}>{entry ? <>{decisions ? entry.anotherRound ? "Another Round" : "Pass" : `#${entry.rank}`}<small className="flight-recap-identity">{entry.score.toFixed(2)} round pts</small>{modern && !flight.runoff && <small className="flight-recap-identity">Profile {entry.profileScore.toFixed(2)} / 20</small>}</> : "—"}</td>; })}
          </tr>)}</tbody>
        </table></div>
      </details>
    </section>
  );
}
