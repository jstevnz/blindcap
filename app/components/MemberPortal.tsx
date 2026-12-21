"use client";
import {useLiveRefresh} from "./useLiveRefresh";
import {singleWinnerSeries,singleAwardSeries,seriesAwardArtwork} from "@/lib/award-art";

import {portalHistoryStats} from "@/lib/portal-history-stats";
import PersonalTasteProfile from "./PersonalTasteProfile";
import type {TasteHistory} from "@/lib/taste-profile";
import Image from "next/image";
import {activePortalEvents} from "@/lib/portal-events";
import EventInMotion from "./EventInMotion";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
import type { EventSummary } from "@/lib/event-management";
import Avatar from "./Avatar";
import AwardIcon from "./AwardIcon";
import BlindcapLoading from "./BlindcapLoading";
import LoadingLink from "./LoadingLink";

type PortalProfile = {
  firstName?: string;
  lastName?: string;
  displayName: string;
  avatarUrl?: string | null;
  role: string;
};

type Recap = TasteHistory & {
  id: string;
  title: string;
  participating: boolean;
  host: boolean;
  bottle: { name: string; result: { place: number; score: number } | null } | null;
};

type HistoricalRecap = {seriesId:string;title:string;logoUrl?:string|null;year:number;eventId:string|null;host?:boolean;participating?:boolean;own:{bottle:string;place?:number}|null};

type Invitation = {
  event_id: string;
  participant_id: string;
  title: string;
  host: string;
  logoUrl?: string | null;
};

type Award = {
  eventId?: string;
  seriesId: string|null;
  title: string;
  winnerAward: string;
  swillAward: string;
  wins: number;
  swills: number;
  pepsiMisses?: number;
};

