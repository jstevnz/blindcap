import type {SupabaseClient} from '@supabase/supabase-js';
export const photosBucket='bourbon-series-photos';
// Called only after series.ts has verified the caller's access to this series.
export async function seriesPhotos(db:SupabaseClient,seriesId:string,input:Record<string,any>,access?:{actorId:string;manage:boolean}){
 const year=input.year==null||input.year==='all'?null:Number(input.year);
 if(year!==null&&(!Number.isInteger(year)||year<1900||year>2200))throw new Error('Choose a valid photo year.');
 const offset=input.offset??0;
 if(!Number.isInteger(offset)||offset<0||offset>100000)throw new Error('Invalid photo page.');
 let query=db.from('bourbon_series_photos').select('id,year,storage_path,thumbnail_path,captured_at,captured_source,uploaded_by,caption').eq('series_id',seriesId);
 if(year!==null)query=query.eq('year',year);
 const {data,error}=await query.order('year',{ascending:false,nullsFirst:true}).order('captured_at',{ascending:true,nullsFirst:false}).order('sort_order').order('id').range(offset,offset+59);
 if(error)throw new Error('Unable to load photos. Please try again.');
 const rows=data??[];
 for(const row of rows)for(const path of [row.storage_path,...(row.thumbnail_path?[row.thumbnail_path]:[])])if(!path.startsWith(seriesId+'/')||path.split('/').some((part:string)=>part==='..'||part==='.')||! /\.(jpe?g|png|webp)$/i.test(path))throw new Error('Invalid photo location.');
 if(!rows.length)return {photos:[],nextOffset:null};
 const fullPaths=rows.map(r=>r.storage_path),paths=[...new Set([...fullPaths,...rows.flatMap(r=>r.thumbnail_path?[r.thumbnail_path]:[])])];
 const signed=await db.storage.from(photosBucket).createSignedUrls(paths,3600);
 if(signed.error||signed.data?.some(r=>r.error||!r.signedUrl)||signed.data?.length!==paths.length)throw new Error('Unable to open photos. Please try again.');
 return {photos:rows.map((r,i)=>({id:r.id,year:r.year,caption:r.caption,canDelete:!!access&&(access.manage||r.uploaded_by===access.actorId),capturedAt:r.captured_at??null,capturedSource:r.captured_source??'unknown',url:signed.data![paths.indexOf(r.storage_path)].signedUrl,thumbnailUrl:signed.data![paths.indexOf(r.thumbnail_path??r.storage_path)].signedUrl})),nextOffset:rows.length===60?offset+60:null};
}
