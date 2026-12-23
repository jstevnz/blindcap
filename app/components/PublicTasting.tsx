import Image from "next/image";
import RevealedBottle from "./RevealedBottle";
import FinalScore from "./FinalScore";

const sampleResults = [
  { bottle: "Maple Ridge Reserve", pour: 2, name: "Alex Morgan", score: 94.94, round: 84.67 },
  { bottle: "Stillwater Small Batch", pour: 1, name: "Jamie Carter", score: 90.21, round: 70.33 },
  { bottle: "Red Oak Single Barrel", pour: 3, name: "Taylor Brooks", score: 71.62, round: 14 },
];

export function SampleScorecard() {
  return (
    <aside className="sample-scorecard" aria-label="Sample final results">
      <p className="eyebrow">Sample reveal</p>
      <h2>Friday bourbon flight</h2>
      <p className="scorecard-note">Round 3 of 3 · Final Champions Pour · Final overall standings</p>
      <ol className="sample-results">
        {sampleResults.map(({ bottle, pour, name, score, round }, index) => (
          <li key={pour} className="sample-result">
            <p className="sample-place">{index === 0 ? "1st · Winner" : index === 1 ? "2nd place" : "3rd place"}</p>
            <div className="sample-result-heading">
              <RevealedBottle bottle={bottle} person={{ name }} />
              <FinalScore modern result={{ bottleId: String(pour), place: index+1, tier: "final", score, roundScore:round, scoreBand:[67,100], preference:0, enjoyment:0, stages:{opening:88,semifinal:86,final:round} }} />
            </div>
          </li>
        ))}
      </ol>
      <p className="scorecard-note">
        Sample final results · scores out of 100.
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
          <p>From Round 1 to the Final Champions Pour, everyone gets a say.</p>
          <ol className="round-steps">
            <li><h3>Taste every bottle.</h3><p>Everyone samples the full field in Round 1. Cup numbers restart at 1 and bottles are randomly reassigned each round. Scores stay with the bourbon. Your host serves numbered cups while bottle names and owners stay hidden.</p></li>
            <li><h3>Another Round or Pass?</h3><p>Rate aroma, flavor, smoothness and enjoyment from 1 to 5. Those ratings contribute up to 20 points. Another Round adds 80 points; Pass adds zero. Choose either for as many pours as you like.</p></li>
            <li><h3>Rank the contenders.</h3><p>For larger events, the top half advances to Round 2, rounding up. In an intermediate round with four or more pours, choose Another Round or Pass; with three, use each preference rank once. Decisions or ranks contribute up to 80 points; original profile ratings carry forward for 20. The top half then advances to the Final Champions Pour.</p></li>
            <li><h3>Compare notes between rounds.</h3><p>After earlier rounds, your blind cup comparison appears automatically. See your scores beside the group’s order, compare everyone’s decisions or rankings, and discuss the surprises while the host prepares the next round with a new, randomized cup guide.</p></li>
            <li><h3>Crown a champion. Reveal the field.</h3><p>Rank the finalists, favorite first. Advancement earns a higher scoring band within 0–100, keeping finalists above earlier eliminations. Wait for your host’s announcement after the championship. The reveal connects every pour to its bottle and owner, with complete standings, awards, and optional championship round results.</p></li>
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
          <details><summary>How many tasters can join?</summary><p>Bourbon events support 2 to 16 tasters. Everyone starts with the full field. With 2–4 bottles, Round 2 of 2 is the two-bottle Final Champions Pour. For larger fields, the top half advances to Round 2, rounding up, then the top half advances to the championship. A 12-bottle event goes 12 → 6 → 3, and a 16-bottle event goes 16 → 8 → 4. There is no extra round after the championship. The Reveal is the final step, unlocked by the host.</p></details>
          <details><summary>Do guests need to install anything?</summary><p>BlindCap runs in a browser. Open your invitation on your phone to join.</p></details>
          <details><summary>How do I host?</summary><p>Create a profile. Once an administrator approves it, you can create an event and invite your group.</p></details>
        </div>
      </section>
    </>
  );
}
