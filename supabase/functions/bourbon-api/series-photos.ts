import type {SupabaseClient} from '@supabase/supabase-js';
export const photosBucket='bourbon-series-photos';
// Called only after series.ts has verified the caller's access to this series.
export async function seriesPhotos(db:SupabaseClient,seriesId:string,input:Record<string,any>){
 const year=input.year==null||input.year==='all'?null:Number(input.year);
 if(year!==null&&(!Number.isInteger(year)||year<1900||year>2200))throw new Error('Choose a valid photo year.');
 const offset=input.offset??0;
 if(!Number.isInteger(offset)||offset<0||offset>100000)throw new Error('Invalid photo page.');
 let query=db.from('bourbon_series_photos').select('id,year,storage_path,caption').eq('series_id',seriesId);
 if(year!==null)query=query.eq('year',year);
 const {data,error}=await query.order('year',{ascending:false,nullsFirst:true}).order('sort_order').order('id').range(offset,offset+59);
 if(error)throw new Error('Unable to load photos. Please try again.');
 const rows=data??[];
 for(const row of rows)if(!row.storage_path.startsWith(seriesId+'/')||row.storage_path.split('/').some((part:string)=>part==='..'||part==='.')||! /\.(jpe?g|png|webp)$/i.test(row.storage_path))throw new Error('Invalid photo location.');
 if(!rows.length)return {photos:[],nextOffset:null};
 const signed=await db.storage.from(photosBucket).createSignedUrls(rows.map(r=>r.storage_path),3600);
 if(signed.error||signed.data?.some(r=>r.error||!r.signedUrl)||signed.data?.length!==rows.length)throw new Error('Unable to open photos. Please try again.');
 return {photos:rows.map((r,i)=>({id:r.id,year:r.year,caption:r.caption,url:signed.data![i].signedUrl})),nextOffset:rows.length===60?offset+60:null};
}
