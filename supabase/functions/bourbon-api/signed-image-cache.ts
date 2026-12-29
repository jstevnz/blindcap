import type {SupabaseClient} from '@supabase/supabase-js';
// Cache only already-authorized image links, never profiles or access decisions.
// Links expire after one hour; reusing them lets the browser reuse its image download.
const shared=new Map<string,{url:string;until:number}>();
const isolated=new WeakMap<object,Map<string,{url:string;until:number}>>();
function entries(db:SupabaseClient){
 const project=(db as unknown as {supabaseUrl?:string}).supabaseUrl;
 if(project)return {cache:shared,prefix:project};
 let cache=isolated.get(db);if(!cache){cache=new Map();isolated.set(db,cache);}return {cache,prefix:''};
}
export function invalidateSignedImage(db:SupabaseClient,bucket:string,path:string){const {cache,prefix}=entries(db);cache.delete(`${prefix}:${bucket}:${path}`);}
export async function signedImage(db:SupabaseClient,bucket:string,path:string,ttl=60000){
 const {cache,prefix}=entries(db),key=`${prefix}:${bucket}:${path}`,hit=cache.get(key),now=Date.now();
 if(hit&&hit.until>now)return hit.url;
 const {data,error}=await db.storage.from(bucket).createSignedUrl(path,3600);
 if(error||!data?.signedUrl)return null;
 if(cache.size>=256)cache.clear();cache.set(key,{url:data.signedUrl,until:now+ttl});return data.signedUrl;
}
