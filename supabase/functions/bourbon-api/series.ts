import {distilleryLabel} from "./distilleries.ts";
import {photoUploadAction,deleteSeriesPhoto} from "./photo-uploads.ts";
import {tasterPace} from "./taster-pace.ts";
import {seriesPhotos} from "./series-photos.ts";
import {eventTiming} from "./event-timing.ts";
import {sealSeriesCreator} from "./host-invitation.ts";
import {deliverHostInvitation} from "./host-invitation-service.ts";
import type {Deliver} from "./enrollment.ts";
import {publishedYearRecaps} from "./published-recap.ts";
import {recordedRoundTimings} from "./round-timing.ts";
import {isSteveBarth,missedPepsi,editHistoricalPepsiMiss,PEPSI_MISS_AWARD,type CabinetAward} from "./icebreaker-awards.ts";
import {profileName} from "./names.ts";
import { newIcebreaker } from "./icebreaker.ts";
import {canDeleteEvent} from "./event-management.ts";
import {isBlindLocked} from "./blind-access.ts";
import {requireEventType,eventTypeFor} from "./event-types.ts";
import { logoBucket, seriesLogoUrl, seriesLogoAction } from "./series-logos.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createEvent, isEventAdmin, type Actor, type Event } from "./engine.ts";
import { getProfile, rate } from "./community.ts";
import {
  annualYear,
  historyEntries,
  revealedEntries,
  leaderboard,
  type HistoryEntry,
} from "./series-shared.ts";
const check = (error: unknown) => {
  if (error)
    throw new Error(
      "Unable to save this change. The year or linked profile may already be in use.",
    );
};
const text = (v: unknown, max: number) => {
  const s = String(v ?? "").trim();
  if (!s || s.length > max)
    throw new Error(`Enter text of 1–${max} characters.`);
  return s;
};
export async function seriesAction(
  input: Record<string, any>,
  db: SupabaseClient,
  a: Actor,
  deliverHost?: Deliver,
) {
  const p = await getProfile(db, a.id),
    global = p?.status === "active" && p.role === "owner";
  const active = p?.status === "active",
    guest = a.email.endsWith("@guests.blindcap.invalid");
  if (!active && !guest) throw new Error("Approved membership is required.");
  const [{ data: all, error }, { data: members, error: me }] =
    await Promise.all([
      db.from("bourbon_series").select("*"),
      db.from("bourbon_series_members").select("series_id").eq("user_id", a.id),
    ]);
  check(error || me);
  // Issued invitations and guest grants also authorize history immediately; ballots remain private.
  const [{ data: invites, error: ie }, { data: grants, error: ge }] =
    await Promise.all([
      db
        .from("bourbon_member_invites")
        .select("event_id")
        .eq("invitee_id", a.id),
      db
        .from("bourbon_guest_access")
        .select("event_id")
        .eq("auth_user_id", a.id),
    ]);
  check(ie || ge);
  const {data:adminEvents,error:adminError}=await db.from("bourbon_events").select("id").contains("admin_ids",[a.id]);check(adminError);
  const ids = [...(invites ?? []), ...(grants ?? [])].map((x) => x.event_id).concat((adminEvents??[]).map(x=>x.id));
  const linked = ids.length
    ? await db.from("bourbon_editions").select("series_id").in("event_id", ids)
    : { data: [], error: null };
  check(linked.error);
  const visible = (all ?? []).filter(
    (s) =>
      global ||
      s.owner_id === a.id ||
      members?.some((m) => m.series_id === s.id) ||
      linked.data?.some((m) => m.series_id === s.id),
  );
  const manage = (s: any) => active && (global || s.owner_id === a.id);
  const summary = async (s: any) => ({
    logoUrl: await seriesLogoUrl(db, s.logo_path),
    id: s.id,
    title: s.title,
    originStory:s.origin_story ?? "",
    eventType:requireEventType(s.event_type),
    winnerAward: s.winner_award,
    swillAward: s.swill_award,
    canManage: manage(s),
    canUploadPhotos:active,
    plannedEditions:manage(s) ? s.planned_editions ?? {} : undefined,
  });
  if (input.operation === "list")
    return {
      series: await Promise.all(visible.map(summary)),
      canCreate: active,
    };
  if (input.operation === "create") {
    if (!active) throw new Error("Approved membership is required.");
    await rate(db, "series-create:" + a.id, 10, 86400);
    const { data, error } = await db
      .from("bourbon_series")
      .insert({
        owner_id: a.id,
        event_type:requireEventType(input.eventType),
        title: text(input.title, 100),
        winner_award: text(input.winnerAward ?? "Yorktown Tumbler", 80),
        swill_award: text(input.swillAward ?? "Swill Award", 80),
      })
      .select("id")
      .single();
    check(error);
    return data;
  }
  async function detail(s: any) {
    const [{ data: editions, error: ee }, { data: people, error: pe }] =
      await Promise.all([
        db
          .from("bourbon_editions")
          .select("*")
          .eq("series_id", s.id)
          .order("year", { ascending: false }),
        db.from("bourbon_series_people").select("*").eq("series_id", s.id),
      ]);
    check(ee || pe);
    const eventIds = (editions ?? []).map((e) => e.event_id).filter(Boolean);
    const events = eventIds.length
      ? await db.from("bourbon_events").select("id,state").in("id", eventIds)
      : { data: [], error: null };
    check(events.error);
    const profileIds=[...new Set([
      ...(people ?? []).flatMap(person=>person.profile_id ? [person.profile_id] : []),
      ...(events.data ?? []).flatMap(row=>(row.state as Event).participants.flatMap(seat=>seat.accountId?[seat.accountId]:[])),
    ])];
    const profiles=profileIds.length ? await db.from("bourbon_profiles").select("id,first_name,last_name,full_name,display_name").in("id",profileIds) : {data:[],error:null};
    check(profiles.error);
    const canonical=new Map((profiles.data ?? []).map(person=>[person.id,profileName(person)]));
    const rows = (editions ?? []).map((e) => {
      const ev = events.data?.find((x) => x.id === e.event_id)?.state as
        | Event
        | undefined;
      const entries: HistoryEntry[] | null = ev
        ? revealedEntries(ev)
        : e.historical_entries.map((r: HistoryEntry) => {
            const person = people?.find((x) => x.id === r.personId);
            return {
              ...r,
              name: person?.name ?? r.name,
              profileId: person?.profile_id ?? undefined,
            };
          });
      return {
        id: e.id,
        year: e.year,
        revision: e.revision,
        source: ev ? "Blindcap" : "Historical entry",
        eventId: e.event_id,
        eventRevision:ev?.revision ?? null,
        eventDetails:ev?.eventDetails,
        eventTitle:ev?.title ?? `${s.title} ${e.year}`,
        canManageNotes:active && !!ev && e.year>=2026 && (manage(s) || isEventAdmin(ev,a)),
        canRecap:active && p.role === "owner" && (!ev || ev.phase === "complete" && ev.revealed),
        canDelete:ev ? canDeleteEvent(ev.ownerId,a.id,p) && !isBlindLocked(ev,a.id) : manage(s),
        canOpen: ev?.ownerId === a.id || ids.includes(e.event_id),
        host: ev ? isEventAdmin(ev,a) && !ev.blindParticipantIds?.includes(a.id) : false,
        participating: ev ? ev.participants.some(person=>person.accountId===a.id || (!person.accountId && person.email?.toLowerCase()===a.email.toLowerCase())) || (grants??[]).some(grant=>grant.event_id===e.event_id) : !!entries?.some(entry=>entry.profileId===a.id),
        phase: ev?.phase ?? "complete",
        revealed: ev ? ev.revealed : true,
        timings:ev?.revealed ? recordedRoundTimings(ev) : [],
        tasterPace:ev?tasterPace(ev):[],
        eventTiming:ev?.revealed?eventTiming(ev):null,
        entries:entries?.map(entry=>({...entry,...(entry.distillery?{distillery:distilleryLabel(entry.distillery)}:{}),name:canonical.get(entry.profileId ?? "") ?? entry.name,...(ev && entry.profileId && missedPepsi(ev,entry.profileId,canonical.get(entry.profileId) ?? entry.name)?{pepsiMiss:true}:{})})) ?? null,
      };
    });
    const published=await publishedYearRecaps(db,rows);
    return {
      ...(await summary(s)),
      editions: rows.map(row=>({...row,publishedRecap:published.get(row.id)??null})),
      leaderboard: leaderboard(rows),
      people: manage(s) ? people?.map(person=>({...person,name:canonical.get(person.profile_id ?? "") ?? person.name})) : [],
    };
  }
  if (input.operation === "personal-history") {
    const records=[];
    const seriesHistory=[];
    for(const series of visible){
      const d=await detail(series);
      const involved=d.editions.some(edition=>edition.host || edition.participating);
      for(const edition of d.editions){
        const own=edition.entries?.find(r=>r.profileId===a.id);
        if(involved && edition.revealed && edition.entries)seriesHistory.push({seriesId:series.id,title:series.title,logoUrl:d.logoUrl,year:edition.year,eventId:edition.eventId,own:own??null,participating:!!own,host:edition.host,canOpen:edition.canOpen,timings:edition.timings,tasterPace:edition.tasterPace,eventTiming:edition.eventTiming,publishedRecap:edition.publishedRecap,entries:edition.entries,winnerAward:series.winner_award,swillAward:series.swill_award});
        if(own)records.push({seriesId:series.id,title:series.title,logoUrl:d.logoUrl,year:edition.year,eventId:edition.eventId,own,entries:edition.entries,winnerAward:series.winner_award,swillAward:series.swill_award});
      }
    }
    return {records,seriesHistory};
  }
  if(input.operation === "icebreaker-history") {
    if(!global)throw new Error("Only the site owner can edit participant Ice Breaker history.");
    const target=await getProfile(db,String(input.profileId ?? ""));
    if(!target || !isSteveBarth(profileName(target)))throw new Error("Choose Steve Barth’s profile.");
    const records=[];
    for(const series of visible.filter(manage)) {
      const d=await detail(series);
      for(const edition of d.editions) {
        if(edition.eventId)continue;
        const own=edition.entries?.find(row=>row.profileId===target.id);
        if(own)records.push({seriesId:series.id,title:series.title,editionId:edition.id,year:edition.year,revision:edition.revision,missed:!!own.pepsiMiss});
      }
    }
    return {records};
  }
  if (input.operation === "achievements") {
    const data: {seriesId:string|null;eventId?:string;title:string;winnerAward:string;swillAward:string;wins:number;swills:number;pepsiMisses?:number}[] = [];
    const awards: CabinetAward[] = [];
    for (const s of visible) {
      const d = await detail(s);
      const row = d.leaderboard.find((r) => r.profileId === a.id);
      if (row) data.push({ seriesId:s.id, title:s.title, winnerAward:s.winner_award, swillAward:s.swill_award, ...row });
      for (const edition of d.editions) {
        const own = edition.entries?.find(entry => entry.profileId === a.id && entry.award);
        if (own?.award) awards.push({ id:`series:${s.id}:${edition.year}:${own.award}`, seriesId:s.id, eventId:edition.eventId, title:s.title, year:edition.year, kind:own.award, awardName:own.award === "winner" ? s.winner_award : s.swill_award, bottle:own.bottle });
        const ice=edition.entries?.find(entry=>entry.profileId===a.id && entry.pepsiMiss);
        if(!edition.eventId && ice && isSteveBarth(profileName(p ?? {})))awards.push({id:`series:${s.id}:${edition.year}:pepsi-miss`,seriesId:s.id,eventId:null,title:s.title,year:edition.year,kind:"pepsi-miss",awardName:PEPSI_MISS_AWARD,bottle:"Missed Pepsi in the Ice Breaker"});
      }
    }
    const [{data:events,error:eventsError},{data:editions,error:editionsError}] = await Promise.all([
      db.from("bourbon_events").select("id,state,created_at"),
      db.from("bourbon_editions").select("event_id,series_id,year"),
    ]);
    check(eventsError || editionsError);
    const linked = new Set((editions ?? []).map(edition => edition.event_id));
    for (const row of events ?? []) {
      const event = row.state as Event;
      const edition=(editions ?? []).find(edition=>edition.event_id===row.id);
      const series=edition ? visible.find(series=>series.id===edition.series_id) : undefined;
      if(missedPepsi(event,a.id,profileName(p ?? {})) && (!edition || series)) {
        const year=edition?.year ?? new Date(row.created_at).getUTCFullYear();
        if(Number.isFinite(year))awards.push({id:series?`series:${series.id}:${year}:pepsi-miss`:`event:${row.id}:pepsi-miss`,seriesId:series?.id ?? null,eventId:row.id,title:series?.title ?? event.title,year,kind:"pepsi-miss",awardName:PEPSI_MISS_AWARD,bottle:"Missed Pepsi in the Ice Breaker"});
      }
      if (linked.has(row.id)) continue;
      if (event.phase !== "complete" || !event.revealed) continue;
      const own = revealedEntries(event)?.find(entry => entry.profileId === a.id && entry.award);
      if (!own?.award) continue;
      const year = new Date(row.created_at).getUTCFullYear();
      if (!Number.isFinite(year)) continue;
      awards.push({ id:`event:${row.id}:${own.award}`, seriesId:null, eventId:row.id, title:event.title, year, kind:own.award, awardName:own.award === "winner" ? "The Yorktown Tumbler" : "The Swill Award", bottle:own.bottle });
      data.push({ seriesId:null, eventId:row.id, title:event.title, winnerAward:"The Yorktown Tumbler", swillAward:"The Swill Award", wins:Number(own.award === "winner"), swills:Number(own.award === "swill") });
    }
    for(const award of awards.filter(award=>award.kind === "pepsi-miss")) {
      let row=data.find(row=>award.seriesId ? row.seriesId===award.seriesId : row.eventId===award.eventId);
      if(!row){row={seriesId:award.seriesId,eventId:award.eventId ?? undefined,title:award.title,winnerAward:"The Yorktown Tumbler",swillAward:"The Swill Award",wins:0,swills:0};data.push(row);}
      row.pepsiMisses=(row.pepsiMisses ?? 0)+1;
    }
    awards.sort((a,b) => b.year-a.year || a.title.localeCompare(b.title));
    return { achievements: data, awards };
  }

  const s = visible.find((s) => s.id === input.seriesId);
  if (!s) throw new Error("You are not invited to this event series.");
  if (input.operation === "detail") return await detail(s);
  if (input.operation === "photos") return await seriesPhotos(db,s.id,input,{actorId:a.id,manage:manage(s)});
  if(input.operation==="photo-delete"){if(!active)throw new Error("Approved membership is required.");return await deleteSeriesPhoto(db,s.id,a.id,manage(s),input.photoId);}
  if(["photo-upload","photo-save","photo-cancel"].includes(input.operation)){if(!active)throw new Error("Approved membership is required to upload photos.");return await photoUploadAction(db,s.id,a.id,input);}
  if (!manage(s))
    throw new Error(
      "Only the series creator or site owner can manage its history and editions.",
    );
  if(input.operation === "save-origin-story") {
    if(typeof input.originStory!=="string" || input.originStory.trim().length>4000 || /[\x00]/.test(input.originStory))throw new Error("Enter an event history of up to 4,000 characters, or leave it blank.");
    let update=db.from("bourbon_series").update({origin_story:input.originStory.trim()}).eq("id",s.id);
    if(!global)update=update.eq("owner_id",a.id);
    const {data:saved,error:saveError}=await update.select("id").maybeSingle();check(saveError);
    if(!saved)throw new Error("Series access changed. Refresh and try again.");
    return {saved:true};
  }
  if(input.operation === "save-icebreaker-history") {
    const target=await getProfile(db,String(input.profileId ?? ""));
    if(!target || target.status !== "active" || !isSteveBarth(profileName(target)))throw new Error("Choose Steve Barth’s approved profile.");
    if(!Number.isInteger(input.revision))throw new Error("Reload this historical year before saving.");
    const {data:edition,error:editionError}=await db.from("bourbon_editions").select("*").eq("id",input.editionId).eq("series_id",s.id).is("event_id",null).maybeSingle();
    check(editionError);
    if(!edition || edition.revision!==input.revision)throw new Error("History changed. Reload before editing again.");
    const {data:people,error:peopleError}=await db.from("bourbon_series_people").select("id").eq("series_id",s.id).eq("profile_id",target.id);
    check(peopleError);
    const entries=editHistoricalPepsiMiss(edition.historical_entries,(people ?? []).map(person=>person.id),input.missed);
    const {data:saved,error:saveError}=await db.from("bourbon_editions").update({historical_entries:entries,revision:edition.revision+1}).eq("id",edition.id).eq("series_id",s.id).is("event_id",null).eq("revision",input.revision).select("id").maybeSingle();
    check(saveError);
    if(!saved)throw new Error("History changed. Reload before editing again.");
    return {saved:true,revision:edition.revision+1};
  }
  if (input.operation === "rename-awards") {
    if (typeof input.winnerAward !== "string" || typeof input.swillAward !== "string") {
      throw new Error("Enter both award names.");
    }
    const winnerAward = text(input.winnerAward, 80);
    const swillAward = text(input.swillAward, 80);
    let update = db.from("bourbon_series")
      .update({ winner_award: winnerAward, swill_award: swillAward })
      .eq("id", s.id);
    if (!global) update = update.eq("owner_id", a.id);
    const { data, error } = await update.select("id").maybeSingle();
    if (error || !data) throw new Error("Unable to save these award names. Refresh and try again.");
    return { winnerAward, swillAward };
  }
  if (input.operation === "delete-series") {
    if (input.confirmed !== true || input.title !== s.title) {
      throw new Error("Confirm the named series before deleting it.");
    }
    // The existing foreign keys remove the series records and links atomically.
    let deletion = db.from("bourbon_series").delete().eq("id", s.id).eq("title", s.title);
    if (!global) deletion = deletion.eq("owner_id", a.id);
    const { data: removed, error } = await deletion.select("id,logo_path").maybeSingle();
    if (error) throw new Error("Unable to delete the series. Please try again.");
    if (!removed) throw new Error("The series changed. Refresh before confirming deletion again.");
    if (removed.logo_path) {
      await db.storage.from(logoBucket).remove([removed.logo_path]).catch(() => {});
    }
    return { deleted: true };
  }
  if(input.operation === "delete-history") {
    if(input.confirmed!==true || input.title!==s.title || !Number.isInteger(input.revision) || !Number.isInteger(input.year) || typeof input.editionId!=="string")throw new Error("Confirm the named historical year before deleting it.");
    const {data:removed,error}=await db.rpc("delete_bourbon_historical_edition",{p_id:input.editionId,p_series:s.id,p_actor:a.id,p_revision:input.revision,p_year:input.year,p_title:input.title});
    if(error)throw new Error("The historical year could not be deleted. Please try again.");
    if(!removed)throw new Error("The year or your permissions changed. Reload and confirm deletion again.");
    return {deleted:true};
  }
  if (String(input.operation).startsWith("logo-"))
    return await seriesLogoAction(input, db, s, a.id);
  if (input.operation === "create-edition") {
    const type=requireEventType(input.eventType ?? s.event_type);
    if(type!==requireEventType(s.event_type))throw new Error("The edition type must match its series.");
    const year = annualYear(input.year),
      coordinator = await getProfile(db, String(input.coordinatorId ?? a.id));
    if (coordinator?.status !== "active")
      throw new Error("Select an approved event coordinator.");
    if(coordinator.id!==a.id&&input.blindConfirmed!==true)throw new Error('Confirm that assigning this host seals your event access for blind participation.');
    const event = createEvent(
      coordinator.id,
      `${s.title} ${year}`,
      Number(input.tasterCount ?? 12),
      type,
      input.eventDetails===undefined ? s.planned_editions?.[String(year)] : input.eventDetails && typeof input.eventDetails==="object" && !Array.isArray(input.eventDetails) ? {...s.planned_editions?.[String(year)],...input.eventDetails} : input.eventDetails,
    );
    Object.assign(event,sealSeriesCreator(event,a.id,input.blindConfirmed,new Date().toISOString()));
    if(input.icebreaker === true)event.icebreaker=newIcebreaker();
    event.workflowVersion=2;event.scoringVersion=2;event.cupNumbering="round";event.roundFormat="three-round";
    const { error } = await db.rpc("bourbon_create_edition", {
      p_series: s.id,
      p_year: year,
      p_event: event,
      p_actor: a.id,
    });
    check(error);
    let hostEmailWarning:string|undefined;
    if(coordinator.id!==a.id){try{if(!deliverHost)throw new Error('Email delivery unavailable.');await deliverHostInvitation(db,event,coordinator.id,deliverHost);}catch{hostEmailWarning="Event created and your access sealed. Host email could not be sent; resend it from Event management.";}}
    return { eventId: event.id,hostEmailWarning };
  }
  if (input.operation === "attach-event") {
    const { data: event, error } = await db
      .from("bourbon_events")
      .select("owner_id,state")
      .eq("id", input.eventId)
      .single();
    check(error);
    if (!event || (!global && event.owner_id !== a.id))
      throw new Error("Only your own events can be attached.");
    const {data:existingEdition,error:linkError}=await db.from("bourbon_editions").select("id").eq("event_id",input.eventId).maybeSingle();
    if(linkError)throw new Error("Unable to verify whether this event is standalone.");
    if(existingEdition)throw new Error("This event already belongs to a series. Only standalone events can be added.");
    const { error: save } = await db.from("bourbon_editions").insert({
      series_id: s.id,
      year: annualYear(input.year),
      event_id: input.eventId,
    });
    check(save);
    const users = [
      event.owner_id,
      ...(event.state.phase === "setup"
        ? []
        : event.state.participants
            .map((x: any) => x.accountId)
            .filter(Boolean)),
    ];
    const { error: grant } = await db
      .from("bourbon_series_members")
      .upsert(
        [...new Set(users)].map((user_id) => ({ series_id: s.id, user_id })),
      );
    check(grant);
    return { saved: true };
  }
  if (input.operation === "link-person") {
    const profile = await getProfile(db, String(input.profileId));
    if (profile?.status !== "active")
      throw new Error("Select an approved member.");
    const { data, error } = await db
      .from("bourbon_series_people")
      .update({ profile_id: profile.id })
      .eq("series_id", s.id)
      .eq("id", input.personId)
      .select("id")
      .maybeSingle();
    check(error);
    if (!data) throw new Error("Historical participant not found.");
    const grant = await db
      .from("bourbon_series_members")
      .upsert({ series_id: s.id, user_id: profile.id });
    check(grant.error);
    return { saved: true };
  }
  if (input.operation === "save-history") {
    const year = annualYear(input.year),
      rows = historyEntries(input.entries);
    const entries = [];
    for (const r of rows) {
      let q = db
        .from("bourbon_series_people")
        .select("*")
        .eq("series_id", s.id);
      q = r.profileId
        ? q.eq("profile_id", r.profileId)
        : q.eq("name_key", r.name.toLowerCase());
      const { data: existing, error } = await q.maybeSingle();
      check(error);
      if (
        r.profileId &&
        (await getProfile(db, r.profileId))?.status !== "active"
      )
        throw new Error("Select an approved member.");
      if(r.pepsiMiss && r.profileId) {
        const recipient=await getProfile(db,r.profileId);
        if(!recipient || !isSteveBarth(profileName(recipient)))throw new Error("Connect the Pepsi Miss result to Steve Barth’s profile.");
      }
      let person = existing;
      if (!person) {
        const { data, error } = await db
          .from("bourbon_series_people")
          .insert({
            series_id: s.id,
            name: r.name,
            profile_id: r.profileId ?? null,
          })
          .select("*")
          .single();
        check(error);
        person = data;
      }
      if (person.profile_id) {
        const grant = await db
          .from("bourbon_series_members")
          .upsert({ series_id: s.id, user_id: person.profile_id });
        check(grant.error);
      }
      entries.push({ ...r, profileId: undefined, personId: person.id });
    }
    if (input.editionId) {
      const { data, error } = await db
        .from("bourbon_editions")
        .update({
          historical_entries: entries,
          revision: Number(input.revision) + 1,
        })
        .eq("id", input.editionId)
        .eq("series_id", s.id)
        .eq("year", year)
        .is("event_id", null)
        .eq("revision", input.revision)
        .select("id")
        .maybeSingle();
      check(error);
      if (!data)
        throw new Error("History changed. Reload before editing again.");
    } else {
      const { error } = await db
        .from("bourbon_editions")
        .insert({ series_id: s.id, year, historical_entries: entries });
      check(error);
    }
    return { saved: true };
  }
  throw new Error("Unknown series action.");
}
