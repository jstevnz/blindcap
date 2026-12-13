import {Buffer} from "node:buffer";
import type {SupabaseClient} from "@supabase/supabase-js";
import {logoBucket,seriesLogoUrl} from "./series-logos.ts";
import type {EmailBranding} from "./email-presentation.ts";
export async function eventSeries(db:SupabaseClient,eventId:string) {
 const {data:edition,error}=await db.from("bourbon_editions").select("series_id,year").eq("event_id",eventId).maybeSingle();
 if(error || !edition)return null;
 const {data:series,error:seriesError}=await db.from("bourbon_series").select("id,title,winner_award,swill_award,logo_path").eq("id",edition.series_id).maybeSingle();
 return seriesError || !series ? null : {...series,year:edition.year};
}
export async function eventSeriesView(db:SupabaseClient,eventId:string) {
 const series=await eventSeries(db,eventId);
 return series?{id:series.id,title:series.title,year:series.year,logoUrl:await seriesLogoUrl(db,series.logo_path),winnerAward:series.winner_award,swillAward:series.swill_award}:null;
}
export async function invitationBranding(db:SupabaseClient,eventId:string,title:string):Promise<EmailBranding> {
 const series=await eventSeries(db,eventId);
 if(!series?.logo_path)return {title};
 try {
  const {data,error}=await db.storage.from(logoBucket).download(series.logo_path);
  if(error || !data || data.size>1048576)return {title};
  const bytes=new Uint8Array(await data.arrayBuffer());
  if(![137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value))return {title};
  return {title,logo:{filename:"event-logo.png",content:Buffer.from(bytes).toString("base64"),content_type:"image/png",content_id:"blindcap-event-logo"}};
 }catch{return {title};}
}
