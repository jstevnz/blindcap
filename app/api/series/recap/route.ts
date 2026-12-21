import {backend,body,checkOrigin,failure} from '@/lib/server';
export const dynamic='force-dynamic';
export async function POST(req:Request){try{checkOrigin(req);const input=await body(req);return await backend({...input,action:'post-event-recap'},{email:input.operation==='send'});}catch(e){return failure(e);}}
