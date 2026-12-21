import {backend,failure} from "@/lib/server";
export const dynamic="force-dynamic";
export async function GET(_:Request,ctx:{params:Promise<{id:string}>}){try{return await backend({action:'enrollment',operation:'progress',id:(await ctx.params).id});}catch(e){return failure(e);}}
