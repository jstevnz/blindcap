"use client";
import ComparisonTable from "@/app/components/ComparisonTable";
import EventTimer from "@/app/components/EventTimer";
import PostEventTools from "@/app/components/PostEventTools";
import {EVENT_PRESENCE_SIGNAL,EVENT_RESUME_SIGNAL} from "@/lib/active-event-return";
import {useLiveRefresh} from "@/app/components/useLiveRefresh";
import {mergePreparationProgress,type PreparationUpdate} from "@/lib/preparation-sync";
import PreparationProgress from "@/app/components/PreparationProgress";
import RoundTimer from "@/app/components/RoundTimer";
import EventDetails from "@/app/components/EventDetails";
import EventDetailsEditor from "@/app/components/EventDetailsEditor";
import EventBrand from "@/app/components/EventBrand";
import FinalResultsWaiting from "@/app/components/FinalResultsWaiting";
import {championshipAwaitingReveal} from "@/lib/final-waiting";
import IcebreakerPanel from "@/app/components/IcebreakerPanel";
import EventSteps from "@/app/components/EventSteps";
import TasterRankCell from "@/app/components/TasterRankCell";
import ResultPerson from "@/app/components/ResultPerson";
import FinalScore from "@/app/components/FinalScore";
import RevealedBottle from "@/app/components/RevealedBottle";
import BlindcapLoading from "@/app/components/BlindcapLoading";
import { use, useCallback, useEffect, useRef, useState } from "react";
import type { Snapshot, Entry, Command, Stage } from "@/lib/engine";
import RoundNavigation from "@/app/components/RoundNavigation";
import { eventRounds, roundTitle } from "@/lib/rounds";
import HostRoundPanel, { HostRoundMenu } from "@/app/components/HostRoundPanel";
import { hostFocus, hostFocusKey, resumeHostSection, type HostSection } from "@/lib/host-view";
import MemberPicker from "@/app/components/MemberPicker";
import ParticipantEnrollment from "@/app/components/ParticipantEnrollment";
import EventWelcome from "@/app/components/EventWelcome";
import PhysicalMailingList from "@/app/components/PhysicalMailingList";
import EventTeam from "@/app/components/EventTeam";
import FlightRecap from "@/app/components/FlightRecap";
import Awards from "@/app/components/Awards";
import { championshipLabel, threeBottleLabel } from "@/lib/tournament";
import { request } from "@/lib/browser";
type Row = {
  distillery?: string;
  proof?: string;
  name: string;
  email: string;
  bottle: string;
  accountId?: string;
};
const blank = (count = 12): Row[] =>
  Array.from({ length: count }, () => ({ name: "", email: "", bottle: "" }));
