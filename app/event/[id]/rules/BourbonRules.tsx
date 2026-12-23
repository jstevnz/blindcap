import EventBrand from "@/app/components/EventBrand";
import EventSteps from "@/app/components/EventSteps";
import { tournamentPlan } from "@/lib/tournament";
import { roundTitle } from "@/lib/rounds";
import LegacyBourbonRules from "./LegacyBourbonRules";

type Props = { seriesId?:string|null; seriesTitle?:string; logoUrl?:string|null; eventId: string; title: string; winnerAward: string; swillAward: string; scoringVersion?: number; tasterCount: number; roundFormat?:"head-to-head"|"three-round"; cupNumbering?: "fixed" | "round" };
export default function BourbonRules(props: Props) {
  if (props.scoringVersion !== 2) return <LegacyBourbonRules {...props} />;
  const plan = tournamentPlan(props.tasterCount, 2,props.roundFormat);
  return <main className="narrow">
    <EventBrand logoUrl={props.logoUrl} title={props.seriesTitle ?? props.title} seriesId={props.seriesId} />
    <p className="eyebrow">BOURBON TASTING RULES</p><h1>Every pour gets a chance.</h1><p>{props.title}</p>
    <section className="panel">
      <h2>The field</h2>
      <p>Each of the {props.tasterCount} tasters brings one bottle. Everyone tastes every bottle in Round 1, including their own anonymous entry. Each taster has equal influence. {props.cupNumbering === "fixed" ? "The host assigns each bottle a random Cup # once. Advancing bottles and tie-breaks keep that number throughout the tasting, and the private cup guide identifies which cups to serve each round." : props.cupNumbering === "round" ? "Cup numbers restart at 1 and bottles are randomly reassigned each round. Scores and Round 1 profile ratings stay with the bourbon. Use only the current round’s pour sheet; tie-breaks retain that round’s cup numbers." : "This tasting uses its recorded cup assignments for each round. The host’s private guide and round recaps identify the correct Cup #."}</p>
      <EventSteps plan={plan} />
      <h2>{roundTitle({ plan }, "opening")} · Another Round or Pass</h2>
      <p>Rate aroma, flavor, smoothness and overall enjoyment from 1 to 5. Each rating contributes its number of points, up to five each and 20 in total. Choose Another Round for 80 points or Pass for zero. You may choose Another Round for every bottle, Pass for every bottle, or any combination. Decisions are votes that contribute to the score; total scores determine which bottles advance.</p>
      {(["semifinal","contender"] as const).filter(stage=>plan[stage]?.length).map(stage=><section key={stage}><h2>{roundTitle({plan},stage)}</h2>{!!props.roundFormat&&plan[stage]![0]!==3?<p>Choose Another Round for 80 points or Pass for zero for every pour. Your original four profile ratings carry forward for up to 20 points. Any number of pours may receive either choice. Total scores determine which bottles advance.</p>:<p>Rank every remaining pour once. {props.roundFormat?"1: Top Shelf · 2: Solid Pour · 3: Last Call. ":""}Used ranks are disabled. First earns 80 preference points, last earns zero, and intermediate ranks are evenly spaced. Your original profile ratings carry forward for the remaining 20 points.</p>}</section>)}
      <h2>{roundTitle({ plan }, "final")}</h2>
      <p>{props.roundFormat==="head-to-head"?"The championship is always head-to-head between two bourbons. ":""}Rank the finalists once each. The scoring remains 80 preference points plus the original 20 profile points.</p>
      <h2>Sharing the suspense</h2>
      <p>All tasters must submit before a round can close. You may edit your ballot until then. Closing an earlier round automatically shows a blind comparison to every taster. Your cups and the group’s cups are listed by score from highest to lowest. See your decisions or ranks beside each cup’s group place and score, plus how many people ranked it first or last. Decision rounds show Another Round and Pass counts. Additional score details and other tasters’ comparisons can be expanded. Only Cup # identifies bottles. The next round begins when the host opens it. After the championship, tasters wait while the host finalizes results; championship comparisons stay hidden until The Reveal.</p>
      <h2>Overall standings and awards</h2>
      <p>Round tasting scores are averaged across all tasters, out of 100. Overall competition scores also stay within 0–100. {props.roundFormat==="head-to-head"&&<>In four-round events, the bands are 0–24, 25–49, 50–74 and 75–100, respectively. </>}In three-round events, Round 1 eliminations score within 0–33, Round 2 eliminations within 34–66, and Final Champions Pour finalists within 67–100. In two-round events, Round 1 eliminations score within 0–49 and finalists within 50–100. The last round’s tasting score sets the position within the earned band: band minimum + (tasting score ÷ 100 × band width).</p>
      <p>The Final Champions Pour winner is always first overall. All finalists finish above earlier eliminations. The final table lists every bottle from first to last, with round scores, earned scoring bands and overall scores. First earns {props.winnerAward}; last across the entire field earns {props.swillAward}.</p>
      <h2>Ties</h2>
      <p>Equal round scores are compared by preference contribution, then original enjoyment rating. An unresolved qualification tie requires a blind ranking-only runoff. Unresolved finishing ties also use blind runoffs to assign every finishing place. Runoffs resolve order without changing earned tasting scores or scoring bands. Placement uses full precision; displayed scores may look equal after rounding. Earlier preference scores are not added back into Final Champions Pour scores. Original Round 1 profile ratings continue contributing 20% in every round and remain saved in your tasting history.</p>
      <h2>The Reveal</h2>
      <p>The host reveals bottle names and owners only after the Final Champions Pour and tie-breaks are complete. Every round recap then shows which bottle and participant were behind each pour. Expand Championship round results below the final standings to revisit the championship comparison. Your individual attribute ratings remain in your private tasting journal; shared recaps show their combined profile contribution and group averages.</p>
    </section>
    <a href={`/event/${props.eventId}`}>← Back to your event</a>
  </main>;
}
