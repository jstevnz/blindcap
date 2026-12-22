"use client";
import SeriesPhotos from "./SeriesPhotos";
import {eventDetailsFromForm} from "@/lib/event-details";
import {activeSeriesEditions,seriesEventReturn} from "@/lib/series-navigation";
import SeriesStory from "./SeriesStory";
import NightNotes from "./NightNotes";
import PublishedRecap, {type PublishedRecapData} from "./PublishedRecap";
import PostEventRecap from "./PostEventRecap";
import EventDetails,{EventDetailsFields} from "./EventDetails";
import EventBrand from "./EventBrand";
import {SeriesSummary,LatestSeriesHonors,YearHonors} from "./SeriesOverview";
import SeriesInsights from "./SeriesInsights";
import BlindcapLoading from "@/app/components/BlindcapLoading";
import {isSteveBarth} from "@/lib/icebreaker-awards";
import EventTypePicker from "@/app/components/EventTypePicker";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
import MemberPicker from "@/app/components/MemberPicker";
import SeriesLogoEditor from "@/app/components/SeriesLogo";
type Entry = {
  pepsiMiss?: boolean;
  cupNumber?: number;
  cups?: Partial<Record<"opening" | "semifinal" | "final", number>>;
  personId?: string;
  profileId?: string;
  name: string;
  bottle: string;
  distillery?: string;
  proof?: number | string;
  place?: number | string;
  award?: string;
};
type Edition = {
  eventTiming?:import("@/lib/event-timing").EventTiming|null;
  eventDetails?:import("@/lib/event-details").EventDetails;
  timings?:import("@/lib/round-timing").RecordedRoundTiming[];
  id: string;
  year: number;
  revision: number;
  source: string;
  eventId: string | null;
  eventRevision: number | null;
  eventTitle: string;
  canDelete: boolean;
  canRecap?: boolean;
  canManageNotes?: boolean;
  publishedRecap?: PublishedRecapData|null;
  canOpen: boolean;
  host?: boolean;
  phase: string;
  revealed: boolean;
  entries: Entry[] | null;
};
type Series = {
  originStory?:string;
  plannedEditions?:Record<string,import("@/lib/event-details").EventDetails>;
  logoUrl?: string | null;
  id: string;
  title: string;
  winnerAward: string;
  swillAward: string;
  canManage: boolean;
};
type Detail = Series & {
  editions: Edition[];
  leaderboard: {
    personId: string;
    name: string;
    wins: number;
    swills: number;
    years: number[];
    averagePlace?:number|null;
    averageFieldBeaten?:number|null;
    rankedYears?:number;
  }[];
  people: { id: string; name: string; profile_id: string | null }[];
};
const empty = (): Entry[] => [
  { name: "", bottle: "", award: "winner" },
  { name: "", bottle: "", award: "swill" },
];
const currentYear = new Date().getFullYear();
export default function SeriesPage({initialDetail}:{initialDetail?:Detail}) {
  const [adminOpen,setAdminOpen]=useState(false),[adminYear,setAdminYear]=useState("");
  const [detail, setDetail] = useState<Detail | null>(initialDetail??null),
    [year, setYear] = useState(currentYear),
    [count, setCount] = useState(12),
    [coordinator, setCoordinator] = useState<
      { id: string; name: string } | undefined
    >(),
    [historyYear, setHistoryYear] = useState(currentYear - 1),
    [entries, setEntries] = useState<Entry[]>(empty),
    [editing, setEditing] = useState<Edition | null>(null),
    [selectedYear, setSelectedYear] = useState("all"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [catalog, setCatalog] = useState<{ id: string; title: string }[]>([]),
    [attach, setAttach] = useState(""),
    [linkPerson, setLinkPerson] = useState("");
  async function api(operation: string, data: object = {}) {
    return request("/api/series", {
      operation,
      seriesId: detail?.id ?? new URLSearchParams(location.search).get("series"),
      ...data,
    });
  }
  async function load() {
    const id = new URLSearchParams(location.search).get("series");
    if (id) {
      const d = await api("detail", { seriesId: id });
      setDetail(d);
      const requestedYear = new URLSearchParams(location.search).get("year");
      if(requestedYear && d.editions.some((e:Edition)=>String(e.year)===requestedYear))setSelectedYear(requestedYear);
      if (d.canManage) {
        const c = await request("/api/events/catalog");
        setCatalog(
          c.events.filter(
            (e: { hostedByMe: boolean; seriesId: string | null }) => !e.seriesId && (c.communityOwner || e.hostedByMe),
          ),
        );
      }
    }
  }
  useEffect(() => {
    const refresh=()=>{if(document.visibilityState === "visible")void load().then(()=>setError("")).catch(e=>setError(e.message));};
    refresh();
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  }, []);
  useEffect(()=>{
    if(detail && selectedYear!=="all" && new URLSearchParams(location.search).get("year")===selectedYear)document.getElementById(`series-year-${selectedYear}`)?.scrollIntoView({block:"start"});
  },[detail,selectedYear]);
  async function run(f: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function removeEdition(edition:Edition){
    if(!detail || busy)return;
    const title=edition.eventTitle || `${detail.title} ${edition.year}`;
    if(!window.confirm(`Permanently delete ${title}? This removes this year’s ${edition.eventId?"scores, invitations, tasting history, private notes and recap":"historical results and awards"} for everyone. This cannot be undone. The series and its other years will be kept.`))return;
    await run(async()=>{
      if(edition.eventId){
        const response=await fetch(`/api/events/${edition.eventId}`,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:edition.eventRevision,title:edition.eventTitle,confirmed:true})});
        const data=await response.json();if(!response.ok)throw new Error(data.error??"Unable to delete this event.");
      }else await api("delete-history",{editionId:edition.id,year:edition.year,revision:edition.revision,title:detail.title,confirmed:true});
      if(editing?.id===edition.id){setEditing(null);setEntries(empty());}
      await load();setNotice(`${title} was deleted. The series and other years are unchanged.`);
    });
  }
  async function removeSeries() {
    if (!detail?.canManage || busy) return;
    if (!window.confirm(
      `Permanently delete “${detail.title}”? This removes its imported historical results, leaderboard, series awards, private year notes and recaps. Linked BlindCap events will become standalone events and keep their scores and invitations.`,
    )) return;
    await run(async () => {
      await api("delete-series", { title: detail.title, confirmed: true });
      location.assign("/events");
    });
  }
  const field = (i: number, key: keyof Entry, value: string) =>
    setEntries((rows) =>
      rows.map((r, j) => (i === j ? { ...r, [key]: value } : r)),
    );
  const activeEditions=detail?activeSeriesEditions(detail.editions):[];
  const adminEditions=detail?.editions.filter(e=>detail.canManage||e.canManageNotes||e.canRecap||e.canDelete)??[];
  const adminEdition=adminEditions.find(e=>e.id===adminYear)??adminEditions.find(e=>String(e.year)===selectedYear)??[...adminEditions].sort((a,b)=>b.year-a.year)[0];
  const hasAdmin=!!detail&&(detail.canManage||adminEditions.length>0);
  function openAdmin(){setAdminOpen(true);requestAnimationFrame(()=>document.getElementById("series-admin")?.scrollIntoView({behavior:"smooth",block:"start"}));}
  function editHistory(edition:Edition){setEditing(edition);setHistoryYear(edition.year);setEntries(edition.entries??empty());setAdminOpen(true);requestAnimationFrame(()=>{const tool=document.getElementById("series-history-editor") as HTMLDetailsElement|null;if(tool)tool.open=true;document.getElementById("history-form")?.scrollIntoView({behavior:"smooth",block:"start"});});}
  return (
    <main className="series-dashboard">
      <a className="series-back-link" href="/events">← Events</a>
      {detail&&<EventBrand logoUrl={detail.logoUrl} title={detail.title} seriesId={detail.id}/>}
      {error&&<p role="alert" className="error">{error}</p>}
      {notice&&<p role="status" className="notice">{notice}</p>}
      {!detail?<BlindcapLoading label="Loading series…"/>:<>
        <SeriesSummary title={detail.title} editions={detail.editions}/>
        <nav className="series-dashboard-nav" aria-label="Series sections"><a href="#series-years">Through the years</a><a href="#series-insights">Series stats</a><a href="#series-leaderboard">Leaderboard</a><a href="#series-photos">Photos</a>{detail.originStory?.trim()&&<a href="#series-event-history">Event history</a>}{hasAdmin&&<button className="secondary" type="button" onClick={openAdmin}>Admin & editing</button>}</nav>
        {activeEditions.length>0&&<div className="series-active-events">{activeEditions.map(edition=>{const resume=seriesEventReturn(edition);return <section className="series-card series-active-event" key={edition.id} aria-label={`Active event: ${edition.eventTitle}`}><p className="eyebrow">● Active event · {edition.year}</p><h2>{edition.eventTitle}</h2><p>{resume.status}. Pick up where you left off.</p><a className="button" href={resume.href}>{resume.action} →</a></section>;})}</div>}
        <div className="series-dashboard-grid"><LatestSeriesHonors seriesId={detail.id} editions={detail.editions} winnerAward={detail.winnerAward} swillAward={detail.swillAward}/>
          <section className="series-card" id="series-leaderboard">
            <p className="eyebrow">THE LONG GAME</p><h2>The running leaderboard</h2>
            <p>
              Long-term results, consistency and participation determine the order. Totals include historical records and revealed events.
            </p>
            {!detail.leaderboard.length ? (
              <p>Award totals appear after results are recorded or revealed.</p>
            ) : (
              <><div className="series-leader-preview">{detail.leaderboard.slice(0,3).map(row=><div key={row.personId}><strong>{row.name}</strong><span>{row.wins} {row.wins===1?"win":"wins"} · Avg. finish {row.averagePlace?.toFixed(2)??"—"} · {row.years.length} {row.years.length===1?"year":"years"} · {row.swills} Swill</span></div>)}</div><details className="series-leaderboard-all"><summary>Full leaderboard · {detail.leaderboard.length} participants</summary>              <div className="table-scroll">
                <table className="series-leader-table"><colgroup><col/><col/><col/><col/><col/></colgroup>
                  <thead>
                    <tr><th>Participant</th><th title={detail.winnerAward}>Tumbler</th><th>Avg. Finish</th><th>Years</th><th title={detail.swillAward}>Swill</th></tr>
                  </thead>
                  <tbody>
                    {detail.leaderboard.map((r) => (
                      <tr key={r.personId}>
                        <th scope="row">{r.name}</th><td>{r.wins}</td>
                        <td title={r.averageFieldBeaten==null?"No recorded placements":`${r.averageFieldBeaten.toFixed(1)}% of field beaten`}>{r.averagePlace?.toFixed(2)??"—"}</td>
                        <td><details className="leaderboard-years"><summary aria-label={`${r.years.length} ${r.years.length===1?"year":"years"} participated; show years`}>{r.years.length}</summary><small>{[...r.years].sort((a,b)=>a-b).join(", ")}</small></details></td><td>{r.swills}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div></details></>
            )}
          </section>
        </div>
        <SeriesStory story={detail.originStory}/>
        <SeriesPhotos seriesId={detail.id} title={detail.title} years={detail.editions.map(e=>e.year)}/>
        <div id="series-insights"><SeriesInsights editions={detail.editions} seriesName={detail.title}/></div>
          <section className="series-years" id="series-years">
            <div className="series-section-heading"><div><p className="eyebrow">YOUR COLLECTION OF NIGHTS</p><h2>Through the years</h2><p>Open a year for its bottles, final standings and shared recap.</p></div>
            <label>
              Show year
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                <option value="all">All years</option>
                {detail.editions.map((e) => (
                  <option key={e.id} value={e.year}>
                    {e.year}
                  </option>
                ))}
              </select>
            </label></div>
            {!detail.editions.length && <p>No annual editions yet.</p>}
            {detail.editions
              .filter(
                (e) =>
                  selectedYear === "all" || String(e.year) === selectedYear,
              )
              .map((edition) => (
                <article className="edition series-year-card" key={edition.id} id={`series-year-${edition.year}`}>
                  <div className="series-year-heading"><h3>{edition.year}</h3><a href={`?series=${detail.id}&photos=${edition.year}#series-photos`}>Photos →</a><span className="series-year-state">{edition.revealed ? "Results recorded" : edition.phase === "setup" ? "Getting ready" : edition.phase === "complete" ? "Waiting for The Reveal" : "Tasting in progress"}</span></div>
                  {edition.eventId&&<EventDetails details={edition.eventDetails}/>}
                  <p className="fine">{edition.source === "Historical entry" ? "Historical record" : "BlindCap tasting"}{!edition.revealed && " · Bottle identities remain hidden"}</p>
                  {edition.canOpen && edition.eventId && (
                    <a className="series-text-link" href={edition.revealed ? `/event/${edition.eventId}` : seriesEventReturn(edition).href}>
                      {edition.revealed ? "Open The Reveal" : "Return to active event"} →
                    </a>
                  )}
                  {edition.publishedRecap && <PublishedRecap recap={edition.publishedRecap} title={`${detail.title} ${edition.year}`} />}
                  {edition.entries ? (
                    <><YearHonors seriesId={detail.id} entries={edition.entries} winnerAward={detail.winnerAward} swillAward={detail.swillAward}/><details className="series-year-results" open={selectedYear!=="all"}><summary>Final standings · {edition.entries.length} bottles</summary><div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Place</th>
                            <th>Participant</th>
                            <th>Bottle</th>
                            <th>Distillery</th>
                            <th>Proof</th>
                            {edition.eventId && <th>Award</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {[...edition.entries].sort((a, b) => (Number(a.place) || Infinity) - (Number(b.place) || Infinity)).map((r, i) => (
                            <tr key={r.personId ?? i}>
                              <td>{r.place ?? "—"}</td>
                              <td>{r.name}</td>
                              <td>{r.bottle || "Not recorded"}{r.cupNumber !== undefined && <small>Cup {r.cupNumber}</small>}{r.cups && <small>{Object.entries(r.cups).map(([round, cup]) => `${round === "opening" ? "Round 1" : round === "semifinal" ? "Round 2" : "Championship"}: Cup ${cup}`).join(" · ")}</small>}</td>
                              <td>{r.distillery || "—"}</td>
                              <td>
                                {r.proof
                                  ? r.proof
                                  : "—"}
                              </td>
                              {edition.eventId && <td>
                                {r.award === "winner"
                                  ? detail.winnerAward
                                  : r.award === "swill"
                                    ? detail.swillAward
                                    : r.pepsiMiss ? "" : "—"}
                                {r.pepsiMiss && <small>“Pepsi Miss” Award</small>}
                              </td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div></details></>
                  ) : (
                    <p>The entries and results are still a mystery.</p>
                  )}

                </article>
              ))}
          </section>
        {hasAdmin&&<details className="series-admin" id="series-admin" open={adminOpen} onToggle={event=>setAdminOpen(event.currentTarget.open)}><summary>Admin & editing <span>Year management, private notes and series settings</span></summary><div className="series-admin-content">
          {adminEdition&&<section className="series-admin-year"><h2>Manage a year</h2><label>Choose year<select value={adminEdition.id} onChange={event=>setAdminYear(event.target.value)}>{[...adminEditions].sort((a,b)=>b.year-a.year).map(e=><option key={e.id} value={e.id}>{e.year} · {e.eventTitle}</option>)}</select></label><div key={adminEdition.id}>
            {adminEdition.canManageNotes&&<NightNotes editionId={adminEdition.id}/>}
            {adminEdition.canRecap&&<PostEventRecap editionId={adminEdition.id} title={`${detail.title} ${adminEdition.year}`} onPublished={complete=>{if(complete)setAdminOpen(false);void load();}}/>}
            {detail.canManage&&!adminEdition.eventId&&<button className="secondary" onClick={()=>editHistory(adminEdition)}>Edit historical record</button>}
            {adminEdition.canDelete&&<button className="secondary danger-outline" type="button" disabled={busy} onClick={()=>removeEdition(adminEdition)}>Delete {adminEdition.year} event</button>}
          </div></section>}
          {detail.canManage&&<details className="series-admin-tool"><summary>Event history</summary><form onSubmit={event=>{event.preventDefault();const originStory=String(new FormData(event.currentTarget).get("originStory")??"");void run(async()=>{await api("save-origin-story",{originStory});await load();setNotice("Event history saved.");});}}><label>How it all started<textarea key={detail.originStory??""} name="originStory" defaultValue={detail.originStory??""} maxLength={4000} rows={7} disabled={busy} placeholder="Share the story behind this series…"/></label><p className="fine">Visible to members who have access to this series. Keep annual plans and tasting rules in their event pages. Leave blank to hide this section.</p><button disabled={busy}>Save event history</button></form></details>}
          {detail.canManage && (
            <details className="series-admin-tool"><summary>Series logo</summary><SeriesLogoEditor
              seriesId={detail.id}
              hasLogo={!!detail.logoUrl}
              onSaved={load}
            /></details>
          )}
          {detail.canManage && (
            <details className="series-admin-tool" ><summary>Award names</summary><section className="panel">
              
              <p>These names appear in the series leaderboard, event reveals, and member trophy cabinets.</p>
              <form onSubmit={(event) => {
                event.preventDefault();
                if (busy) return;
                const values = new FormData(event.currentTarget);
                void run(async () => {
                  const saved = await api("rename-awards", {
                    winnerAward: values.get("winnerAward"),
                    swillAward: values.get("swillAward"),
                  });
                  setDetail((current) => current && ({
                    ...current,
                    winnerAward: saved.winnerAward,
                    swillAward: saved.swillAward,
                  }));
                  setNotice("Award names saved.");
                });
              }} key={JSON.stringify([detail.id, detail.winnerAward, detail.swillAward])}>
                <label>Winner award
                  <input name="winnerAward" defaultValue={detail.winnerAward} required maxLength={80} />
                </label>
                <label>Last-place award
                  <input name="swillAward" defaultValue={detail.swillAward} required maxLength={80} />
                </label>
                <button type="submit" disabled={busy}>Save award names</button>
              </form>
            </section></details>
          )}
          {detail.canManage && (
            <>
              <details className="series-admin-tool" ><summary>Create an annual edition</summary><section className="panel">
                
                <p>
                  The coordinator manages this edition’s setup, invitations,
                  judging and reveal. You keep control of the series.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const selectedEventType = new FormData(e.currentTarget).get(
                      "eventType",
                    );
                    const fields=new FormData(e.currentTarget),eventDetails=eventDetailsFromForm(fields);
                    const blindConfirmed=fields.get("blindConfirmed")==="on";
                    run(async () => {
                      const r = await api("create-edition", {
                        year,
                        eventDetails,
                        eventType: selectedEventType,
                        tasterCount: count,
                        coordinatorId: coordinator?.id,
                        blindConfirmed,
                      });
                      if (coordinator) {
                        await load();
                        setNotice(
                          r.hostEmailWarning??`Annual edition created. ${coordinator.name} has been emailed a hosting invitation. Your access is sealed for blind participation.`,
                        );
                      } else location.href = `/event/${r.eventId}`;
                    });
                  }}
                >
                  <label>
                    Year
                    <input
                      required
                      type="number"
                      min={1900}
                      max={2200}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                    />
                  </label>
                  <EventDetailsFields key={`${detail.id}:${year}`} initial={detail.plannedEditions?.[String(year)]} disabled={busy}/>
                  <EventTypePicker />
                  <label>
                    Tasters / bottles
                    <select
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                    >
                      {Array.from({ length: 15 }, (_, i) => (
                        <option key={i} value={i + 2}>
                          {i + 2}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    {coordinator
                      ? `Coordinator: ${coordinator.name}`
                      : "You will coordinate this edition unless you select another member."}
                  </p>
                  <MemberPicker
                    selected={coordinator}
                    onSelect={(p) =>
                      setCoordinator({ id: p.id, name: p.displayName })
                    }
                    onClear={() => setCoordinator(undefined)}
                  />
                  {coordinator&&<label className="checkbox-label"><input type="checkbox" name="blindConfirmed" required/><span>I will participate blind. Assign this host and seal my access to bottle submissions, pour sheets and unrevealed results now.</span></label>}
                  <button disabled={busy}>Create annual edition</button>
                </form>
              </section></details>
              <details className="series-admin-tool" ><summary>Add an existing event to this series</summary><section className="panel">
                
                <p>Only standalone events can be added. Events already in a series stay with their current series.</p>
                {!catalog.length && <p>No standalone events are available to add.</p>}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await api("attach-event", { year, eventId: attach });
                      await load();
                      setNotice(
                        "Existing event linked. Its ballots are unchanged.",
                      );
                    });
                  }}
                >
                  <label>
                    Year
                    <input
                      required
                      type="number"
                      min={1900}
                      max={2200}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Existing event
                    <select
                      required
                      value={attach}
                      onChange={(e) => setAttach(e.target.value)}
                    >
                      <option value="">Select an event</option>
                      {catalog.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy}>Link existing event</button>
                </form>
              </section></details>
              <details className="series-admin-tool" id="series-history-editor"><summary>Add or edit historical results</summary><section className="panel" id="history-form">
                <h2>{editing ? "Edit" : "Add"} a historical year</h2>
                <p>
                  Record names and awards without recreating Blindcap scores.
                  Bottle details and placements are optional. Historical names
                  can be linked to profiles below.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await api("save-history", {
                        year: historyYear,
                        entries,
                        editionId: editing?.id,
                        revision: editing?.revision,
                      });
                      setEntries(empty());
                      setEditing(null);
                      await load();
                      setNotice("Historical results saved.");
                    });
                  }}
                >
                  <label>
                    Year
                    <input
                      required
                      disabled={!!editing}
                      type="number"
                      min={1900}
                      max={2200}
                      value={historyYear}
                      onChange={(e) => setHistoryYear(Number(e.target.value))}
                    />
                  </label>
                  {entries.map((r, i) => (
                    <fieldset key={i}>
                      <legend>Participant {i + 1}</legend>
                      <MemberPicker
                        selected={
                          r.profileId
                            ? { id: r.profileId, name: r.name }
                            : undefined
                        }
                        onSelect={(p) =>
                          setEntries((rows) =>
                            rows.map((x, j) =>
                              i === j
                                ? { ...x, name: p.displayName, profileId: p.id }
                                : x,
                            ),
                          )
                        }
                        onClear={() =>
                          setEntries((rows) =>
                            rows.map((x, j) =>
                              i === j ? { ...x, profileId: undefined } : x,
                            ),
                          )
                        }
                      />
                      <label>
                        Name
                        <input
                          required
                          maxLength={100}
                          value={r.name}
                          onChange={(e) => field(i, "name", e.target.value)}
                        />
                      </label>
                      <label>
                        Bottle name (optional)
                        <input
                          maxLength={150}
                          value={r.bottle}
                          onChange={(e) => field(i, "bottle", e.target.value)}
                        />
                      </label>
                      <label>
                        Distillery (optional)
                        <input
                          maxLength={150}
                          value={r.distillery ?? ""}
                          onChange={(e) =>
                            field(i, "distillery", e.target.value)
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
                          onChange={(e) => field(i, "proof", e.target.value)}
                        />
                      </label>
                      <label>
                        Place (optional)
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={r.place ?? ""}
                          onChange={(e) => field(i, "place", e.target.value)}
                        />
                      </label>
                      <label>
                        Award
                        <select
                          value={r.award ?? ""}
                          onChange={(e) => field(i, "award", e.target.value)}
                        >
                          <option value="">No award recorded</option>
                          <option value="winner">{detail.winnerAward}</option>
                          <option value="swill">{detail.swillAward}</option>
                        </select>
                      </label>
                      {(isSteveBarth(r.name) || r.pepsiMiss) && <label className="checkbox-label"><input type="checkbox" checked={!!r.pepsiMiss} onChange={event=>setEntries(rows=>rows.map((row,j)=>i===j?{...row,pepsiMiss:event.target.checked}:row))} /><span>Steve missed Pepsi in this year’s Ice Breaker · “Pepsi Miss” Award</span></label>}
                      {entries.length > 2 && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            setEntries((rows) => rows.filter((_, j) => i !== j))
                          }
                        >
                          Remove participant
                        </button>
                      )}
                    </fieldset>
                  ))}
                  <div className="actions">
                    <button
                      type="button"
                      className="secondary"
                      disabled={entries.length >= 100}
                      onClick={() =>
                        setEntries([...entries, { name: "", bottle: "" }])
                      }
                    >
                      Add participant
                    </button>
                    <button disabled={busy}>Save historical year</button>
                    {editing && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setEditing(null);
                          setEntries(empty());
                        }}
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                </form>
              </section></details>
              {detail.people.some((p) => !p.profile_id) && (
                <details className="series-admin-tool" ><summary>Connect historical names to profiles</summary><section className="panel">
                  
                  <p>
                    Link a name once to carry its awards across all recorded
                    years onto that member’s profile.
                  </p>
                  <label>
                    Historical participant
                    <select
                      value={linkPerson}
                      onChange={(e) => setLinkPerson(e.target.value)}
                    >
                      <option value="">Choose a name</option>
                      {detail.people
                        .filter((p) => !p.profile_id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  {linkPerson && (
                    <MemberPicker
                      onClear={() => {}}
                      onSelect={(p) => {
                        if (
                          window.confirm(
                            `Connect this historical name to ${p.displayName}?`,
                          )
                        )
                          run(async () => {
                            await api("link-person", {
                              personId: linkPerson,
                              profileId: p.id,
                            });
                            setLinkPerson("");
                            await load();
                            setNotice("Historical awards connected.");
                          });
                      }}
                    />
                  )}
                </section></details>
              )}
              <details className="series-admin-tool" ><summary>Delete series</summary><section className="panel">
                
                <p>Remove this series and its historical records. Linked events will become standalone events and keep their scores and invitations.</p>
                <button className="secondary danger-outline" type="button" disabled={busy} onClick={removeSeries}>
                  Delete series
                </button>
              </section></details>
            </>
          )}        </div></details>}
      </>}
    </main>
  );
}
