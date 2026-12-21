import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import type {SupabaseClient} from '@supabase/supabase-js';
const identifier=(s:string)=>{assert.match(s,/^[a-z_]+$/);return s;};
// Executes application queries against isolated SQL tables; never creates a network client.
export function simulationClient(db:PGlite):SupabaseClient{
 class Query{
  columns='*';filters:{key:string;value:unknown;kind:string}[]=[];ordering='';mode='select';value:any;conflict?:{onConflict?:string;ignoreDuplicates?:boolean};orFilter='';
  constructor(readonly table:string){assert.match(table,/^bourbon_[a-z_]+$/);}
  select(columns='*'){assert.ok(columns==='*'||/^[a-z_,]+$/.test(columns));this.columns=columns;return this;}
  eq(key:string,value:unknown){this.filters.push({key:identifier(key),value,kind:'eq'});return this;}
  lt(key:string,value:unknown){this.filters.push({key:identifier(key),value,kind:'lt'});return this;}
  is(key:string,value:unknown){assert.equal(value,null);this.filters.push({key:identifier(key),value,kind:'null'});return this;}
  in(key:string,value:unknown[]){this.filters.push({key:identifier(key),value,kind:'in'});return this;}
  contains(key:string,value:unknown[]){this.filters.push({key:identifier(key),value,kind:'contains'});return this;}
  order(key:string,options?:{ascending?:boolean}){this.ordering=` order by ${identifier(key)} ${options?.ascending===false?'desc':'asc'}`;return this;}
  or(value:string){this.orFilter=value;return this;}
  insert(value:any){this.mode='insert';this.value=value;return this;}
  upsert(value:any,options?:{onConflict?:string;ignoreDuplicates?:boolean}){this.mode='upsert';this.value=value;this.conflict=options;return this;}
  update(value:any){this.mode='update';this.value=value;return this;}
  async result(){
   const params:unknown[]=[],param=(value:unknown)=>{params.push(value!==null&&typeof value==='object'&&!Array.isArray(value)?JSON.stringify(value):value);return `$${params.length}`;};
   const where=()=>{const filters=this.filters.map(f=>f.kind==='null'?`${f.key} is null`:f.kind==='in'?`${f.key}=any(${param(f.value)})`:f.kind==='contains'?`${f.key} @> ${param(f.value)}::uuid[]`:`${f.key}${f.kind==='lt'?'<':'='}${param(f.value)}`);if(this.orFilter){const match=this.orFilter.match(/^([a-z_]+)\.is\.null,\1\.lt\.(.+)$/);assert.ok(match,'Unsupported OR query');filters.push(`(${match[1]} is null or ${match[1]}<${param(match[2])})`);}return filters.length?' where '+filters.join(' and '):'';};
   let sql='';
   if(this.mode==='select')sql=`select ${this.columns} from ${this.table}${where()}${this.ordering}`;
   else if(this.mode==='update'){const assignments=Object.entries(this.value).map(([key,value])=>`${identifier(key)}=${param(value)}`);sql=`update ${this.table} set ${assignments.join(',')}${where()} returning ${this.columns}`;}
   else{
    const rows=Array.isArray(this.value)?this.value:[this.value];if(!rows.length)return {data:[],error:null};const keys=Object.keys(rows[0]).map(identifier);
    sql=`insert into ${this.table}(${keys.join(',')}) values ${rows.map(row=>'('+keys.map(k=>param(row[k])).join(',')+')').join(',')}`;
    if(this.mode==='upsert'){assert.ok(this.conflict?.onConflict);const keys=this.conflict.onConflict.split(',').map(identifier);sql+=` on conflict(${keys.join(',')}) do nothing`;}
    sql+=` returning ${this.columns}`;
   }
   try{return {data:(await db.query(sql,params)).rows,error:null};}catch(error){throw new Error(`Simulation query failed for ${this.table} (${this.mode}): ${(error as Error).message}`);}
  }
  async maybeSingle(){const r=await this.result();assert.ok(r.data.length<=1);return {data:r.data[0]??null,error:null};}
  async single(){const r=await this.maybeSingle();assert.ok(r.data,`Expected one ${this.table} row`);return r;}
  then(resolve:any,reject:any):any{return this.result().then(resolve,reject);}
 }
 return {from:(table:string)=>new Query(table),async rpc(name:string,args:Record<string,unknown>){identifier(name);const allowed=['bourbon_accept_member_invite','bourbon_take_rate','save_bourbon_community_event','bourbon_create_edition'];assert.ok(allowed.includes(name),name);const entries=Object.entries(args),sql=`select ${name}(${entries.map(([key],i)=>`${identifier(key)} => $${i+1}`).join(',')}) as result`;return {data:(await db.query<{result:any}>(sql,entries.map(([,v])=>v!==null&&typeof v==='object'&&!Array.isArray(v)?JSON.stringify(v):v))).rows[0].result,error:null};},storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'https://example.test/simulation-logo.png'},error:null}),download:async()=>({data:new Blob([Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFooAAAAASUVORK5CYII=','base64'))],{type:'image/png'}),error:null})})}} as unknown as SupabaseClient;
}