export default function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [e, setEvent] = useState<Snapshot | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState("taste"),
    [hostSection, setHostSection] = useState<HostSection>("edit"),
    [tasterRound, setTasterRound] = useState<Stage | null>(null),
    [icebreakerSelected,setIcebreakerSelected] = useState(false),
    [rows, setRows] = useState<Row[]>(() => blank()),
    [confirm, setConfirm] = useState<Command | null>(null),
    [inviteLinks, setInviteLinks] = useState<Record<string, string>>({}),
    [deliveryEmails, setDeliveryEmails] = useState<Record<string, string>>({}),
    [emailed, setEmailed] = useState<Record<string, string>>({});
  const initialized = useRef(false);
  const hostRestored = useRef(false);
  const requestedEvent = useRef(id);
  requestedEvent.current = id;
  useEffect(() => {
    initialized.current = false;
    hostRestored.current = false;
    setEvent(null);
    setTasterRound(null);
    setIcebreakerSelected(false);
  }, [id]);
  const load = useCallback(async (signal?:AbortSignal) => {
    let data:Snapshot;
    try{data=await request(`/api/events/${id}`,undefined,{signal});}catch(error){
      if(/not invited|Please sign in|Approved membership|approved.*required/i.test((error as Error).message)){setEvent(null);setRows(blank());setInviteLinks({});setDeliveryEmails({});}
      throw error;
    }
    if (signal?.aborted||requestedEvent.current !== id) return;
    if(data.hostInvitationPending){location.replace(`/event/${id}/host`);return;}
    if(!data.admin){setRows(blank(data.tasterCount));setInviteLinks({});setDeliveryEmails({});}
    if (!hostRestored.current && data.admin) {
      let stored: string | null = null;
      try { stored = localStorage.getItem(`blindcap:host-view:${id}`); } catch {}
      setHostSection(new URLSearchParams(window.location.search).has("pourSheet") ? "edit" : resumeHostSection(data, stored, new URLSearchParams(window.location.search).get("resume") === "current"));
      setTab(data.revealed ? "results" : "host");
      hostRestored.current = true;
    }
    setEvent((prev) => (!prev || data.revision >= prev.revision ? data : prev));
    if (!initialized.current && data.admin) {
      initialized.current = true;
      if (!data.participants.length) setRows(blank(data.tasterCount));
      if (data.participants.length)
        setRows(
          data.participants.map((p, i) => ({
            name: p.name,
            email: "email" in p ? String(p.email) : "",
            accountId:
              "accountId" in p && typeof p.accountId === "string"
                ? p.accountId
                : undefined,
            distillery: (() => {
              const b = data.bottles.find(
                (b) => "ownerId" in b && b.ownerId === p.id,
              );
              return b && "distillery" in b ? (b.distillery ?? "") : "";
            })(),
            proof: (() => {
              const b = data.bottles.find(
                (b) => "ownerId" in b && b.ownerId === p.id,
              );
              return b && "proof" in b && b.proof !== undefined
                ? String(b.proof)
                : "";
            })(),
            bottle: (() => {
              const b = data.bottles.find(
                (b) => "ownerId" in b && b.ownerId === p.id,
              );
              return b && "name" in b ? b.name : "";
            })(),
          })),
        );
    }
  }, [id]);
  useEffect(() => {
    if (!e?.admin || !hostRestored.current || tab !== "host") return;
    try {
      localStorage.setItem(`blindcap:host-view:${id}`, JSON.stringify({ section: hostSection, phase: e.phase, focus: hostFocusKey(e) }));
    } catch {}
  }, [id, e, hostSection, tab]);
  useEffect(()=>{if(e)window.dispatchEvent(new CustomEvent(EVENT_PRESENCE_SIGNAL,{detail:{id:e.id,phase:e.phase,revealed:e.revealed,revision:e.revision}}));},[e?.id,e?.phase,e?.revealed]);
  useEffect(()=>{
    if(!e)return;
    const resume=(event:Event)=>{if((event as CustomEvent).detail?.id!==id)return;event.preventDefault();const focus=hostFocus(e);if(e.admin){setHostSection(focus);setTab(e.revealed?"results":"host");}else{setTasterRound(focus==="edit"||focus==="icebreaker"?eventRounds(e)[0].id:focus);setIcebreakerSelected(focus==="icebreaker");setTab(e.phase==="complete"&&e.revealed?"results":"taste");}window.scrollTo({top:0,behavior:"smooth"});};
    window.addEventListener(EVENT_RESUME_SIGNAL,resume);return()=>window.removeEventListener(EVENT_RESUME_SIGNAL,resume);
  },[e,id]);
  const hasOpenFlight=!!e?.groups.some(g=>g.status==='open')||!!e?.icebreaker&&e.icebreaker.status!=='revealed';
  const preStart=e?.workflowVersion===2&&e.groups.every(g=>g.status==='waiting')&&(!e.icebreaker||e.icebreaker.status==='waiting');
  useLiveRefresh(async(signal,reason)=>{
    try{
    if(!e||!preStart||reason==='initial'||reason==='resume'){await load(signal);return;}
    const status:PreparationUpdate=await request(`/api/events/${id}/readiness`,undefined,{signal});if(signal.aborted)return;
    if(status.revision>e.revision||status.phase!==e.phase){await load(signal);return;}
    if(status.revision<e.revision)return;
    setEvent(old=>old&&old.revision===status.revision?{...old,preparationProgress:mergePreparationProgress(old.preparationProgress,status.preparationProgress),enrollmentProgress:{confirmed:status.preparationProgress.accepted,complete:status.preparationProgress.submitted}}:old);
    }catch(error){if(!signal.aborted){const message=(error as Error).message;if(/sign in|not invited|approved profile/i.test(message)){setEvent(null);setRows(blank());setInviteLinks({});setDeliveryEmails({});setError(message);}else if(!e)setError(message);}throw error;}
  },{scope:id,enabled:!(e?.phase==='complete'&&e.revealed)&&!(e?.workflowVersion===2&&!e.admin&&!e.canArrangeParticipants&&e.phase==='setup'),intervalMs:preStart||hasOpenFlight?5000:15000});
  async function send(c: Command) {
    if (!e) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await request(`/api/events/${id}`, {
        ...c,
        revision: e.revision,
      });
      setEvent(data);
      if (data.admin && ["start", "open", "close", "advance", "finish", "reveal", "roster-adjust"].includes(c.type)) {
        setHostSection(hostFocus(data));
        setTab(c.type === "reveal" && data.revealed ? "results" : "host");
        if(c.type === "start" || c.type === "reveal" && data.revealed)window.scrollTo({top:0,behavior:"auto"});
      }
      setNotice(
        c.type === "ballot"
          ? ""
          : "Saved.",
      );
      if(c.type==='bottle-dropoff')await load().catch(()=>{});
      if(c.type==='roster-adjust'){setNotice('Group updated. Review the current pour sheet before serving.');await load().catch(()=>{});}
      if (c.type === "setup") initialized.current = false;
      return data;
    } catch (x) {
      setError((x as Error).message);
      await load().catch(() => {});
      if(c.type === "roster-save" || c.type === "ballot" || c.type === "roster-adjust" || c.type === "event-details")throw x;
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  const bottle = (bid: string) => e?.bottles.find((b) => b.id === bid);
  useEffect(()=>{if(e?.admin && new URLSearchParams(window.location.search).has("pourSheet") && hostSection==="edit")document.getElementById("host-pour-sheets")?.scrollIntoView({block:"start"});},[e?.id,e?.admin,hostSection]);
  const label = (bid: string) => {
    const b = bottle(bid);
    return b && "name" in b
      ? b.name
      : `Cup ${String(b?.number ?? "?").padStart(2, "0")}`;
  };
  const openFlightId = e?.groups.find((flight) => flight.status === "open")?.id;
  const openFlightStage = e?.groups.find(flight => flight.id === openFlightId)?.stage;
  const isTaster = !!e?.participantId && !e.admin;
  useEffect(() => {
    if (openFlightId && isTaster) { setTab("taste"); setTasterRound(openFlightStage ?? null); setIcebreakerSelected(false); }
  }, [openFlightId, openFlightStage, isTaster]);

  useEffect(() => {
    if (e?.phase === "complete" && e.revealed && !e.admin) setTab("results");
  }, [e?.id, e?.phase, e?.revealed, e?.admin]);

  useEffect(()=>{if(e?.icebreaker && !e.admin && e.phase!=="setup" && e.icebreaker.status!=="revealed") {setIcebreakerSelected(true);setTab("taste");}},[e?.id,e?.phase,e?.admin,e?.icebreaker?.status]);

  const awaitingFinalReveal = !!e && championshipAwaitingReveal(e);
  useEffect(()=>{
    if(awaitingFinalReveal && isTaster){setTab("taste");setTasterRound("final");setIcebreakerSelected(false);}
  },[awaitingFinalReveal,isTaster]);

  if (!e)
    return (
      <main className="narrow">
        <p className="eyebrow">THE TASTING ROOM</p>
        <h1>Pull up a chair.</h1>
        {error ? (
          <p role="alert" className="error">
            {error} <a href="/">Return to sign in</a>
          </p>
        ) : (
          <BlindcapLoading label="Loading your event…" />
        )}
      </main>
    );
  if(e.canArrangeParticipants&&!e.admin&&e.phase==="setup")return <main className="event-main"><EventBrand logoUrl={e.series?.logoUrl} title={e.series?.title??e.title} seriesId={e.series?.id}/><p className="eyebrow">ORGANIZING · PARTICIPATING BLIND</p><h1>{e.title}</h1><p className="notice">Select participants, save the group and send invitations. Your assigned host can accept in parallel. Bottle details and pour sheets stay hidden from you.</p>{error&&<p className="error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}<ParticipantEnrollment key={`${e.tasterCount}:${e.participants.map(p=>p.id).join(',')}`} e={e} send={send} refresh={load} busy={busy} rosterOnly/>{e.rosterInvited&&e.rosterOwnSeatId?<p><a className="button secondary" href={`/event/${id}/welcome`}>My invitation, bottle & drop-off →</a></p>:null}<p><a href="/events">← Events</a></p></main>;
  const recaps = e.groups.filter((flight) => flight.recap);
  if (e.workflowVersion === 2 && !e.admin && e.phase === "setup")
    return <EventWelcome id={id} />;
  const ownerForBottle = (id: string) => {
    const entry = e.bottles.find((bottle) => bottle.id === id);
    if (!entry || !("ownerId" in entry)) return undefined;
    const person=e.resultPeople?.[entry.ownerId] ?? e.participants.find((person) => person.id === entry.ownerId);
    return person && e.revealed && "fullName" in person && person.fullName ? {...person,name:person.fullName} : person;
  };
  const current = e.groups.find((g) => g.status === "open");
  const focus = hostFocus(e);
  const activeStage = focus === "edit" || focus === "icebreaker" ? eventRounds(e)[0].id : focus;
  const viewedStage = tasterRound ?? activeStage;
  const tastingFlight = current?.stage === viewedStage ? current : undefined;
  const viewedRecaps = recaps.filter(flight => flight.stage === viewedStage);
  const myBottle = e.bottles.find(
    (b) => "ownerId" in b && b.ownerId === e.participantId,
  );
  const ownResult = e.results?.find((r) => r.bottleId === myBottle?.id);
  return (
    <main className="event-main">
      <EventBrand logoUrl={e.series?.logoUrl} title={e.series?.title ?? e.title} seriesId={e.series?.id} />
      <div className="event-heading">
        <div>
          <p className="eyebrow">
            {e.admin ? "THE HOST’S TABLE" : "YOUR SEAT AT THE TABLE"}
          </p>

          <h1>{e.title}</h1>
          {e.phase === "setup" && <EventDetails details={e.eventDetails}/>}
          {e.series && (
            <p>
              <a href={`/series?id=${e.series.id}`}>
                {e.series.title}: annual history & leaderboard →
              </a>
            </p>
          )}
          {e.participantId && (
            <p className="muted">
              Tasting as{" "}
              {e.participants.find((p) => p.id === e.participantId)?.name}
            </p>
          )}
        </div>
        <span className="pill">
          {e.revealed
            ? "REVEALED"
            : e.phase === "complete"
              ? "AWAITING REVEAL"
              : e.phase === "setup" ? "SETUP" : eventRounds(e).find(round => round.id === activeStage)?.label}
        </span>
      </div>
      {e.admin && !e.postEvent?.wrapUpSentAt && (tab === "host" || tab === "results") && <HostRoundMenu event={e} selected={hostSection} revealSelected={tab === "results"} onReveal={() => setTab("results")} onSelect={section => { setHostSection(section); setTab("host"); }} />}
      {(e.admin && (tab === "preview" || tab === "preview-results" || tab === "taste" || !!e.postEvent?.wrapUpSentAt && tab === "results")) && <RoundNavigation event={e} selected={icebreakerSelected ? "icebreaker" : viewedStage} revealSelected={tab === "preview-results" || tab === "results"} onReveal={() => { if (e.revealed) setTab(e.postEvent?.wrapUpSentAt?"results":"preview-results"); }} onSelect={section => { if(section === "icebreaker"){setIcebreakerSelected(true);setTab(tab === "taste" ? "taste":"preview");} else if (section !== "edit") { setIcebreakerSelected(false);setTasterRound(section); setTab(tab === "taste" ? "taste" : "preview"); } }} />}
      {!e.admin && <RoundNavigation event={e} selected={icebreakerSelected ? "icebreaker" : viewedStage} revealSelected={tab === "results"} onReveal={() => { if (e.revealed) setTab("results"); }} onSelect={section => {
        if(section === "icebreaker"){setIcebreakerSelected(true);setTab("taste");}else if (section !== "edit") { setIcebreakerSelected(false);setTasterRound(section); setTab("taste"); }
      }} />}
      {e.admin&&e.postEvent?.wrapUpSentAt&&tab==="host"&&<button className="secondary" onClick={()=>setTab("results")}>← Back to The Reveal</button>}
      <EventTimer timing={e.eventTiming}/>
      {e.blindParticipation === "blind" && (
        <p className="notice">
          You’re participating blind. You have the same access as any other
          taster until the reveal.
        </p>
      )}
      {e.blindParticipation === "unlocked" && (
        <p className="notice">
          Emergency host access is enabled. You are no longer marked blind for
          this event.
        </p>
      )}
      {!e.admin&&e.workflowVersion===2&&e.groups.every(g=>g.status==='waiting')&&(!e.icebreaker||e.icebreaker.status==='waiting')&&<PreparationProgress progress={e.preparationProgress}/>}
      {e.admin && (tab === "preview" || tab === "preview-results" || tab === "taste") && <section className="host-preview-toolbar">
        <div><strong>{tab === "taste" ? "My tasting ballot" : "Preview taster view"}</strong><p className="fine">{tab === "taste" ? "Submit scores for your own seat." : "Read-only preview. Bottles stay anonymous until Reveal; you cannot submit a ballot for another taster."}</p></div>
        <button className="secondary" onClick={() => setTab("host")}>Back to hosting</button>
      </section>}

      {e.admin && !e.postEvent?.wrapUpSentAt && (tab === "host" || tab === "results") && <div className="host-view-links">
        <button className="text-button" onClick={() => { setTasterRound(activeStage); setIcebreakerSelected(!!e.icebreaker && e.icebreaker.status!=="revealed"); setTab("preview"); }}>Preview taster view</button>
        {e.participantId && <button className="text-button" onClick={() => { setTasterRound(activeStage); setIcebreakerSelected(!!e.icebreaker && e.icebreaker.status!=="revealed"); setTab("taste"); }}>My tasting ballot</button>}
      </div>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {(tab === "taste" || tab === "preview") && icebreakerSelected && e.icebreaker && <IcebreakerPanel event={e} busy={busy} send={send} refresh={load} preview={tab==="preview"} />}
      {(tab === "taste" || tab === "preview") && !icebreakerSelected && (
        awaitingFinalReveal && viewedStage === "final" ? <><RoundTimer timing={e.groups.filter(g=>g.stage==="final").at(-1)?.timing} running={false}/><FinalResultsWaiting /></> : <>
          <section className="flight-banner">
            <p className="eyebrow">{tastingFlight ? "NOW POURING" : "THE EVENING"}</p>
            <h2>{roundTitle(e, viewedStage)}{tastingFlight?.runoff ? " · Tie-break" : ""}</h2>
            <p>{tastingFlight
              ? `${tastingFlight.bottleIds.length} anonymous cups. Take your time; trust your taste.`
              : e.revealed ? "Explore the round comparison or open The reveal for the full standings."
                : viewedRecaps.length ? "Voting is complete for this round. Compare your choices with the group below."
                  : "Your host will open this round when the cups are ready."}</p>
            {viewedStage !== activeStage && <p>Current round · {roundTitle(e, activeStage)}</p>}
            {tastingFlight && (
              <>
                <progress
                  max={e.tasterCount}
                  value={tastingFlight.submitted}
                  aria-label={`${tastingFlight.submitted} of ${e.tasterCount} tasters submitted`}
                />
                <p className="fine">
                  {tastingFlight.submitted} OF {e.tasterCount} TASTERS SUBMITTED
                </p>
              </>
            )}
          </section>
          {!tastingFlight && viewedRecaps.map(flight => <FlightRecap key={flight.id} flight={flight} people={e.resultPeople ?? {}} participantId={tab === "preview" ? null : e.participantId} roundLabel={roundTitle(e, flight.stage)} finalResults={e.revealed ? e.results : null} />)}
          {tastingFlight && tab === "preview" ? <section className="panel"><h2>Tasters are scoring these cups</h2><p>Each taster sees their own ballot here. This preview cannot submit scores.</p><ul>{tastingFlight.bottleIds.map(bid => <li key={bid}>Cup {tastingFlight.cupNumbers?.[bid] ?? bottle(bid)?.number} · Mystery pour</li>)}</ul></section> : tastingFlight && e.participantId ? (
            <Ballot
              key={tastingFlight.id}
              group={tastingFlight}
              eventId={id}
              participantId={e.participantId}
              busy={busy}
              send={send}
              cupNumber={(bid) =>
                tastingFlight.cupNumbers?.[bid] ?? bottle(bid)?.number ?? 0
              }
            />
          ) : tastingFlight ? (
            <p className="panel">
              You’re hosting this event. To taste, add your signed-in email
              among the {e.tasterCount} participants before the draw.
            </p>
          ) : null}
          <section className="panel">
            <p className="eyebrow">THE ROAD TO THE TUMBLER</p>
            <p className="fine">
              {e.scoringVersion === 2 ? <>Profile ratings carry forward for 20% of each round. Decisions or ranks contribute 80%. Advancement earns a higher scoring band; overall scores stay within 0–100.</> : <>{e.plan.opening.length
                ? `Round 1 ${(e.plan.weights.opening * 100).toFixed(2)}% · `
                : ""}
              {e.plan.semifinal.length ? "Round 2 30% · " : ""}Final{" "}
              {(e.plan.weights.final * 100).toFixed(2)}%. Preference contributes
              80% of each round.</>}
            </p>
            {e.eventType === "bourbon-tasting" && (
              <a href={`/event/${id}/rules`}>
                Read the Bourbon Tasting rules →
              </a>
            )}
          </section>
        </>
      )}
      {tab === "host" && e.admin && (
        <>
          {hostSection === "edit" && <>
          <details className="panel host-prep-tools" open={!(e.workflowVersion===2 && e.rosterInvited)}><summary>Event settings & host team</summary>
          <EventDetailsEditor key={e.id} initial={e.eventDetails} busy={busy} send={send}/>
          <EventTeam id={id} revision={e.revision} onChanged={load} onHandoff={nextUrl=>{setEvent(null);setRows(blank());setInviteLinks({});setDeliveryEmails({});location.replace(nextUrl);}} />
          {e.phase==="setup" && <section className="panel"><h3>Optional Ice Breaker</h3><div className="icebreaker-option"><label className="checkbox-label"><input type="checkbox" aria-describedby="edit-icebreaker-description" checked={!!e.icebreaker} disabled={busy} onChange={ev=>send({type:"icebreaker-config",enabled:ev.target.checked})} /><span>Include the Ice Breaker before Round 1</span></label><p id="edit-icebreaker-description" className="fine">An optional early tasting round to help everyone get comfortable using the app and kick off the night. The host introduces the challenge when it begins, then continues into the bourbon rounds. Ice Breaker results are separate from bourbon scores and awards.</p></div></section>}
          </details>
          {e.workflowVersion === 2 && (
            <ParticipantEnrollment
              key={`${e.tasterCount}:${e.participants.map(p=>p.id).join(',')}`}
              e={e}
              send={send}
              refresh={load}
              busy={busy}
            />
          )}
          {e.workflowVersion !== 2 && e.participants.length > 0 && <PhysicalMailingList id={id} />}
          {e.phase === "setup" ? (
            e.workflowVersion === 2 ? null : (
              <section className="panel">
                <p className="eyebrow">BEFORE THE FIRST POUR</p>
                <h2>Set the table for {e.tasterCount}.</h2>
                <p className="notice">
                  {e.plan.opening.length
                    ? `Round 1 groups: ${e.plan.opening.join(" + ")} → `
                    : ""}
                  {e.plan.semifinal.length
                    ? `Round 2: ${e.plan.semifinal.join(" + ")} → `
                    : ""}
                  {e.plan.final === 2
                    ? "Head-to-head final"
                    : `Final of ${e.plan.final}`}
                  .
                </p>
                <p>
                  Each row pairs a taster with the bottle they brought. Search
                  for a community profile, or enter a guest. Guest emails are
                  optional. If you are tasting, select your own community
                  profile on your row. Follow the private cup assignment sheet; wrap and
                  label each bottle before tasting.
                </p>
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    send({
                      type: "setup",
                      participants: rows.map((r) => ({
                        name: r.name,
                        email: r.email,
                        ...(r.accountId ? { accountId: r.accountId } : {}),
                      })),
                      bottles: rows.map((r, i) => ({
                        name: r.bottle,
                        distillery: r.distillery,
                        proof: r.proof,
                        ownerIndex: i,
                      })),
                    });
                  }}
                >
                  <div className="setup-grid">
                    {rows.map((r, i) => (
                      <fieldset key={i}>
                        <legend>PARTICIPANT {String(i + 1).padStart(2, "0")}</legend>
                        <MemberPicker
                          unavailableIds={rows.flatMap((row, index) =>
                            index !== i && row.accountId ? [row.accountId] : [],
                          )}
                          selected={
                            r.accountId
                              ? { id: r.accountId, name: r.name }
                              : undefined
                          }
                          onSelect={(p) =>
                            setRows((current) => {
                              if (current.some((row, index) => index !== i && row.accountId === p.id)) {
                                return current;
                              }
                              return current.map((row, index) =>
                                index === i
                                  ? { ...row, name: p.displayName, email: "", accountId: p.id }
                                  : row,
                              );
                            })
                          }
                          onClear={() =>
                            setRows((current) =>
                              current.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      name: "",
                                      email: "",
                                      accountId: undefined,
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                        {(["name", "email", "bottle"] as const).map((k) => (
                          <label key={k}>
                            {k === "name"
                              ? "Taster"
                              : k === "email"
                                ? "Email (optional)"
                                : "Bourbon name"}
                            <input
                              type={k === "email" ? "email" : "text"}
                              maxLength={
                                k === "bottle" ? 150 : k === "email" ? 254 : 100
                              }
                              disabled={!!r.accountId && k !== "bottle"}
                              value={r[k]}
                              required={k !== "email"}
                              onChange={(ev) =>
                                setRows(
                                  rows.map((x, j) =>
                                    j === i
                                      ? { ...x, [k]: ev.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </label>
                        ))}
                        <label>
                          Distillery (optional)
                          <input
                            maxLength={150}
                            value={r.distillery ?? ""}
                            onChange={(ev) =>
                              setRows(
                                rows.map((x, j) =>
                                  j === i
                                    ? { ...x, distillery: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                          />
                        </label>
                        <label>
                          Proof (optional)
                          <input
                            type="number"
                            min="0.1"
                            max="200"
                            step="any"
                            value={r.proof ?? ""}
                            onChange={(ev) =>
                              setRows(
                                rows.map((x, j) =>
                                  j === i
                                    ? { ...x, proof: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                          />
                        </label>
                      </fieldset>
                    ))}
                  </div>
                  <button disabled={busy}>Save participants & bottles</button>
                </form>
                {e.bottles.length === e.tasterCount && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => setConfirm({ type: "start" })}
                  >
                    Lock setup & draw tournament →
                  </button>
                )}
              </section>
            )
          ) : null}
          {e.workflowVersion !== 2 && (
            <section className="panel">
              <h3>Private guest invitations</h3>
              <p>
                Each link signs in one assigned taster. Links expire after 72
                hours and work once. Share each link privately. A replacement
                invalidates the previous unused link and, once redeemed,
                replaces that seat’s earlier guest access.
              </p>
              {e.phase === "setup" ? (
                <p>
                  Save your participants and lock the draw before creating
                  invitations.
                </p>
              ) : (
                e.participants.map((p) =>
                  "accountId" in p && p.accountId ? (
                    <div className="invite-row" key={p.id}>
                      <strong>{p.name}</strong>
                      <p>
                        Community member ·{" "}
                        {e.memberInvitations.find(
                          (i) => i.participantId === p.id,
                        )?.status ?? "pending"}
                      </p>
                      <p>
                        They can sign in and accept this event from their own
                        dashboard.
                      </p>
                      {(e.memberInvitations.find(
                        (i) => i.participantId === p.id,
                      )?.status ?? "pending") === "pending" && (
                        <button
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setError("");
                            try {
                              await request(`/api/events/${id}/members/email`, {
                                participantId: p.id,
                              });
                              setNotice(
                                `Event invitation accepted for emailing to ${p.name}.`,
                              );
                            } catch (x) {
                              setError((x as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Email event invitation
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="invite-row" key={p.id}>
                      <strong>{p.name}</strong>
                      <label>
                        Invitation email
                        <input
                          type="email"
                          maxLength={254}
                          value={
                            deliveryEmails[p.id] ??
                            ("invitationEmail" in p
                              ? String(p.invitationEmail)
                              : "email" in p
                                ? String(p.email)
                                : "")
                          }
                          onChange={(ev) =>
                            setDeliveryEmails((values) => ({
                              ...values,
                              [p.id]: ev.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        className="secondary"
                        disabled={busy || !deliveryEmails[p.id]?.trim()}
                        onClick={() =>
                          send({
                            type: "delivery-email",
                            participantId: p.id,
                            email: deliveryEmails[p.id],
                          })
                        }
                      >
                        Save email address
                      </button>
                      <div className="actions">
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setError("");
                            try {
                              const data = await request(
                                `/api/events/${id}/invitations`,
                                { participantId: p.id },
                              );
                              setInviteLinks((links) => ({
                                ...links,
                                [p.id]: `${location.origin}/join#invite=${data.token}`,
                              }));
                              setNotice(
                                `Invitation created for ${p.name}. Copy it and share privately.`,
                              );
                            } catch (x) {
                              setError((x as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          {inviteLinks[p.id]
                            ? "Replace link"
                            : "Create private link"}
                        </button>
                        {inviteLinks[p.id] && (
                          <button
                            onClick={() =>
                              navigator.clipboard
                                .writeText(inviteLinks[p.id])
                                .then(() =>
                                  setNotice(
                                    `Private link for ${p.name} copied.`,
                                  ),
                                )
                                .catch(() =>
                                  setError(
                                    "Select the link below and copy it.",
                                  ),
                                )
                            }
                          >
                            Copy link
                          </button>
                        )}
                        {inviteLinks[p.id] && (
                          <button
                            disabled={
                              busy ||
                              !("invitationEmail" in p
                                ? p.invitationEmail
                                : "email" in p
                                  ? p.email
                                  : "") ||
                              emailed[p.id] === inviteLinks[p.id] ||
                              !!(
                                deliveryEmails[p.id] !== undefined &&
                                deliveryEmails[p.id].trim().toLowerCase() !==
                                  ("invitationEmail" in p
                                    ? p.invitationEmail
                                    : "email" in p
                                      ? p.email
                                      : "")
                              )
                            }
                            onClick={async () => {
                              setBusy(true);
                              setError("");
                              try {
                                const token = new URL(
                                  inviteLinks[p.id],
                                ).hash.slice("#invite=".length);
                                const result = await request(
                                  `/api/events/${id}/invitations/email`,
                                  { participantId: p.id, token },
                                );
                                setEmailed((sent) => ({
                                  ...sent,
                                  [p.id]: inviteLinks[p.id],
                                }));
                                setNotice(
                                  `Invitation accepted for sending to ${result.email}. Check Resend for delivery status.`,
                                );
                              } catch (x) {
                                setError((x as Error).message);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            {emailed[p.id] === inviteLinks[p.id]
                              ? "Invitation emailed"
                              : "Email invitation"}
                          </button>
                        )}
                      </div>
                      {inviteLinks[p.id] && (
                        <input
                          aria-label={`Private invitation for ${p.name}`}
                          value={inviteLinks[p.id]}
                          readOnly
                          onFocus={(ev) => ev.target.select()}
                        />
                      )}
                    </div>
                  ),
                )
              )}
            </section>
          )}
          </>}
          {hostSection === "icebreaker" && <IcebreakerPanel event={e} busy={busy} send={send} refresh={load} onContinue={()=>{setHostSection(hostFocus(e));setTab("host");}} />}
          {hostSection !== "edit" && hostSection !== "icebreaker" && <HostRoundPanel
            key={`${hostSection}:${e.groups.map(group => group.id).join(":")}`}
            event={e} stage={hostSection} busy={busy} send={send} confirm={setConfirm}
            onSection={setHostSection} onResults={() => setTab("results")} />}
        </>
      )}
      {(tab === "results" || (tab === "preview-results" && e.revealed)) && (e.admin || e.revealed) && (
        <div className="results-dashboard">
          {e.revealed&&!e.postEvent?.wrapUpSentAt&&<PostEventTools access={e.postEvent} onPublished={()=>void load()}/>}
          {!e.results ? (
            <section className="panel">
              <p className="eyebrow">THE MYSTERY CONTINUES</p>
              <h2>Good things take a little suspense.</h2>
              <p>
                {e.admin
                  ? "Finalize results after closing the final. Resolve any blind award runoffs, then reveal when you’re ready."
                  : "Your host will reveal the bottles, full standings and awards at the end of the evening."}
              </p>
            </section>
          ) : (
            <>
              {!e.revealed && (
                <section className="panel">
                  <p className="notice">Private host preview. Tasters cannot see these results until you reveal.</p>
                  <button disabled={busy} onClick={() => setConfirm({ type: "reveal" })}>Reveal bottles & rankings to tasters</button>
                </section>
              )}
              <Awards
                seriesId={e.series?.id}
                results={e.results}
                owner={ownerForBottle}
                label={bid => {
                  return label(bid);
                }}
                winnerAward={e.series?.winnerAward}
                swillAward={e.series?.swillAward}
              />
              <section className="panel">
                <h2>The bottles</h2>
                <ul className="bottle-reveal-list">
                  {[...e.bottles].sort((a,b)=>(e.results?.find(row=>row.bottleId===a.id)?.place ?? Infinity)-(e.results?.find(row=>row.bottleId===b.id)?.place ?? Infinity) || a.number-b.number).map(b => {
                    if (!("name" in b)) return null;
                    const owner=ownerForBottle(b.id);
                    return <li key={b.id}>
                      <strong className="bottle-reveal-name">{b.name}</strong>
                      <span className="bottle-reveal-distillery">{b.distillery || "Distillery not recorded"}</span>
                      <span className="bottle-reveal-proof">{b.proof ? `${b.proof} proof` : "Proof not recorded"}</span>
                      <span className="bottle-reveal-owner">{owner && <ResultPerson {...owner} />}</span>
                    </li>;
                  })}
                </ul>
              </section>
              {myBottle && ownResult && (
                <section className="panel">
                  <p className="eyebrow">YOUR BOTTLE’S NIGHT</p>
                  <h2>{label(myBottle.id)}</h2>
                  <p>Place {ownResult.place}</p>
                  <FinalScore result={ownResult} modern={e.scoringVersion === 2} />
                </section>
              )}
              <section className="panel">
                <p className="eyebrow">THE FULL FIELD</p>
                <h2>From first sip to final place.</h2>
                <p className="fine">Each taster’s column shows their rank and tasting score from the bottle’s last competitive round. Decision rounds use score order because tasters chose Another Round or Pass. First choices are highlighted; rankings from different rounds use different field sizes.</p>
                <ComparisonTable tasters={e.revealed ? e.participants.length : 0}>
                    <thead>
                      <tr>
                        <th scope="col">Place</th>
                        <th scope="col">Bourbon / owner</th>
                        <th scope="col">Final score / 100</th>
                        {e.revealed && e.participants.map(person => <th scope="col" key={person.id}><ResultPerson {...(e.resultPeople[person.id] ?? {name:person.name})} /></th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {e.results.map((r) => {
                        return (
                          <tr key={r.bottleId}>
                            <td className="place">{r.place}</td>
                            <th scope="row">
                              <RevealedBottle bottle={label(r.bottleId)} person={ownerForBottle(r.bottleId) ?? undefined} />
                            </th>
                            <td><FinalScore result={r} modern={e.scoringVersion === 2} /></td>
                            {e.revealed && e.participants.map(person => {
                              const group = e.groups.find(group => group.stage === r.tier && !group.runoff && group.bottleIds.includes(r.bottleId));
                              const ballot = group?.recap?.rankings.find(ballot => ballot.participantId === person.id);
                              const cup = group?.cupNumbers?.[r.bottleId] ?? r.cups?.[r.tier];
                              return <TasterRankCell key={person.id} entry={cup !== undefined ? ballot?.entries[cup] : undefined} entries={ballot?.entries ?? {}} decisions={e.scoringVersion === 2 && (group?.decisionRound ?? r.tier === "opening")} roundLabel={group ? roundTitle(e, group.stage) : undefined} />;
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </ComparisonTable>
              </section>
              <section className="panel">
                <h2>Your tasting journal</h2>
                <p>
                  Your private submitted ballots, including any blind runoffs.
                </p>
                {e.groups
                  .filter((g) => g.myBallot)
                  .map((g) => (
                    <details key={g.id}>
                      <summary>
                        {roundTitle(e, g.stage)}
                        {g.runoff ? " · runoff" : ""}
                      </summary>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Decision / rank</th>
                              <th>Cup / bourbon</th>
                              {!g.runoff && (
                                <>
                                  <th>Aroma</th>
                                  <th>Flavor</th>
                                  <th>Smoothness</th>
                                  <th>Enjoyment</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {[...g.myBallot!.entries]
                              .sort((a, b) => a.rank - b.rank)
                              .map((x) => (
                                <tr key={x.bottleId}>
                                  <td>{x.anotherRound === undefined ? x.rank : x.anotherRound ? "Another Round" : "Pass"}</td>
                                  <td>Cup {g.cupNumbers?.[x.bottleId] ?? bottle(x.bottleId)?.number}<small>{label(x.bottleId)}</small>{(() => { const owner = ownerForBottle(x.bottleId); return owner && <ResultPerson {...owner} />; })()}</td>
                                  {!g.runoff && (
                                    <>
                                      <td>{x.aroma}</td>
                                      <td>{x.flavor}</td>
                                      <td>{x.smoothness}</td>
                                      <td>{x.enjoyment}</td>
                                    </>
                                  )}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  ))}
              </section>
            </>
          )}
          {recaps.length > 0 && (
            <section aria-labelledby="flight-recaps-heading">
              <h2 id="flight-recaps-heading">{e.revealed ? "Round-by-round results" : "Blind round comparisons"}</h2>
              {recaps.filter(flight=>!e.revealed || flight.stage !== "final").map((flight) => <FlightRecap key={flight.id} flight={flight} people={e.resultPeople ?? {}} participantId={e.participantId} roundLabel={roundTitle(e, flight.stage)} finalResults={e.revealed ? e.results : null} />)}
              {e.revealed && recaps.some(flight=>flight.stage === "final") && <details className="panel championship-recaps"><summary>Championship round results</summary>{recaps.filter(flight=>flight.stage === "final").map(flight=><FlightRecap key={flight.id} flight={flight} people={e.resultPeople ?? {}} participantId={e.participantId} roundLabel={roundTitle(e,flight.stage)} finalResults={e.results} />)}</details>}
            </section>
          )}
        </div>
      )}
      <details className="event-directions"><summary>How this event works · rounds &amp; The Reveal</summary><EventSteps plan={e.plan} modern={e.scoringVersion === 2} icebreaker={!!e.icebreaker} /></details>
      {tab==="results"&&e.revealed&&e.postEvent?.wrapUpSentAt&&<PostEventTools access={e.postEvent} onPublished={()=>void load()}>{e.admin&&<button className="secondary" onClick={()=>{setHostSection("edit");setTab("host");}}>Edit event settings</button>}</PostEventTools>}
      {e.phase !== "setup" && <details className="panel"><summary>Event details · date, location & bottle drop-off</summary><EventDetails details={e.eventDetails}/></details>}
      {confirm && (
        <div className="modal-backdrop">
          <section
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <h2 id="confirm-title">
              {confirm.type === "start"
                ? "Ready to make the draw?"
                : confirm.type === "share-flight"
                  ? "Share this blind flight recap?"
                  : confirm.type === "reveal"
                  ? "Time for the big reveal?"
                  : "Lock this flight’s ballots?"}
            </h2>
            <p>
              {confirm.type === "start"
                ? "Taster count, participant emails, bottle ownership and the tournament draw will be locked. Check setup before continuing."
                : confirm.type === "share-flight"
                  ? "Tasters will see pour scores and each person’s decisions or ranks and scores. Bottle names and owners stay hidden until the final reveal."
                  : confirm.type === "reveal"
                  ? "Every taster will be able to see bottle identities, owners, standings and awards. This reveal is permanent."
                  : confirm.type === "close" && e.groups.find(group=>group.id===confirm.groupId)?.stage === "final"
                    ? "This locks the ballots. Tasters will wait while you finalize results. Championship comparisons stay hidden until Reveal."
                    : `All ${e.tasterCount} ballots are in. Closing locks ballots and shares the blind cup comparison with every taster.`}
            </p>
            <div className="actions">
              <button disabled={busy} onClick={() => send(confirm)}>
                Confirm
              </button>
              <button className="secondary" onClick={() => setConfirm(null)}>
                Go back
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
function Ballot({
  group: g,
  eventId,
  participantId,
  busy,
  send,
  cupNumber,
}: {
  group: Snapshot["groups"][number];
  eventId: string;
  participantId: string;
  busy: boolean;
  send: (c: Command) => Promise<void>;
  cupNumber: (id: string) => number;
}) {
  const modern = g.scoringVersion === 2;
  const decisionRound = modern && !g.runoff && (g.decisionRound ?? g.stage === "opening");
  const ratingRound = !g.runoff && (!modern || g.stage === "opening");
  const ratingMax = modern ? 5 : 10;
  const [entries, setEntries] = useState<Entry[]>(
    () =>
      g.myBallot?.entries ??
      g.bottleIds.map((id) => ({
        bottleId: id,
        rank: 0,
        aroma: 0,
        flavor: 0,
        smoothness: 0,
        enjoyment: 0,
      })),
  );
  const [ready, setReady] = useState(false);
  const [editing,setEditing]=useState(!g.myBallot);
  const receivedKey=JSON.stringify(g.myBallot?.entries??null);
  useEffect(()=>{if(g.myBallot){setEntries(g.myBallot.entries);setEditing(false);}},[receivedKey]);
  const submitted=!!g.myBallot&&!editing;
  const locked=g.status!=="open"||submitted;
  const startedReported = useRef(!!g.myBallot);
  const startedReporting = useRef(false);
  function markStarted() {
    if (startedReported.current || startedReporting.current) return;
    startedReporting.current = true;
    request(`/api/events/${eventId}/progress`, { groupId: g.id })
      .then(() => { startedReported.current = true; })
      .catch(() => {})
      .finally(() => { startedReporting.current = false; });
  }
  const storageKey = `ybn:${eventId}:${participantId}:${g.id}${modern ? ":v2" : ""}`;
  useEffect(() => {
    try {
      const draft = localStorage.getItem(storageKey);
      if (draft && !g.myBallot) {
        const parsed = JSON.parse(draft);
        if (
          Array.isArray(parsed) &&
          parsed.length === g.bottleIds.length &&
          parsed.every((x) => g.bottleIds.includes(x.bottleId))
        ) {
          setEntries(parsed);
          if (parsed.some((entry: Entry) => entry.rank > 0 || typeof entry.anotherRound === "boolean" || [entry.aroma, entry.flavor, entry.smoothness, entry.enjoyment].some(value => value > 0))) markStarted();
        }
      }
    } catch {}
    setReady(true);
  }, [storageKey, g.bottleIds.length]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(storageKey, JSON.stringify(entries));
      } catch {}
  }, [entries, ready, storageKey]);
  function change(
    id: string,
    key: keyof Omit<Entry, "bottleId">,
    value: number | boolean,
  ) {
    markStarted();
    setEntries((xs) =>
      xs.map((x) => (x.bottleId === id ? { ...x, [key]: value } : x)),
    );
  }
  const rankUsage = Array.from({ length: entries.length }, (_, index) => ({
    rank: index + 1,
    pours: entries.filter(entry => entry.rank === index + 1).map(entry => cupNumber(entry.bottleId)).sort((a, b) => a - b),
  }));
  const duplicates = rankUsage.filter(choice => choice.pours.length > 1);
  const availableRanks = rankUsage.filter(choice => !choice.pours.length).map(choice => choice.rank);
  const rankFeedbackId = `rank-feedback-${g.id}`;
  const duplicateFeedbackId = `duplicate-ranks-${g.id}`;
  const valid =
    entries.every(
      (x) =>
        (decisionRound ? typeof x.anotherRound === "boolean" : Number.isInteger(x.rank) && x.rank >= 1 && x.rank <= entries.length) &&
        (!ratingRound || [x.aroma, x.flavor, x.smoothness, x.enjoyment].every(n => Number.isInteger(n) && n >= 1 && n <= ratingMax)),
    ) && (decisionRound || new Set(entries.map(x => x.rank)).size === entries.length);
  return (
    <form
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!valid || busy || locked) return;
        try { await send({
          type: "ballot",
          groupId: g.id,
          entries: entries.map((x) =>
            g.runoff
              ? { ...x, aroma: 1, flavor: 1, smoothness: 1, enjoyment: 1 }
              : x,
          ),
        }); setEditing(false); } catch { /* Parent displays the save error; keep edits available. */ }
      }}
    >
      <div className="row-between">
        <h2>{g.runoff ? "Break the tie." : "Make each sip count."}</h2>
        {g.myBallot && <span className="pill">BALLOT RECEIVED</span>}
      </div>
      <RoundTimer timing={g.timing} running={g.status==="open"} />
      <p>
        {g.runoff
          ? "Rank these tied pours. This runoff uses preference only."
          : decisionRound
            ? ratingRound ? "Taste every pour. Rate each profile from 1–5, then choose Another Round or Pass. You can choose either option for as many pours as you like." : "Choose Another Round or Pass for every pour. Your original profile ratings carry forward automatically. Each decision contributes 80% of this round’s score."
            : modern
              ? "Rank every pour once, favorite first. Your original profile ratings carry forward automatically."
              : "Rate each pour from 1–10, then give every bottle a unique preference rank."}
      </p>
      {!decisionRound && (
        <div id={rankFeedbackId} className="notice" role="status" aria-live="polite">
          <strong>Ranks already used</strong>
          <p>{rankUsage.filter(choice => choice.pours.length).map(choice => `${choice.rank} (Cup ${choice.pours.join(", Cup ")})`).join(" · ") || "None yet."}</p>
          <p>Available ranks: {availableRanks.join(", ") || "All ranks assigned."} Used numbers are greyed out in the other dropdowns. Change a pour’s rank to free its previous number.</p>
        </div>
      )}
      {!decisionRound && duplicates.length > 0 && (
        <p id={duplicateFeedbackId} className="error" role="alert">
          {duplicates.map(choice => `Rank ${choice.rank} is assigned to Cup ${choice.pours.join(" and Cup ")}.`).join(" ")} Choose a different available rank for each pour before submitting.
        </p>
      )}
      {[...entries]
        .sort((a, b) => cupNumber(a.bottleId) - cupNumber(b.bottleId))
        .map((x) => (
          <fieldset className="bottle-card" key={x.bottleId} disabled={busy||locked}>
            <legend>
              Cup <span className="bottle-number">
                {String(cupNumber(x.bottleId)).padStart(2, "0")}
              </span>{" "}
              · MYSTERY POUR
            </legend>
            {ratingRound && (
              <div className="attribute-grid">
                {(["aroma", "flavor", "smoothness", "enjoyment"] as const).map(
                  (k) => (
                    <label key={k}>
                      {k === "enjoyment"
                        ? "Overall enjoyment"
                        : k[0].toUpperCase() + k.slice(1)}
                      <select
                        aria-label={`Cup ${cupNumber(x.bottleId)} ${k}`}
                        value={x[k]}
                        onChange={(ev) =>
                          change(x.bottleId, k, Number(ev.target.value))
                        }
                        required
                      >
                        <option value={0}>Select 1–{ratingMax}</option>
                        {Array.from({ length: ratingMax }, (_, i) => (
                          <option key={i + 1} value={i + 1}>
                            {i + 1}
                            {i === 0
                              ? " · Low"
                              : i === ratingMax - 1
                                ? " · High"
                                : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                  ),
                )}
              </div>
            )}
            {decisionRound ? (
              <label className="rank-label">
                Would you have another round? <span>80% OF ROUND SCORE</span>
                <select aria-label={`Cup ${cupNumber(x.bottleId)} decision`} required
                  value={x.anotherRound === undefined ? "" : String(x.anotherRound)}
                  onChange={event => { markStarted(); setEntries(rows => rows.map(row => row.bottleId === x.bottleId ? { ...row, anotherRound: event.target.value === "" ? undefined : event.target.value === "true" } : row)); }}>
                  <option value="">Choose Another Round or Pass</option>
                  <option value="true">Another Round</option>
                  <option value="false">Pass</option>
                </select>
              </label>
            ) : <label className="rank-label">
              {modern && g.stage === "final" && !g.runoff ? "Why are you breaking this bourbon out?" : "Your preference"}{" "}
              <span>{g.runoff ? "RUNOFF RANKING" : "80% OF ROUND SCORE"}</span>
              <select
                aria-label={`Cup ${cupNumber(x.bottleId)} rank`}
                aria-invalid={duplicates.some(choice => choice.rank === x.rank)}
                aria-describedby={duplicates.some(choice => choice.rank === x.rank) ? duplicateFeedbackId : rankFeedbackId}
                value={x.rank}
                onChange={(ev) =>
                  change(x.bottleId, "rank", Number(ev.target.value))
                }
                required
              >
                <option value={0}>Choose a rank</option>
                {entries.map((_, i) => (
                  <option key={i + 1} value={i + 1} disabled={entries.some(other => other.bottleId !== x.bottleId && other.rank === i + 1)}>
                    {i + 1}
                    {modern && g.stage === "final" && !g.runoff ? ` · ${championshipLabel(i + 1, entries.length)}` : g.threeBottleRanking ? ` · ${threeBottleLabel(i+1)}` : i === 0
                      ? " · Favorite"
                      : i === entries.length - 1
                        ? " · Least favorite"
                        : ""}
                    {entries.some(other => other.bottleId !== x.bottleId && other.rank === i + 1)
                      ? ` · Used for Cup ${entries.filter(other => other.bottleId !== x.bottleId && other.rank === i + 1).map(other => cupNumber(other.bottleId)).join(", ")}`
                      : ""}
                  </option>
                ))}
              </select>
              <small className="flight-recap-identity">
                Used elsewhere: {rankUsage.filter(choice => choice.pours.some(pour => pour !== cupNumber(x.bottleId))).map(choice => choice.rank).join(", ") || "None."}
              </small>
            </label>}
          </fieldset>
        ))}
      <div className={`submit-bar${submitted?" ballot-submitted":""}`}>
        <p role="status" aria-live="polite">
          {g.status!=="open"?"Submissions are closed for this round.":submitted?"Submitted. Your picks are saved for this round.":valid?editing&&g.myBallot?"Editing your picks. Resubmit to save your changes.":"Every pour has its place. Ready when you are.":decisionRound?ratingRound?"Complete all four ratings and choose Another Round or Pass for every pour.":"Choose Another Round or Pass for every pour.":"Complete every score and use each rank once."}
          {!submitted&&g.status==="open"&&<small>Your draft stays on this device until you submit.</small>}
        </p>
        {submitted?<div className="ballot-submit-actions"><button type="button" disabled className="ballot-submitted-label">✓ SUBMITTED</button>{g.status==="open"&&<button type="button" className="secondary" disabled={busy} onClick={()=>setEditing(true)}>Edit picks</button>}</div>:<button disabled={busy||!valid||locked}>{busy?"Saving…":g.status!=="open"?"Submissions closed":g.myBallot?"Resubmit picks":"Submit my ballot"}</button>}
      </div>
    </form>
  );
}
