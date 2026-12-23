"use client";
import type {Snapshot} from "@/lib/engine";
import AwardIcon from "./AwardIcon";
import RevealedBottle from "./RevealedBottle";

export function announcementOrder(rows: NonNullable<Snapshot["results"]>) {
  const sorted=[...rows].sort((a,b)=>a.place-b.place||b.score-a.score);
  const winner=sorted[0],swill=sorted.at(-1);
  return {
    placements:sorted.filter(row=>row.place>=4&&row.bottleId!==swill?.bottleId).sort((a,b)=>b.place-a.place),
    swill,winner,
  };
}
const ordinal=(n:number)=>`${n}${n%100>=11&&n%100<=13?"th":n%10===1?"st":n%10===2?"nd":n%10===3?"rd":"th"}`;

export default function HostRevealSheet({event,busy,onReveal}:{event:Snapshot;busy:boolean;onReveal:()=>void}) {
  if(!event.admin||event.phase!=="complete"||event.revealed||!event.results?.length)return null;
  const {placements,swill,winner}=announcementOrder(event.results);
  const winnerAward=event.series?.winnerAward??"The Yorktown Tumbler",swillAward=event.series?.swillAward??"The SWILL Award";
  function identity(row:NonNullable<typeof winner>){
    const bottle=event.bottles.find(b=>b.id===row.bottleId);
    const ownerId=bottle&&"ownerId" in bottle?bottle.ownerId:undefined;
    const owner=ownerId?event.resultPeople[ownerId]??event.participants.find(p=>p.id===ownerId):undefined;
    return <RevealedBottle bottle={bottle&&"name" in bottle?bottle.name:"Bourbon"} person={owner}/>;
  }
  return <section className="panel host-reveal-sheet" aria-labelledby="reveal-sheet-heading">
    <p className="eyebrow">PRIVATE HOST PREVIEW · REVEAL SHEET</p>
    <h2 id="reveal-sheet-heading">A little suspense. Then the verdict.</h2>
    <p className="notice">Host only. Read these announcements aloud. Tasters stay blind until you press the final Reveal button.</p>
    <ol className="reveal-announcements" aria-label="Bottle announcement order">
      {placements.map(row=><li key={row.bottleId} data-place={row.place}>
        <p className="eyebrow">Announce {ordinal(row.place)} place</p>{identity(row)}
      </li>)}
      {swill&&<li className="reveal-announcement-award swill" data-place={swill.place}>
        <p className="eyebrow">{placements.length?"Next":"First"} · {swillAward}</p>
        {event.results.length>=4&&<p className="fine">Four bottles remain unannounced. Pause, then reveal the last-place bottle.</p>}
        <div className="reveal-award-identity"><AwardIcon kind="swill" seriesId={event.series?.id}/>{identity(swill)}</div>
      </li>}
      {winner&&<li className="reveal-announcement-award winner" data-place={winner.place}>
        <p className="eyebrow">The grand finale · {winnerAward}</p>
        <p className="fine">One last pause. Announce the champion.</p>
        <div className="reveal-award-identity"><AwardIcon kind="winner" seriesId={event.series?.id}/>{identity(winner)}</div>
      </li>}
    </ol>
    {event.results.length>2&&<p className="fine">{event.results.length>3?"Skip announcing second and third place.":"Skip announcing second place."} Everyone can see the full finishing order after the public reveal.</p>}
    <div className="reveal-sheet-publish"><strong>Finished the announcements?</strong><p>Now share the bottles, rankings and awards on everyone’s screen.</p>
      <button disabled={busy} onClick={onReveal}>Reveal bottles &amp; rankings to tasters</button>
    </div>
  </section>;
}
