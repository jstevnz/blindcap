// Private, in-memory, per-session cache. No browser persistence or shared server caching.
export function createReadCache(now:()=>number=Date.now){
 let epoch=0;const saved=new Map<string,{value:unknown;expires:number}>(),pending=new Map<string,Promise<unknown>>();
 return {
  clear(){epoch++;saved.clear();pending.clear();},
  async read<T>(key:string,ttl:number,load:()=>Promise<T>):Promise<T>{
   const hit=saved.get(key);if(hit&&hit.expires>now())return hit.value as T;
   const running=pending.get(key);if(running)return running as Promise<T>;
   const generation=epoch,work=load().then(value=>{if(epoch===generation){if(saved.size>64)saved.clear();saved.set(key,{value,expires:now()+ttl});}return value;});
   pending.set(key,work);
   try{return await work;}finally{if(pending.get(key)===work)pending.delete(key);}
  }
 };
}
export function readCacheTTL(url:string,data?:unknown){
 const op=(data as {operation?:string}|undefined)?.operation;
 if(url==='/api/events/catalog')return 2000;
 if(url==='/api/history'&&!data)return 900000;
 if(url==='/api/series'&&['achievements','personal-history'].includes(op??''))return 900000;
 if(url==='/api/community'&&op==='invitations'&&(data as {notify?:boolean}).notify===false)return 2000;
 return 0;
}
