import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {rate} from './community.ts';
import {photoDate,webpDimensions,resizedPhoto} from './photo-metadata.ts';
import {photosBucket} from './series-photos.ts';
export function photoUploadPaths(seriesId:string,actorId:string,path:unknown){
 const prefix=`${seriesId}/${actorId}/`;if(typeof path!=='string'||!path.startsWith(prefix)||!/^[0-9a-f-]{36}\.webp$/.test(path.slice(prefix.length)))throw new Error('This photo upload does not belong to your profile and series.');
 return {path,thumbnailPath:path.replace(/\.webp$/,'.thumb.webp')};
}
export async function photoUploadAction(db:SupabaseClient,seriesId:string,actorId:string,input:Record<string,any>){
 if(input.operation==='photo-upload'){
  await rate(db,'series-photo:'+actorId,100,3600);const paths=photoUploadPaths(seriesId,actorId,`${seriesId}/${actorId}/${randomUUID()}.webp`);
  const bucket=db.storage.from(photosBucket),[full,thumb]=await Promise.all([bucket.createSignedUploadUrl(paths.path),bucket.createSignedUploadUrl(paths.thumbnailPath)]);
  if(full.error||thumb.error)throw new Error('Unable to prepare this photo upload.');return {...paths,token:full.data.token,thumbnailToken:thumb.data.token};
 }
 const paths=photoUploadPaths(seriesId,actorId,input.path),bucket=db.storage.from(photosBucket);
 if(input.operation==='photo-cancel'){
  const existing=await db.from('bourbon_series_photos').select('id').eq('storage_path',paths.path).maybeSingle();if(existing.error)throw new Error('Unable to check this upload.');if(existing.data)return {saved:true};
  const removed=await bucket.remove([paths.path,paths.thumbnailPath]);if(removed.error)throw new Error('Unable to clear this incomplete upload.');return {cancelled:true};
 }
 if(input.operation!=='photo-save')throw new Error('Unknown photo upload action.');
 const year=Number(input.year);if(!Number.isInteger(year)||year<1900||year>2200)throw new Error('Choose the event year for this photo.');
 const edition=await db.from('bourbon_editions').select('id').eq('series_id',seriesId).eq('year',year).maybeSingle();if(edition.error||!edition.data)throw new Error('Choose an existing year in this series.');
 const caption=String(input.caption??'').trim();if(caption.length>500)throw new Error('Keep the caption under 500 characters.');const capturedAt=photoDate(input.capturedAt);
 const source=capturedAt&&input.capturedSource==='metadata'?'metadata':capturedAt?'manual':'unknown';
 const existing=await db.from('bourbon_series_photos').select('id').eq('storage_path',paths.path).maybeSingle();if(existing.error)throw new Error('Unable to check this photo.');if(existing.data)return {id:existing.data.id};
 const [full,thumb]=await Promise.all([bucket.download(paths.path),bucket.download(paths.thumbnailPath)]);
 if(full.error||thumb.error||!full.data||!thumb.data||full.data.size>1572864||thumb.data.size>163840)throw new Error('The prepared photo or thumbnail is missing or too large.');
 const dimensions=webpDimensions(new Uint8Array(await full.data.arrayBuffer())),small=webpDimensions(new Uint8Array(await thumb.data.arrayBuffer()));
 if(Math.max(dimensions.width,dimensions.height)>1600||Math.max(small.width,small.height)>400)throw new Error('Photos must be resized before uploading.');
 const expected=resizedPhoto(dimensions.width,dimensions.height,400);
 if(Math.abs(expected.width-small.width)>1||Math.abs(expected.height-small.height)>1)throw new Error('The thumbnail must match the photo’s proportions.');
 const result=await db.from('bourbon_series_photos').insert({series_id:seriesId,year,storage_path:paths.path,thumbnail_path:paths.thumbnailPath,caption,captured_at:capturedAt,captured_source:source,uploaded_by:actorId,...dimensions}).select('id').single();
 if(result.error||!result.data)throw new Error('Unable to save this photo. Please try again.');return {id:result.data.id};
}
export async function deleteSeriesPhoto(db:SupabaseClient,seriesId:string,actorId:string,manage:boolean,photoId:unknown){
 if(typeof photoId!=='string'||!/^[0-9a-f-]{36}$/.test(photoId))throw new Error('Choose a valid photo.');
 const found=await db.from('bourbon_series_photos').select('id,storage_path,thumbnail_path,uploaded_by').eq('id',photoId).eq('series_id',seriesId).maybeSingle();
 if(found.error||!found.data)throw new Error('This photo could not be found.');const row=found.data;if(!manage&&row.uploaded_by!==actorId)throw new Error('Only the uploader or series administrator can remove this photo.');
 for(const path of [row.storage_path,row.thumbnail_path].filter(Boolean))if(!path.startsWith(seriesId+'/')||path.split('/').includes('..'))throw new Error('Invalid photo location.');
 const removed=await db.from('bourbon_series_photos').delete().eq('id',photoId).eq('series_id',seriesId);if(removed.error)throw new Error('Unable to remove this photo.');
 await db.storage.from(photosBucket).remove([row.storage_path,...(row.thumbnail_path?[row.thumbnail_path]:[])]);return {removed:true};
}
