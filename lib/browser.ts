import {createReadCache,readCacheTTL} from './read-cache';
const reads=createReadCache();
let cacheSession='';
import { createBrowserClient } from "@supabase/ssr";
export function browser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
export const configured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export async function request(url: string, data?: unknown, options: {signal?:AbortSignal} = {}) {
  async function load(){
  const res = await fetch(url, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    signal:options.signal??(readCacheTTL(url,data)?AbortSignal.timeout(20000):undefined),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error ?? "Unable to connect.");
  return result;
  }
  const ttl=readCacheTTL(url,data);
  if(!ttl){if(data)reads.clear();try{return await load();}finally{if(data)reads.clear();}}
  const {data:session}=await browser().auth.getSession();
  const identity=session.session?.access_token??'';
  if(identity!==cacheSession){reads.clear();cacheSession=identity;}
  // Signal-bound live checks remain cancellable; the global banner shares catalog reads on the home page.
  if(!identity||options.signal)return load();
  return reads.read(`${identity}:${url}:${JSON.stringify(data??null)}`,ttl,load);
}
