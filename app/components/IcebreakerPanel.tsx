"use client";
import AwardIcon from "./AwardIcon";
import PreparationProgress from "./PreparationProgress";
import RoundTimer from "./RoundTimer";
import {useEffect,useRef,useState} from "react";
import type {Snapshot,Command} from "@/lib/engine";
import {COLAS,type Cola} from "@/lib/colas";
import {request} from "@/lib/browser";
import ResultPerson from "./ResultPerson";
export default function IcebreakerPanel({event,busy,send,refresh,onContinue,preview=false}:{event:Snapshot;busy:boolean;send:(c:Command)=>Promise<void>;refresh:()=>Promise<void>;onContinue?:()=>void;preview?:boolean}) {
 const ice=event.icebreaker;
 const [guesses,setGuesses]=useState<string[]>(["","",""]),[ready,setReady]=useState(false);
 const reported=useRef(false);
 const storageKey=`blindcap:icebreaker:${event.id}:${event.participantId ?? "preview"}`;
 useEffect(()=>{let saved:string[]|undefined;try{saved=JSON.parse(localStorage.getItem(storageKey)??"null");}catch{}setGuesses(ice?.myGuesses ?? (Array.isArray(saved)&&saved.length===3?saved:["","",""]));setReady(true);reported.current=false;},[storageKey]);
 useEffect(()=>{if(ready&&!preview)try{localStorage.setItem(storageKey,JSON.stringify(guesses));}catch{}},[ready,guesses,storageKey,preview]);
 if(!ice)return null;
 const revealed=ice.status==="revealed",admin=event.admin&&!preview;
 const complete=guesses.every(guess=>COLAS.includes(guess as Cola))&&new Set(guesses).size===3;
 function change(index:number,value:string){setGuesses(current=>current.map((guess,i)=>i===index?value:guess));if(!reported.current && event.participantId && !preview){reported.current=true;request(`/api/events/${event.id}`,{type:"icebreaker-progress",revision:event.revision}).then(()=>refresh()).catch(()=>{reported.current=false;});}}
 const person=(id:string)=>event.resultPeople[id] ?? {name:event.participants.find(p=>p.id===id)?.name ?? "Taster"};
 const steve=event.participants.find(p=>(event.resultPeople[p.id]?.fullName ?? person(p.id).name).trim().replace(/\s+/g," ").toLowerCase()==="steve barth");
 const steveResult=ice.results?.find(row=>row.participantId===steve?.id);
 const pepsiPick=steveResult?.picks.find(pick=>pick.actual==="Pepsi");
 return <div className="icebreaker-panel">
 {revealed && steve && pepsiPick && <aside className={`pepsi-miss-announcement${pepsiPick.correct?" pepsi-check-success":""}`} role="status" aria-live="polite" aria-atomic="true" aria-labelledby="pepsi-check-heading">
   {pepsiPick.correct?<span className="pepsi-check-mark" role="img" aria-label="Pepsi identified correctly">✓</span>:<AwardIcon kind="pepsi-miss"/>}
   <div><p className="eyebrow">{pepsiPick.correct?"THE PEPSI CHECK":"THE “PEPSI MISS” AWARD"}</p><h2 id="pepsi-check-heading">{pepsiPick.correct?"Congrats, Steve—you can keep your job!":"Steve Barth missed Pepsi!"}</h2>
   {pepsiPick.correct?<p>Pepsi identified correctly. Crisis averted.</p>:<><p>He works for Pepsi. Tonight, Pepsi worked undercover.</p>
   <p>Steve called the Pepsi cup <strong>{pepsiPick.selected}</strong>. A new addition to the trophy case—and a story for next year.</p></>}
   <ResultPerson {...person(steve.id)}/></div>
 </aside>}
  {ice.status==="waiting"&&<PreparationProgress progress={event.preparationProgress}/>}
 {admin && ice.status==="waiting" && <div className="host-start-action"><p>Serve the three cups, then open the challenge for everyone.</p><button type="button" disabled={busy||event.phase==="setup"||(event.workflowVersion===2&&!event.preparationProgress?.ready)} onClick={()=>send({type:"icebreaker-start"})}>START Ice Breaker</button></div>}
 <section className="panel"><p className="eyebrow">ICE BREAKER</p><h2>{ice.status === "waiting" && !admin ? "A surprise before Round 1" : "Ice Breaker"}</h2>
 {(ice.status !== "waiting" || admin) && <><p>There are three colas to blind taste: Coke (Coca-Cola), Pepsi, and RC Cola. Taste Cups 1, 2, and 3, then select which cola you believe matches each cup and submit your picks.</p><p>Use each cola once. Choices already selected are greyed out in the other cups. Complete all three matches to submit. One point for each correct match; most correct wins, with ties sharing the win.</p><p className="fine">This warm-up does not affect bourbon scores or awards.</p></>}
 {ice.status==="waiting" && !admin && <p className="notice">Wait for your host to start the Ice Breaker. Your screen will update with the challenge and directions when it begins.</p>}
 {admin && !revealed && <>
  <h3>Taster progress · {ice.submitted}/{event.tasterCount} submitted</h3>
  <ul className="host-taster-list">{event.participants.map(p=>{const done=ice.submittedIds.includes(p.id),started=ice.startedIds.includes(p.id);return <li key={p.id}><span className={done?"host-status-done":started?"host-status-started":"host-status-waiting"}>{done?"☑":started?"●":"✕"}</span><ResultPerson {...person(p.id)}/><span>{done?"Submitted":started?"In progress":"Not started"}</span></li>;})}</ul>
  <details className="pour-sheet" open={ice.status==="waiting"}><summary>Host-only Ice Breaker pour sheet</summary><p>Hide the bottles. Use a separate set of cups numbered 1–3 for the cola challenge. Serve equal pours to every taster using these same assignments.</p><ol>{ice.pourGuide?.map(row=><li key={row.cup}><strong>Cup {row.cup}</strong> · {row.cola}</li>)}</ol><p>These cup numbers are for the icebreaker only. The bourbon pour sheet starts separately afterward.</p></details>

  {ice.status==="waiting" ? <button className="host-start-button" disabled={busy||event.phase==="setup"||(event.workflowVersion===2&&!event.preparationProgress?.ready)} onClick={()=>send({type:"icebreaker-start"})}>START Ice Breaker</button> : <button disabled={busy||ice.submitted!==event.tasterCount} onClick={()=>{if(window.confirm("Reveal the cola answers and everyone’s guesses? This cannot be hidden again."))void send({type:"icebreaker-reveal"});}}>Reveal Ice Breaker Results</button>}
 </>}
 <RoundTimer timing={ice.timing} running={ice.status==="open"} />
 {!admin&&ice.status==="open" && <p role="status">{ice.submitted} of {event.tasterCount} tasters submitted. Answers stay hidden until the host reveals.</p>}
 {ice.status==="open" && event.participantId && !preview && <form onSubmit={e=>{e.preventDefault();if(complete)void send({type:"icebreaker-ballot",guesses});}}>
  <h3>{ice.myGuesses?"Your submitted guesses":"Make your matches"}</h3>
  {([0,1,2]).map(index=><label className="icebreaker-choice" key={index}>Cup {index+1} · Mystery Cola<select value={guesses[index]} disabled={busy} onChange={e=>change(index,e.target.value)} required><option value="">Choose a cola</option>{COLAS.map(cola=><option key={cola} value={cola} disabled={guesses.some((guess,i)=>i!==index&&guess===cola)}>{cola}</option>)}</select></label>)}
  <p className="fine">Choose each cola once. You may revise your guesses until the host reveals.</p><button disabled={busy||!complete}>{ice.myGuesses?"Update my guesses":"Submit my guesses"}</button>
 </form>}
 {preview&&ice.status==="open" && <p>Each taster receives three cola dropdowns. This preview cannot submit guesses.</p>}
 </section>
 {revealed && <section className="panel"><p className="eyebrow">ICE BREAKER REVEAL</p><h2>{ice.results?.[0]?.correct ? `${ice.results.filter(row=>row.place===1).length>1?"Joint winners":"Winner"} · ${ice.results[0].correct} of 3 correct` : "The results are in"}</h2>
 <p>{ice.results?.filter(row=>row.place===1).map(row=>person(row.participantId).name).join(" · ")}</p>
 <div className="table-scroll"><table className="icebreaker-results"><thead><tr><th>Place</th><th>Taster</th>{[1,2,3].map(cup=><th key={cup}>Cup {cup}<small>{ice.results?.[0]?.picks[cup-1]?.actual}</small></th>)}<th>Correct / 3</th></tr></thead><tbody>{ice.results?.map(row=><tr key={row.participantId} className={row.participantId===steve?.id?"icebreaker-steve-row":undefined}><td>#{row.place}{row.place===1?" 🏆":""}</td><th scope="row"><ResultPerson {...person(row.participantId)}/></th>{row.picks.map(pick=><td key={pick.cup} className={pick.correct?"icebreaker-correct":"icebreaker-incorrect"}><strong>{pick.selected}</strong><small>{pick.correct?"✓ Correct":"✕ Incorrect"}</small></td>)}<td><strong>{row.correct} / 3</strong></td></tr>)}</tbody></table></div>
 {steve && steveResult && <aside className="icebreaker-spotlight"><h3>Steve Barth’s cola picks</h3><ResultPerson {...person(steve.id)}/><p>{steveResult.correct} of 3 correct.</p><ul>{steveResult.picks.map(pick=><li key={pick.cup}>Cup {pick.cup}: Steve picked <strong>{pick.selected}</strong> · {pick.correct?"✓ Correct":`✕ It was ${pick.actual}`}</li>)}</ul><p><strong>The Pepsi check:</strong> {steveResult.picks.find(pick=>pick.actual==="Pepsi")?.correct?"Steve identified Pepsi!":"Pepsi kept its disguise this time."}</p></aside>}
 {admin && onContinue && <button disabled={busy} onClick={onContinue}>{event.groups.every(group=>group.status==="waiting") ? "Continue to Round 1 · Bourbon tasting" : "Back to bourbon tasting"}</button>}
 {!admin && <p className="notice">The host will prepare the bourbon pours and start Round 1. Stay here; your screen will switch when it opens.</p>}
 </section>}
 </div>;
}
