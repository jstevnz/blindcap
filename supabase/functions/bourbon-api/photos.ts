import {signedImage,invalidateSignedImage} from './signed-image-cache.ts';
import {eventNames} from "./names.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getProfile, rate } from "./community.ts";
import type { Actor, Event, Snapshot } from "./engine.ts";
const bucket = "blindcap-avatars";
export async function avatarUrl(db: SupabaseClient, path?: string | null) {
  if (!path) return null;
  return signedImage(db,bucket,path);
}
export async function photoAction(
  input: Record<string, unknown>,
  db: SupabaseClient,
  a: Actor,
) {
  const p = await getProfile(db, a.id);
  if (!p || !["pending", "active"].includes(p.status))
    throw new Error("An eligible member profile is required.");
  const path = `${a.id}/avatar.jpg`;
  if (input.operation === "photo-upload") {
    await rate(db, "photo:" + a.id, 10, 3600);
    const { data, error } = await db.storage
      .from(bucket)
      .createSignedUploadUrl(path, { upsert: true });
    if (error) throw new Error("Unable to prepare your photo upload.");
    return { path, token: data.token };
  }
  if (input.operation === "photo-save") {
    const { data, error } = await db.storage.from(bucket).download(path);
    if (error || !data || data.size > 524288)
      throw new Error("Upload a photo smaller than 512 KB.");
    const bytes = new Uint8Array(await data.arrayBuffer());
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) {
      await db.storage.from(bucket).remove([path]);
      throw new Error("Please upload a JPEG photo.");
    }
    const { error: save } = await db
      .from("bourbon_profiles")
      .update({ avatar_path: path })
      .eq("id", a.id);
    if (save) throw new Error("Unable to save your photo.");
    invalidateSignedImage(db,bucket,path);
    return { avatarUrl: await avatarUrl(db, path) };
  }
  if (input.operation === "photo-remove") {
    const { error } = await db.storage.from(bucket).remove([path]);
    if (error) throw new Error("Unable to remove your photo.");
    const { error: save } = await db
      .from("bourbon_profiles")
      .update({ avatar_path: null })
      .eq("id", a.id);
    if (save) throw new Error("Unable to remove your photo.");
    invalidateSignedImage(db,bucket,path);
    return { removed: true };
  }
  throw new Error("Unknown photo action.");
}

export async function resultPeople(db: SupabaseClient, event: Event, view?: Snapshot) {
  const accountIds = [...new Set(event.participants.flatMap((seat) => seat.accountId ? [seat.accountId] : []))];
  const { data } = accountIds.length
    ? await db.from("bourbon_profiles").select("id,full_name,first_name,last_name,avatar_path").in("id", accountIds).eq("status", "active")
    : { data: [] };
  const profiles = new Map(data?.map((profile) => [profile.id, profile]));
  const rows = event.participants.map(seat => {
    const profile = seat.accountId ? profiles.get(seat.accountId) : undefined;
    const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim()
      || profile?.full_name?.trim()
      || [seat.firstName, seat.lastName].filter(Boolean).join(" ").trim()
      || seat.name;
    return {id:seat.id,name:fullName,firstName:profile?.first_name || fullName.split(/\s+/)[0],lastName:profile?.last_name || fullName.split(/\s+/).slice(1).join(" "),avatarPath:profile?.avatar_path};
  });
  const names=eventNames(rows);
  return Object.fromEntries(await Promise.all(rows.map(async row=>[row.id,{name:names[row.id],fullName:row.name,avatarUrl:await avatarUrl(db,row.avatarPath)}])));
}

export function applyParticipantNames(view:Snapshot,event:Event,people:Record<string,{name:string}>) {
  view.participants=view.participants.map(p=>({...p,name:people[p.id]?.name ?? p.name}));
  for(const group of view.groups)for(const pour of group.pourGuide ?? []) {
    const bottle=event.bottles.find(b=>b.number===pour.bottleNumber);
    pour.owner=people[bottle?.ownerId ?? ""]?.name ?? pour.owner;
  }
}
