import test from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {readFile} from "node:fs/promises";
const owner="11111111-1111-4111-8111-111111111111", member="22222222-2222-4222-8222-222222222222",pending="33333333-3333-4333-8333-333333333333",series="44444444-4444-4444-8444-444444444444",person="55555555-5555-4555-8555-555555555555",other="66666666-6666-4666-8666-666666666666";
async function fixture(){const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table bourbon_profiles(id uuid primary key,role text,status text,email text);
 create table bourbon_series(id uuid primary key);
 create table bourbon_series_people(id uuid primary key,series_id uuid,name text,profile_id uuid,unique(series_id,profile_id));
 create table bourbon_editions(series_id uuid,year int,event_id uuid,historical_entries jsonb,revision int default 0);
 create table bourbon_series_members(series_id uuid,user_id uuid,primary key(series_id,user_id));
 insert into bourbon_profiles values('${owner}','owner','active','owner@example.com'),('${member}','member','active','justin@example.com'),('${pending}','member','pending','pending@example.com');
 insert into bourbon_series values('${series}');insert into bourbon_series_people values('${person}','${series}','Justin Leach',null);
 insert into bourbon_editions(series_id,year,historical_entries) values('${series}',2021,'[{"personId":"${person}","bottle":"Rare Breed","proof":116.5,"place":1,"award":"winner"}]');`);
 await db.exec(await readFile(new URL("../supabase/migrations/202612190001_link_historical_profiles.sql",import.meta.url),"utf8"));return db;}
async function link(db:PGlite,actor=owner,target=member,email="justin@example.com"){return db.query('select bourbon_link_historical_profile($1,$2,$3,$4)',[actor,person,target,email]);}
test("historical linking requires owner, approved matching account and private execution; preserves awards and grants history",async()=>{const db=await fixture();try{
 const acl=await db.query<{public_access:boolean;member_access:boolean}>(`select has_function_privilege('anon','bourbon_link_historical_profile(uuid,uuid,uuid,text)','execute') public_access,has_function_privilege('authenticated','bourbon_link_historical_profile(uuid,uuid,uuid,text)','execute') member_access`);assert.deepEqual(acl.rows,[{public_access:false,member_access:false}]);
 await assert.rejects(link(db,member),/owner required/);await assert.rejects(link(db,owner,pending,"pending@example.com"),/Approved account/);await assert.rejects(link(db,owner,member,"wrong@example.com"),/Approved account/);
 assert.equal((await db.query("select * from bourbon_series_members")).rows.length,0);
 await link(db);assert.equal((await db.query<{profile_id:string}>("select profile_id from bourbon_series_people")).rows[0].profile_id,member);
 const result=await db.query<{historical_entries:unknown;revision:number}>("select historical_entries,revision from bourbon_editions");assert.equal(result.rows[0].revision,1);assert.deepEqual(result.rows[0].historical_entries,[{personId:person,bottle:"Rare Breed",proof:116.5,place:1,award:"winner"}]);
 assert.equal((await db.query("select * from bourbon_series_members")).rows.length,1);await assert.rejects(link(db),/changed/);
 }finally{await db.close();}});
test("linking merges existing historical identity across years without losing bottles or awards",async()=>{const db=await fixture();try{
 await db.exec(`insert into bourbon_series_people values('${other}','${series}','Justin L','${member}');insert into bourbon_editions(series_id,year,historical_entries) values('${series}',2022,'[{"personId":"${other}","place":7,"award":"swill"}]');`);
 await link(db);assert.equal((await db.query("select * from bourbon_series_people")).rows.length,1);
 const rows=await db.query<{historical_entries:{personId:string;award:string}[]}>("select historical_entries from bourbon_editions order by year");assert.equal(rows.rows[0].historical_entries[0].personId,other);assert.equal(rows.rows[0].historical_entries[0].award,"winner");assert.equal(rows.rows[1].historical_entries[0].award,"swill");
 }finally{await db.close();}});
test("same-year duplicate link is rejected atomically",async()=>{const db=await fixture();try{
 await db.exec(`insert into bourbon_series_people values('${other}','${series}','Justin L','${member}');update bourbon_editions set historical_entries=historical_entries||'[{"personId":"${other}","place":2}]'::jsonb;`);
 await assert.rejects(link(db),/already appears/);assert.equal((await db.query("select * from bourbon_series_people")).rows.length,2);assert.equal((await db.query("select * from bourbon_series_members")).rows.length,0);assert.equal((await db.query<{revision:number}>("select revision from bourbon_editions")).rows[0].revision,0);
 }finally{await db.close();}});
