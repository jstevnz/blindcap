"use client";
import {EVENT_PREPARATION_SIGNAL} from "@/lib/active-event-return";
import {bottleEligible} from "@/lib/event-details";
import {bottleDropOff} from "@/lib/bottle-drop-off";
import EventDetails from "./EventDetails";
import EventBrand from "./EventBrand";
import PreparationProgress from "./PreparationProgress";
import type {PreparationProgress as Progress} from "@/lib/preparation-progress";
import TasterPreparationSteps from "./TasterPreparationSteps";
import {useLiveRefresh} from "./useLiveRefresh";
import {mergePreparationProgress,type PreparationUpdate} from "@/lib/preparation-sync";
import {useEffect,useRef,useState} from "react";
import {request} from "@/lib/browser";
import BottleEntryForm,{type BottleInput} from "./BottleEntryForm";
type Welcome={canArrangeParticipants?:boolean;eventDetails?:import("@/lib/event-details").EventDetails;preparationProgress:Progress;seriesId?:string|null;icebreakerEnabled?:boolean;cupNumbering?:"fixed"|"round";roundFormat?:"head-to-head"|"three-round";scoringVersion?:number;eventType:string;id:string;title:string;phase:string;revision:number;accepted:boolean;participantId:string|null;logoUrl?:string|null;ownBottle:BottleInput|null;winnerAward:string;swillAward:string;admin:boolean;canConfirmDropoff:boolean;bottleDroppedOffAt:string|null};
export default function EventWelcome({id}:{id:string}){
 const [data,setData]=useState<Welcome|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const mutation=useRef(0);
 async function load(signal?:AbortSignal,generation=mutation.current){const value:Welcome=await request(`/api/events/${id}/enrollment`,{operation:'welcome'},{signal});if(!signal?.aborted&&generation===mutation.current)setData(old=>!old||value.revision>=old.revision?value:old);}
 useLiveRefresh(async(signal,reason)=>{
  const generation=mutation.current;
  try{
  if(!data||reason==='initial'||reason==='resume'){await load(signal,generation);if(!data)setError('');return;}
  const status:PreparationUpdate=await request(`/api/events/${id}/readiness`,undefined,{signal});
  if(signal.aborted||generation!==mutation.current||status.revision<data.revision)return;
  if(status.revision>data.revision||status.phase!==data.phase||status.accepted!==data.accepted)await load(signal,generation);
  else setData(old=>old?{...old,preparationProgress:mergePreparationProgress(old.preparationProgress,status.preparationProgress)}:old);
  }catch(error){if(!signal.aborted){const message=(error as Error).message;if(/sign in|not invited|approved profile/i.test(message)){setData(null);setError(message);}else if(!data)setError(message);}throw error;}
 },{scope:id,intervalMs:60000});
 useEffect(()=>{if(data?.accepted&&!data.canConfirmDropoff&&data.phase!=='setup')location.replace(`/event/${id}?resume=current`);},[data?.accepted,data?.canConfirmDropoff,data?.phase,id]);
 async function run(f:()=>Promise<void>){setBusy(true);mutation.current++;setError('');try{await f();await load();window.dispatchEvent(new Event(EVENT_PREPARATION_SIGNAL));}catch(e){setError((e as Error).message);await load().catch(()=>{});}finally{mutation.current++;setBusy(false);}}
 const bottleSubmitted=!!(data?.ownBottle?.name&&data.ownBottle.distillery&&data.ownBottle.proof&&bottleEligible(data.eventDetails,data.ownBottle)),droppedOff=!!data?.bottleDroppedOffAt;
 async function confirmDropoff(delivered:boolean){if(!data)return;if(!window.confirm(delivered?'Have you physically delivered this bottle, hidden in a bag with your name or initials on the bottle and bag?':'Mark this bottle as not dropped off yet?'))return;await run(async()=>{await request(`/api/events/${id}`,{type:'bottle-dropoff',revision:data.revision,delivered,confirmed:true});setNotice(delivered?'Bottle drop-off confirmed. You’re ready—wait for your host to start.':'Drop-off confirmation cleared. Confirm again once your bottle is delivered.');});}
 return <main className="event-main"><p className="eyebrow">WELCOME TO YOUR EVENT</p><EventBrand logoUrl={data?.logoUrl} title={data?.title??'Your event'} seriesId={data?.seriesId}/><h1>{data?.title??'Your invitation.'}</h1>
 {error&&<p className="error" role="alert">{error} <a href="/">Sign in or check your approval status →</a></p>}
 {!data&&!error&&<p role="status">Loading your next step…</p>}
 {data&&<>
  {data.canArrangeParticipants&&<p><a className="button secondary" href={`/event/${id}?participants=1`}>Manage participants & invitations →</a></p>}
  <PreparationProgress progress={data.preparationProgress}/>
  <EventDetails details={data.eventDetails}/>
  <section className="panel taster-next-step" id="your-next-step"><p className="eyebrow">YOUR NEXT STEP</p><h2>{!data.accepted?'Accept your invitation':!bottleSubmitted?'Submit your bottle':!droppedOff?'Confirm bottle drop-off':'You’re ready—waiting for the host'}</h2><TasterPreparationSteps accepted={data.accepted} bottleSubmitted={bottleSubmitted} bottleDroppedOff={droppedOff}/>
  {!data.accepted&&!data.admin?<><p>Accept your invitation, then tell us which bottle you plan to bring.</p><button disabled={busy} onClick={()=>run(async()=>{await request('/api/community',{operation:'accept',eventId:id,participantId:data.participantId});setNotice('Invitation accepted. Next, submit your bottle below.');})}>Accept invitation</button></>:data.accepted?<p>{!bottleSubmitted?'Enter the bottle name, distillery and proof below.':!droppedOff?'Your bottle details are saved. Deliver your bottle hidden in a bag, then confirm delivery below.':'Your bottle and drop-off are confirmed. Keep this event open; it will take you into the tasting when the host begins.'}</p>:<p>You can manage participant submissions from your host controls.</p>}
  </section>
  {data.accepted&&<>
   <section className="panel" id="submit-bottle"><p className="eyebrow">STEP 2 · YOUR BOTTLE</p><h2>{bottleSubmitted?'Bottle details saved':'The bottle you plan to bring'}</h2>
   {data.ownBottle&&<div className="submitted-bottle"><strong>{data.ownBottle.name}</strong><span>{data.ownBottle.distillery} · {data.ownBottle.proof} proof</span></div>}
   {data.phase==='setup'&&(bottleSubmitted?<details><summary>Edit your bottle details</summary><p className="fine">Changing bottle details clears the drop-off confirmation so you can confirm the updated bottle has been delivered.</p><BottleEntryForm bourbonOnly={data.eventDetails?.bourbonOnly} key={`${data.ownBottle?.name}:${data.ownBottle?.proof}`} initial={data.ownBottle} busy={busy} onSave={values=>run(async()=>{await request(`/api/events/${id}`,{type:'bottle-entry',revision:data.revision,...values});setNotice('Bottle details saved. Confirm drop-off below once the bottle is physically delivered.');})}/></details>:<BottleEntryForm bourbonOnly={data.eventDetails?.bourbonOnly} initial={data.ownBottle} busy={busy} onSave={values=>run(async()=>{await request(`/api/events/${id}`,{type:'bottle-entry',revision:data.revision,...values});setNotice('Bottle details saved. Next, deliver your bottle and confirm drop-off below.');})}/>)}
   {data.phase!=='setup'&&<p className="fine">Ask the host if your bottle details need a last-minute correction.</p>}
   </section>
   <section className={`panel bottle-dropoff${droppedOff?' is-complete':''}`} id="bottle-drop-off"><p className="eyebrow">STEP 3 · PHYSICAL BOTTLE DELIVERY</p><h2>{droppedOff?'✓ Bottle drop-off confirmed':'Drop off your bottle, then confirm'}</h2><p>{bottleDropOff}</p>
    {droppedOff?<><p role="status">Your physical bottle delivery is recorded. You’re ready for the event.</p>{data.canConfirmDropoff&&<button className="secondary" disabled={busy} onClick={()=>confirmDropoff(false)}>Undo drop-off confirmation</button>}</>:<><p className="fine">Only confirm after you have physically delivered the bottle. Saving its details does not confirm delivery.</p><button disabled={busy||!bottleSubmitted||!data.canConfirmDropoff} onClick={()=>confirmDropoff(true)}>{busy?'Saving…':'Confirm bottle drop-off'}</button>{!bottleSubmitted&&<p className="fine">Submit your bottle details first to unlock confirmation.</p>}</>}
   </section>
  </>}

  <section className="panel"><details><summary>About this event & tasting rules</summary><p>Each participant brings one bottle and judges every round, including their own anonymous bottle. Bottle identities stay hidden from other tasters until The Reveal.</p>{data.icebreakerEnabled&&<p>This event includes an Ice Breaker before bourbon Round 1. Your host will introduce the challenge when it begins.</p>}{data.eventType==='bourbon-tasting'&&<>              <details>
                <summary>Bourbon Tasting rules</summary>
                {data.scoringVersion === 2 ? <>
                  <p>Everyone tastes every bottle in Round 1. {data.cupNumbering==="round"&&<>Cup numbers restart at 1 and bottles are randomized again each round; scores stay with the bourbon. </>}Rate aroma, flavor, smoothness and enjoyment from 1–5, contributing up to 20 points. Choose Another Round for 80 points or Pass for zero. Any number of pours can receive either decision.</p>
                  <p>{data.roundFormat==="head-to-head"?"The field halves each round, rounding up, until two bourbons remain for a head-to-head Championship Pour. A 12-bottle event goes 12 → 6 → 3 → 2. Intermediate rounds with four or more use Another Round / Pass. With three remaining, rank 1: Top Shelf, 2: Solid Pour, 3: Last Call. The championship keeps its existing occasion-based rankings. Decisions or ranks contribute 80 points, with your original profile ratings carried forward for 20.":data.roundFormat==="three-round"?"Everyone tastes the full field in Round 1. With more than four bottles, the top half advances to Round 2, rounding up, then the top half of that round advances to the Final Champions Pour. A 12-bottle event goes 12 → 6 → 3; a 16-bottle event goes 16 → 8 → 4. With 2–4 bottles, Round 2 is the two-bottle final. Intermediate rounds with four or more use Another Round / Pass; an intermediate three-bottle round uses unique rankings. The championship uses unique rankings. Decisions or rankings contribute up to 80 points, with your original profile ratings carried forward for 20. There is no extra head-to-head round after the championship.":"With 2–4 bottles, Round 2 is the two-bottle final. Larger events follow their recorded three-round format. Rank later rounds once each, with original profile ratings carried forward."}</p>
                  <p>Advancement earns a higher scoring band within 0–100. The Final Champions Pour winner earns {data.winnerAward}, and last across the full field earns {data.swillAward}. Earlier rounds show blind cup comparisons between rounds. After the Final Champions Pour, wait for the host’s announcement; championship comparisons become available at The Reveal. The Reveal stays locked with a yellow waiting icon until the host reveals the results. It then shows a green check; open it to see bottle names, owners, final rankings and awards.</p>
                </> : <p>Rank every pour once and rate each attribute from 1 to 10. Preference contributes 80%, with 20% for the four tasting attributes. Your host controls round advancement and the final reveal.</p>}
                {data.accepted && (
                  <a href={`/event/${id}/rules`}>
                    Read the complete event rules →
                  </a>
                )}
              </details></>}</details></section>
 </>}
 {notice&&<p className="notice" role="status">{notice}</p>}<p><a href="/">← Home</a></p></main>;
}
