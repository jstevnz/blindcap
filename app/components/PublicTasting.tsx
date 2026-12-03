import Image from "next/image";

const sampleResults = [
  { bottle: "Maple Ridge Reserve", pour: "2", rank: "1.33", score: "94.94", round: "84.67", ratings: [5, 5, 4, 4] },
  { bottle: "Stillwater Small Batch", pour: "1", rank: "1.67", score: "90.21", round: "70.33", ratings: [4, 4, 5, 4] },
  { bottle: "Red Oak Single Barrel", pour: "3", rank: "3.00", score: "71.62", round: "14.00", ratings: [4, 4, 3, 3] },
];

const tastingCriteria = ["Aroma", "Flavor", "Smoothness", "Overall enjoyment"];

export function SampleScorecard() {
  return (
    <aside className="sample-scorecard" aria-label="Sample final results">
      <p className="eyebrow">Sample reveal</p>
      <h2>Friday bourbon flight</h2>
      <p className="scorecard-note">Round 3 of 3 · Final Champions Pour · Three finalists</p>
      <ol className="sample-results">
        {sampleResults.map(({ bottle, pour, rank, score, round, ratings }, index) => (
          <li key={pour} className="sample-result">
            <div className="sample-result-heading">
              <div>
                <p className="sample-place">{index === 0 ? "1st · Winner" : index === 1 ? "2nd place" : "3rd place"}</p>
                <h3>{bottle}</h3>
                <p className="scorecard-note">Cup {pour} · Avg. rank {rank}</p>
              </div>
              <p className="sample-total"><strong>{score}</strong><span>overall points</span></p>
            </div>
            <p className="scorecard-note">Tasting score {round} / 100 · Championship band 67–100</p>
            <dl className="sample-ratings">
              {tastingCriteria.map((criterion, ratingIndex) => (
                <div key={criterion}>
                  <dt>{criterion}</dt>
                  <dd>{ratings[ratingIndex]}<span>/5</span></dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <p className="scorecard-note">
        Sample championship results. Original profile ratings contribute up to 20 points, ranking contributes up to 80, and advancement earns a higher scoring band within 0–100.
      </p>
    </aside>
  );
}

export function PublicTasting() {
  return (
    <>
      <section className="public-section round-walkthrough" id="play-a-round" aria-labelledby="round-heading">
        <div>
          <h2 id="round-heading">How a round is played</h2>
          <p>From the first mystery pour to the championship, everyone gets a say.</p>
          <ol className="round-steps">
            <li><h3>Taste every bottle.</h3><p>Everyone samples the full field in Round 1. Each bottle keeps the same Cup # throughout the tasting. Your host serves numbered cups while bottle names and owners stay hidden.</p></li>
            <li><h3>Another Round or Pass?</h3><p>Rate aroma, flavor, smoothness and enjoyment from 1 to 5. Those ratings contribute up to 20 points. Another Round adds 80 points; Pass adds zero. Choose either for as many pours as you like.</p></li>
            <li><h3>Rank the contenders.</h3><p>The highest opening scores advance. Rank the remaining pours once each, favorite first. Ranking contributes up to 80 points; your original profile ratings carry forward for 20.</p></li>
            <li><h3>Compare notes between rounds.</h3><p>Once the host closes a round, your blind cup comparison appears automatically. See your scores beside the group’s order, compare everyone’s decisions or rankings, and discuss the surprises while the host prepares the next round.</p></li>
            <li><h3>Crown a champion. Reveal the field.</h3><p>Rank the finalists with choices from “Promoted and Laid” to “Long Day Solid Pour.” Advancement earns a higher scoring band within 0–100, keeping finalists above earlier eliminations. The reveal connects every pour to its bottle and owner, with complete standings and awards.</p></li>
          </ol>
        </div>
        <div className="phone-previews" aria-label="BlindCap mobile screenshots using sample data">
          <figure>
            <div className="phone-frame">
              <Image src="/preview/mobile-bottle.jpg" width={375} height={812} alt="BlindCap on a phone, showing the form to enter your bottle, distillery and proof" />
            </div>
            <figcaption>Add a Bottle</figcaption>
          </figure>
          <figure>
            <div className="phone-frame">
              <div className="phone-ballot-preview" role="img" aria-label="BlindCap opening ballot with 1–5 profile ratings and an Another Round or Pass decision">
                <p className="eyebrow">BLINDCAP</p><strong>Round 1</strong><p>Everyone tastes every pour.</p>
                <div className="preview-pour"><strong>Cup 01 · Mystery Pour</strong>
                  {[['Aroma', 4], ['Flavor', 5], ['Smoothness', 4], ['Enjoyment', 5]].map(([label, value]) => <div className="preview-rating" key={label}><span>{label}</span><b>{value} / 5</b></div>)}
                  <p>Would you have another round?</p><div className="preview-decision">Another Round ✓</div><small>Profile 18 / 20 · Decision 80 / 80</small>
                </div>
                <div className="preview-pour"><strong>Cup 02 · Mystery Pour</strong><p>Rate each profile, then decide.</p></div>
              </div>
            </div>
            <figcaption>Score Mystery Pours</figcaption>
          </figure>
        </div>
      </section>
      <section className="public-section public-questions" id="questions" aria-labelledby="questions-heading">
        <h2 id="questions-heading">Common questions</h2>
        <div>
          <details><summary>How many tasters can join?</summary><p>Bourbon events support 2 to 16 tasters. Everyone starts with the full field. Groups of 2–4 then have a two-bottle championship; larger fields narrow through a ranking round first.</p></details>
          <details><summary>Do guests need to install anything?</summary><p>BlindCap runs in a browser. Open your invitation on your phone to join.</p></details>
          <details><summary>How do I host?</summary><p>Create a profile. Once an administrator approves it, you can create an event and invite your group.</p></details>
        </div>
      </section>
    </>
  );
}
