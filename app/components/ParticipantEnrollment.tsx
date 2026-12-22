"use client";
import PreparationProgress from "./PreparationProgress";
import ReplacementPours from "./ReplacementPours";
import WithdrawnPours from "./WithdrawnPours";
import RosterContingency from "./RosterContingency";
import { useEffect, useState } from "react";
import type { Snapshot, Command } from "@/lib/engine";
import { request } from "@/lib/browser";
import HostPreparation from "./HostPreparation";
import PhysicalMailingList from "./PhysicalMailingList";
import BottleEntryForm from "./BottleEntryForm";
type Profile = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};
type Seat={firstName:string;lastName:string;email:string;accountId?:string};
function ParticipantSlot({slot,seat,onChange,selected,locked,eventId,busy}:{slot:number;seat:Seat;onChange:(seat:Seat)=>void;selected:Set<string>;locked:boolean;eventId:string;busy:boolean}){
 const [query,setQuery]=useState(""),[results,setResults]=useState<Profile[]>([]),[manual,setManual]=useState(!seat.accountId&&!!seat.firstName),[error,setError]=useState("");
 useEffect(()=>{if(query.trim().length<2){setResults([]);return;}let active=true;const timer=setTimeout(()=>request(`/api/events/${eventId}/enrollment`,{operation:"search",query}).then(d=>{if(active)setResults(d.profiles);}).catch(e=>{if(active)setError(e.message);}),300);return()=>{active=false;clearTimeout(timer);};},[query,eventId]);
 async function choose(id:string){try{const d=await request(`/api/events/${eventId}/enrollment`,{operation:"profile",profileId:id});onChange({firstName:d.profile.firstName,lastName:d.profile.lastName,email:d.profile.email,accountId:id});setQuery("");setResults([]);setManual(false);}catch(e){setError((e as Error).message);}}
 return <fieldset disabled={locked||busy}><legend>Participant {slot+1}</legend>
 {!locked&&<><label>Search approved profiles<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="First or last name" maxLength={80}/></label>{results.map(p=><button type="button" key={p.id} className="secondary search-result" disabled={busy||selected.has(p.id)} onClick={()=>choose(p.id)}>{[p.firstName,p.lastName].filter(Boolean).join(" ")}{selected.has(p.id)?" · Already selected":""}</button>)}<button type="button" className="text-button" onClick={()=>{setManual(!manual);onChange({firstName:"",lastName:"",email:""});setQuery("");}}>{manual?"Choose a profile instead":"Enter a participant manually"}</button></>}
 {(seat.accountId||manual||locked)&&<><label>First name<input required readOnly={!manual} value={seat.firstName} onChange={e=>onChange({...seat,firstName:e.target.value})} maxLength={100}/></label><label>Last name<input required readOnly={!manual} value={seat.lastName} onChange={e=>onChange({...seat,lastName:e.target.value})} maxLength={100}/></label><label>Email<input type="email" required readOnly={!manual} value={seat.email} onChange={e=>onChange({...seat,email:e.target.value})} maxLength={254}/></label></>}{error&&<p role="alert" className="error">{error}</p>}</fieldset>;
}
export default function ParticipantEnrollment({
  e,
  send,
  refresh,
  busy,
  rosterOnly=false,
}: {
  e: Snapshot & {
    enrollmentProgress?: { confirmed: number; complete: number } | null;
  };
  send: (c: Command) => Promise<void>;
  refresh: () => Promise<void>;
  busy: boolean;
  rosterOnly?:boolean;
}) {
  const initialSeats=()=>Array.from({length:e.tasterCount},(_,slot)=>{const p=e.participants.find((p,i)=>("slot" in p?p.slot:i)===slot) as any;return {firstName:p?.firstName??"",lastName:p?.lastName??"",email:p?.email??"",...(p?.accountId?{accountId:p.accountId}:{})} as Seat;});
  const [seats,setSeats]=useState<Seat[]>(initialSeats),[editing,setEditing]=useState(e.participants.length!==e.tasterCount),[saving,setSaving]=useState(false);
  const locked=e.phase!=="setup"||!editing;
  async function saveRoster(){setSaving(true);setError("");try{await send({type:"roster-save",seats});setEditing(false);setNotice("All participants saved. You can now send invitations.");}catch(err){setError((err as Error).message);}finally{setSaving(false);}}
  const [emailBusy, setEmailBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  async function invite() {
    setEmailBusy(true);
    setError("");
    try {
      if (!e.rosterInvited) {
        await send({ type: "invite-roster" });
      }
      const r = await request(`/api/events/${e.id}/enrollment`, {
        operation: "send",
      });
      setNotice(
        `${r.sent} invitations accepted for email delivery. ${r.failed} need retrying.`,
      );
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEmailBusy(false);
    }
  }
  async function confirmAcceptance(participantId:string,name:string){
    if(!window.confirm(`Confirm that ${name} is attending? This accepts their invitation on their behalf.`))return;
    setEmailBusy(true);setError("");
    try{await request(`/api/events/${e.id}/enrollment`,{operation:"host-accept",participantId,confirmed:true});await refresh();setNotice(`Attendance confirmed for ${name}.`);}catch(err){setError((err as Error).message);}finally{setEmailBusy(false);}
  }
  const complete = e.preparationProgress?.submitted ?? e.bottles.filter(
      (b) => "name" in b && b.name && b.distillery && b.proof,
    ).length,
    confirmed = e.enrollmentProgress?.confirmed ?? e.preparationProgress?.accepted ?? 0;
  const simplified = !!e.rosterInvited && confirmed === e.tasterCount && complete === e.tasterCount;
  const startAction = !rosterOnly && e.phase === "setup" && e.rosterInvited ? <div className="host-start-action"><p>{e.preparationProgress?.ready ? "Everyone is ready. Review your pours, then begin." : "Confirm every bottle drop-off to enable Start Event."}</p><button type="button" disabled={busy || saving || editing || !e.preparationProgress?.ready || confirmed !== e.tasterCount || complete !== e.tasterCount} onClick={()=>{if(window.confirm("Start the event? Your cup assignments will be kept. You will open the Ice Breaker or Round 1 next."))void send({type:"start"});}}>Start Event →</button></div> : null;
  return (
    <>
      {!rosterOnly&&<div id="host-pour-sheets">{startAction}</div>}
      {e.rosterInvited&&<PreparationProgress progress={e.preparationProgress}/>}
      {!rosterOnly&&!editing&&!saving&&<HostPreparation event={e} />}

      <details className="panel host-prep-tools" open={!simplified || editing}><summary>Participants & invitation tools</summary>
        <p className="eyebrow">1 / SELECT PARTICIPANTS</p>
        <h2>Your invited group</h2>
        <p>
          Select your group, then save all participants below. Email is filled
          only after selection. Manual participants receive a signup invitation;
          their seat connects after email verification and community approval.
        </p>
        {!rosterOnly&&<RosterContingency event={e} send={send} busy={busy||emailBusy||saving}/>}
        {!rosterOnly&&editing&&e.participants.length>0&&<p className="fine">Withdrawal changes apply to saved participants. Save or cancel any unfinished participant edits before changing the group.</p>}
        {!rosterOnly&&e.groups.every(g=>g.status==="waiting")&&<WithdrawnPours removed={e.withdrawnPours}/> }
        {!rosterOnly&&<ReplacementPours event={e}/>}
        <div className="setup-grid">{seats.map((seat,slot)=><ParticipantSlot key={slot} slot={slot} seat={seat} onChange={value=>setSeats(rows=>rows.map((r,i)=>i===slot?value:r))} selected={new Set(seats.filter((_,i)=>i!==slot).flatMap(r=>r.accountId?[r.accountId]:[]))} locked={locked} eventId={e.id} busy={busy||emailBusy||saving}/>)}</div>
        <div className="participant-enrollment-actions">
        {e.phase==="setup"&&<div className="participant-save-actions">{editing?<button type="button" disabled={busy||saving||emailBusy||seats.some(s=>!s.firstName.trim()||!s.lastName.trim()||!s.email.trim())} onClick={saveRoster}>{saving?"Saving…":"Save participants"}</button>:<><p role="status">✓ All participants saved</p><button type="button" className="secondary" disabled={busy||emailBusy} onClick={()=>{setSeats(initialSeats());setEditing(true);setNotice("");}}>Edit participants</button></>}</div>}
        {e.phase === "setup" && (
          <button
            disabled={
              busy ||
              emailBusy ||
              e.participants.length !== e.tasterCount ||
              editing || saving
            }
            onClick={invite}
          >
            {emailBusy
              ? "Sending…"
              : e.rosterInvited
                ? "Retry unsent invitations"
                : "Send email invitations to the group"}
          </button>
        )}
        </div>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </details>
      {!rosterOnly&&e.participants.length === e.tasterCount && !editing && !saving && <details className="panel host-prep-tools"><summary>Physical mailing list</summary><PhysicalMailingList id={e.id} /></details>}
      {!rosterOnly&&e.rosterInvited && (
        <details className="panel host-prep-tools" open={!simplified}><summary>Bottle details & corrections</summary>
          <p className="eyebrow">2 / CONFIRM BOTTLES</p>
          <h2>Participant bottle details</h2>
          <p>
            {confirmed}/{e.tasterCount} participants confirmed · {complete}/
            {e.tasterCount} bottles complete · {e.participants.filter(p=>'bottleDroppedOffAt' in p&&p.bottleDroppedOffAt).length}/{e.tasterCount} drop-offs confirmed. Participants enter their own
            details. You can fill blanks or make corrections before tasting
            starts.
          </p>
          {e.canAdjustRoster&&<div className="host-acceptance-list"><h3>Invitation acceptance</h3>{e.participants.map(p=>{const accepted=e.preparationProgress?.rows.find(row=>row.participantId===p.id)?.accepted;return <div className="invite-row" key={p.id}><strong>{p.name}</strong>{accepted?<span> · ✓ Accepted</span>:<><span> · Awaiting acceptance </span><button type="button" className="secondary" disabled={busy||emailBusy||!('accountId' in p&&p.accountId)} onClick={()=>confirmAcceptance(p.id,p.name)}>Confirm attending</button></>}</div>;})}<p className="fine">For an approved participant who has confirmed attendance with you but has not accepted in the app.</p></div>}
          {e.participants.map((p) => {
            const b = e.bottles.find(
              (b) => "ownerId" in b && b.ownerId === p.id,
            );
            return (
              <details key={p.id} className="invite-row">
                <summary>
                  {p.name} · {b && "name" in b ? b.name : "Bottle not entered"}{'bottleDroppedOffAt' in p&&p.bottleDroppedOffAt?' · ✓ Dropped off':' · Drop-off not confirmed'}
                </summary>
                {e.canAdjustRoster&&b&&"name" in b&&<p><button type="button" className="secondary" disabled={busy} onClick={()=>{const delivered=!("bottleDroppedOffAt" in p&&p.bottleDroppedOffAt);if(window.confirm(delivered?`Confirm that ${p.name}’s bottle has physically been delivered?`:`Mark ${p.name}’s bottle as not dropped off?`))send({type:'bottle-dropoff',participantId:p.id,delivered,confirmed:true});}}>{'bottleDroppedOffAt' in p&&p.bottleDroppedOffAt?'Undo drop-off confirmation':'Confirm bottle received'}</button></p>}
                {e.phase === "setup" ||
                e.groups.every((g) => g.status === "waiting") ? (
                  <BottleEntryForm
                    bourbonOnly={e.eventDetails?.bourbonOnly}
                    key={b && "name" in b ? `${b.name}:${b.proof}` : p.id}
                    initial={
                      b && "name" in b
                        ? {
                            name: b.name,
                            bourbonConfirmed:b.bourbonConfirmed,
                            distillery: b.distillery ?? "",
                            proof: b.proof ?? "",
                          }
                        : null
                    }
                    busy={busy}
                    label="Save bottle details"
                    onSave={async (values) => {
                      await send({
                        type: "bottle-entry",
                        participantId: p.id,
                        ...values,
                      });
                    }}
                  />
                ) : (
                  <p>Details are locked because tasting has begun.</p>
                )}
              </details>
            );
          })}
        </details>
      )}
      {startAction}
    </>
  );
}