export default function MemberPortal({
  profile,
  signingOut,
  onSignOut,
  error,
}: {
  profile: PortalProfile;
  signingOut: boolean;
  onSignOut: () => void;
  error: string;
}) {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [recaps, setRecaps] = useState<Recap[] | null>(null);
  const [historicalRecaps,setHistoricalRecaps]=useState<HistoricalRecap[]|null>(null);
  const [loading, setLoading] = useState(true);
  const [invitations, setInvitations] = useState<Invitation[] | null>(null);
  const [awards, setAwards] = useState<Award[] | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      request("/api/events/catalog"),
      request("/api/history"),
      request("/api/community", { operation: "invitations", includeLogo: true, notify: false }),
      request("/api/series", { operation: "achievements" }),
      request("/api/series", { operation: "personal-history" }),
    ]).then(([catalog, history, invited, achievements, annual]) => {
      if (!active) return;
      if (catalog.status === "fulfilled") setEvents(catalog.value.events);
      if (history.status === "fulfilled") {
        setRecaps(history.value.events.filter((event: Recap) => event.participating||event.host));
      }
      if (invited.status === "fulfilled") setInvitations(invited.value.invitations);
      if (achievements.status === "fulfilled") {
        setAwards(achievements.value.achievements.filter((award: Award) => award.wins > 0 || award.swills > 0 || (award.pepsiMisses ?? 0)>0));
      }
      if(annual.status === "fulfilled")setHistoricalRecaps((annual.value.seriesHistory??annual.value.records).filter((r:HistoricalRecap)=>r.host||r.participating||r.own));
      setLoading(false);
    });
    async function refreshEvents() {
      if(document.visibilityState !== "visible")return;
      const history=await Promise.allSettled([request("/api/history")]);
      if(active&&history[0].status==='fulfilled')setRecaps(history[0].value.events.filter((event:Recap)=>event.participating||event.host));
    }
    async function refreshSummaries() {
      if(document.visibilityState !== "visible")return;
      const [achievements,annual]=await Promise.allSettled([
        request("/api/series",{operation:"achievements"}),
        request("/api/series",{operation:"personal-history"}),
      ]);
      if(!active)return;
      if(achievements.status === "fulfilled")setAwards(achievements.value.achievements.filter((award:Award)=>award.wins>0||award.swills>0||(award.pepsiMisses??0)>0));
      if(annual.status === "fulfilled")setHistoricalRecaps((annual.value.seriesHistory??annual.value.records).filter((r:HistoricalRecap)=>r.host||r.participating||r.own));
    }
    window.addEventListener("focus",refreshSummaries);
    document.addEventListener("visibilitychange",refreshSummaries);
    const timer=window.setInterval(refreshEvents,30000);
    window.addEventListener("focus",refreshEvents);
    document.addEventListener("visibilitychange",refreshEvents);
    return () => { active = false;window.removeEventListener("focus",refreshSummaries);document.removeEventListener("visibilitychange",refreshSummaries);window.clearInterval(timer);window.removeEventListener("focus",refreshEvents);document.removeEventListener("visibilitychange",refreshEvents); };
  }, []);

  useLiveRefresh(async(signal)=>{
    const [catalog,invited]=await Promise.allSettled([request('/api/events/catalog',undefined,{signal}),request('/api/community',{operation:'invitations',includeLogo:true,notify:false},{signal})]);
    if(signal.aborted)return;if(catalog.status==='fulfilled')setEvents(catalog.value.events);if(invited.status==='fulfilled')setInvitations(invited.value.invitations);
  },{enabled:!loading});

  const winnerIconSeries=singleWinnerSeries(awards??[]),swillIconSeries=singleAwardSeries(awards??[],"swill");
  const winnerArt=seriesAwardArtwork("winner",winnerIconSeries),swillArt=seriesAwardArtwork("swill",swillIconSeries);
  const winnerTotal=(awards??[]).reduce((total,a)=>total+a.wins,0),swillTotal=(awards??[]).reduce((total,a)=>total+a.swills,0);
  const catalogOrder = new Map(events?.map((event, index) => [event.id, index]));
  const annualByEvent=new Map((historicalRecaps??[]).filter(r=>r.eventId).map(r=>[r.eventId,r]));
  const recentRecaps = [
    ...(recaps??[]).map(event=>({id:event.id,host:event.host,title:annualByEvent.get(event.id)?.title??event.title,logoUrl:annualByEvent.get(event.id)?.logoUrl,href:`/event/${event.id}`,year:annualByEvent.get(event.id)?.year??(events?.find(e=>e.id===event.id)?.createdAt ? new Date(events.find(e=>e.id===event.id)!.createdAt).getFullYear() : 0),order:catalogOrder.get(event.id)??Number.MAX_SAFE_INTEGER,bottle:event.bottle?.name,place:event.bottle?.result?.place,score:event.bottle?.result?.score})),
    ...(historicalRecaps??[]).filter(r=>!r.eventId).map(r=>({id:`${r.seriesId}:${r.year}`,host:!!r.host,title:r.title,logoUrl:r.logoUrl,href:`/events?series=${r.seriesId}&year=${r.year}`,year:r.year,order:Number.MAX_SAFE_INTEGER,bottle:r.own?.bottle,place:r.own?.place,score:undefined})),
  ].sort((a,b)=>b.year-a.year||a.order-b.order||a.title.localeCompare(b.title));
  const hosted = events?.filter((event) => event.hostedByMe);
  const activeEvents = activePortalEvents(events ?? []);
  const featured = activeEvents[0];
  const invitation = invitations?.[0];
  const otherEvents = activeEvents.slice(1);
  const historyStats=portalHistoryStats(recaps??[],historicalRecaps??[]);
  const statsReady=recaps!==null&&historicalRecaps!==null;
  const averagePlace=statsReady&&historyStats.averagePlace!==null?historyStats.averagePlace.toFixed(1):"—";
  const firstName = profile.firstName || profile.displayName.trim().split(/\s+/)[0] || "taster";
  const formattedDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  const owner = profile.role === "owner";
  const hasDataError = !loading && (events === null || recaps === null || historicalRecaps === null || invitations === null || awards === null);

  async function joinEvent(invite: Invitation) {
    if (joining) return;
    setJoining(true);
    setJoinError("");
    try {
      await request("/api/community", {
        operation: "accept",
        eventId: invite.event_id,
        participantId: invite.participant_id,
      });
      location.assign(`/event/${invite.event_id}`);
    } catch (error) {
      setJoinError((error as Error).message);
      setJoining(false);
    }
  }

  return (
    <div className="member-portal">
      <header className="portal-header">
        <LoadingLink href="/" aria-label="BlindCap home">
          <Image src="/brand/blindcap-wordmark-print.svg" width={165} height={30} alt="BlindCap" />
        </LoadingLink>
        <nav aria-label="Member portal">
          <LoadingLink href="/" aria-current="page">Home</LoadingLink>
          <LoadingLink href="/events">Events</LoadingLink>
          <LoadingLink href="/events/history">History & awards</LoadingLink>
          {owner && <LoadingLink href="/members">Signup reviews</LoadingLink>}
        </nav>
        <div className="portal-header-actions">
          <LoadingLink className="portal-profile-link" href="/account" aria-label="My profile">
            <Avatar name={profile.displayName} url={profile.avatarUrl} />
          </LoadingLink>
        </div>
      </header>

      <main className="portal-main">
        <section className="portal-welcome" aria-labelledby="portal-heading">
          <div>
            <p className="eyebrow">{formattedDate}</p>
            <h1 id="portal-heading">Welcome, <em>{firstName}.</em></h1>
            <p>Find your events, pick up where you left off, and revisit your reveals.</p>
          </div>
          <dl className="portal-stats">
            <div><dt>{statsReady&&historyStats.tasted===0&&historyStats.hosted>0?"Events hosted":"Events tasted"}</dt><dd>{statsReady?(historyStats.tasted||historyStats.hosted):"—"}</dd></div>
            <div><dt>Avg. bottle place</dt><dd>{averagePlace}</dd></div>
            {(invitations?.length??0)>0?<div><dt>Invitations</dt><dd>{invitations!.length}</dd></div>:<div><dt>Best finish</dt><dd>{statsReady&&historyStats.bestFinish!==null?`#${historyStats.bestFinish}`:"—"}</dd></div>}
          </dl>
        </section>

        {loading && <BlindcapLoading label="Loading your tasting dashboard…" />}
        {hasDataError && <p className="notice" role="status">Some dashboard details couldn’t load. <LoadingLink href="/events">Open Events →</LoadingLink></p>}
        {error && <p className="error" role="alert">{error}</p>}

        {!loading && <div className="portal-grid">
          <section className="portal-card portal-feature">
            {featured ? <EventInMotion event={featured} others={otherEvents} /> : invitation ? (
              <div className="portal-invite">
                <div>
                  <p className="eyebrow">Your newest invitation</p>
                  <h2>{invitation.title}</h2>
                  <button className="portal-pill" type="button" disabled={joining} onClick={() => joinEvent(invitation)}>
                    {joining ? "Joining…" : "Join event"} <span aria-hidden="true">→</span>
                  </button>
                  {joinError && <p role="alert">{joinError}</p>}
                  {invitations && invitations.length > 1 && <p className="portal-more-invites"><LoadingLink href="/events">View all {invitations.length} invitations →</LoadingLink></p>}
                </div>
                {invitation.logoUrl && <img className="portal-invite-logo" src={invitation.logoUrl} alt={`${invitation.title} logo`} />}
              </div>
            ) : (
              <>
                <p className="eyebrow">Your invitations</p>
                <h2>Your next invitation belongs here.</h2>
                <p>{invitations ? "When a host invites you to a tasting, you can join from this dashboard." : "Open Events to check your invitations."}</p>
                <LoadingLink className="button portal-pill" href="/events">Browse events <span aria-hidden="true">→</span></LoadingLink>
              </>
            )}
          </section>

          {featured && invitation && <section className="portal-card portal-pending-invite">
            <p className="eyebrow">Your newest invitation</p>
            <h2>{invitation.title}</h2>
            <button className="portal-pill" type="button" disabled={joining} onClick={()=>joinEvent(invitation)}>{joining ? "Joining…" : "Join event"} →</button>
            {joinError && <p role="alert">{joinError}</p>}
            {(invitations?.length ?? 0)>1 && <p><LoadingLink href="/events">View all invitations →</LoadingLink></p>}
          </section>}

          <PersonalTasteProfile events={recaps} loading={loading} />

          <div className="portal-recap-row">
          <section className="portal-card portal-reveals">
            <div className="portal-card-heading">
              <h2>Recent reveals</h2>
              <LoadingLink href="/events/history">View history →</LoadingLink>
            </div>
            {recentRecaps.length ? (
              <ul className="portal-list">
                {recentRecaps.slice(0, 2).map((event) => (
                  <li key={event.id} className="portal-reveal-item">
                    <LoadingLink className="portal-reveal-link" href={event.href}>
                      {event.logoUrl&&<img className="portal-reveal-logo" src={event.logoUrl} alt={`${event.title} logo`}/>}
                      <span><strong>{event.title}{event.year&&!event.title.includes(String(event.year))?` · ${event.year}`:""}</strong>
                        {event.host&&<small className="portal-reveal-role">Hosted</small>}
                        {event.bottle && <small>{event.bottle}{event.place ? ` · Place ${event.place}` : ""}{event.score!==undefined ? ` · ${event.score.toFixed(1)} pts` : ""}</small>}
                      </span>
                    </LoadingLink>
                  </li>
                ))}
              </ul>
            ) : <p>{recaps ? "Your results will appear here once a host reveals a tasting you joined." : "Your tasting history is available from History & awards."}</p>}
          </section>

          {owner ? (
            <section className="portal-card">
              <h2>Participant directory</h2>
              <p>Search signups and see who’s approved or awaiting review.</p>
              <LoadingLink href="/members/directory">Browse all participants →</LoadingLink>
            </section>
          ) : (
          <LoadingLink className="portal-card portal-awards-link" href="/events/history">
            <div className="portal-card-heading"><h2>History &amp; Awards</h2><span aria-hidden="true">→</span></div>
            <p>Revisit your bottles, final standings, and awards.</p>
            {awards?.length ? <div className="portal-award-totals">
              {winnerTotal>0&&<div><AwardIcon kind="winner" seriesId={winnerIconSeries}/><span><strong>{winnerTotal}</strong> {!winnerArt&&"Tumbler "}{winnerTotal===1?"win":"wins"}</span></div>}
              {swillTotal>0&&<div><AwardIcon kind="swill" seriesId={swillIconSeries}/><span><strong>{swillTotal}</strong> {swillArt?(swillTotal===1?"last-place finish":"last-place finishes"):`Swill ${swillTotal===1?"Award":"Awards"}`}</span></div>}
              {awards.reduce((total, award) => total + (award.pepsiMisses ?? 0), 0) > 0 && <div><AwardIcon kind="pepsi-miss" /><span><strong>{awards.reduce((total,award)=>total+(award.pepsiMisses ?? 0),0)}</strong> Pepsi Miss {awards.reduce((total,award)=>total+(award.pepsiMisses ?? 0),0)===1?"Award":"Awards"}</span></div>}
            </div> : <p className="fine">{awards ? "Your trophy cabinet is ready for your first award." : "View your history and trophy cabinet."}</p>}
          </LoadingLink>
          )}
          </div>
          <section className="portal-card portal-host">
            <h2>Host a tasting</h2>
            <p>{hosted?.length ? `${hosted.length} hosted ${hosted.length === 1 ? "event" : "events"}. ` : ""}Create an event, invite your group, and run a blind tasting.</p>
            <a className="button portal-pill secondary" href="/events?create=1">Create an event <span aria-hidden="true">→</span></a>
          </section>

          <section className="portal-card portal-profile">
            <div className="portal-profile-heading">
              <Avatar name={profile.displayName} url={profile.avatarUrl} />
              <div>
                <p className="eyebrow">Your account</p>
                <h2>{profile.displayName}</h2>
              </div>
            </div>
            <LoadingLink href="/account">My profile & password →</LoadingLink>
          </section>
        </div>}
      </main>

      <footer className="portal-footer">
        <span>BLINDCAP</span>
        <span>Signed in as {profile.displayName}</span>
        <button className="text-button" type="button" disabled={signingOut} onClick={onSignOut}>
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </footer>
    </div>
  );
}
