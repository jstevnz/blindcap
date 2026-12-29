import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createEvent,type Event} from '../lib/engine';
import {eventSummary} from '../lib/event-management';
import {createReadCache,readCacheTTL} from '../lib/read-cache';
import {eventRefreshInterval,catalogRefreshInterval} from '../lib/refresh-policy';

test('pre-event updates slow down, live tasting stays at five seconds, revealed events stop fast checks',()=>{
 assert.equal(eventRefreshInterval({phase:'setup'}),60000);
 assert.equal(eventRefreshInterval({phase:'setup',icebreaker:{status:'open'}}),5000);
 for(const phase of ['opening','semifinal','final','complete'])assert.equal(eventRefreshInterval({phase,revealed:false}),5000);
 assert.equal(eventRefreshInterval({phase:'complete',revealed:true}),300000);
 assert.equal(catalogRefreshInterval([]),300000);
 assert.equal(catalogRefreshInterval([{phase:'setup',canOpen:true}]),60000);
 assert.equal(catalogRefreshInterval([{phase:'opening',canOpen:false},{phase:'setup',canOpen:true}]),60000);
 assert.equal(catalogRefreshInterval([{phase:'opening',canOpen:true},{phase:'setup',canOpen:true}]),5000);
});

test('simultaneous reads coalesce, completed history is reused, invalidation and session changes cannot reuse another account',async()=>{
 let now=0,calls=0,resolve!:(v:string)=>void;const cache=createReadCache(()=>now);
 const loader=()=>{calls++;return new Promise<string>(r=>resolve=r);};
 const a=cache.read('alice:history',60000,loader),b=cache.read('alice:history',60000,loader);assert.equal(calls,1);resolve('Alice');assert.deepEqual(await Promise.all([a,b]),['Alice','Alice']);
 now=59000;assert.equal(await cache.read('alice:history',60000,async()=>{throw Error('not needed');}),'Alice');
 assert.equal(await cache.read('bob:history',60000,async()=>{calls++;return 'Bob';}),'Bob');
 now=60001;assert.equal(await cache.read('alice:history',60000,async()=>{calls++;return 'Updated';}),'Updated');
 const pending=cache.read('alice:catalog',2000,loader);cache.clear();resolve('old');await pending;
 assert.equal(await cache.read('alice:catalog',2000,async()=> 'new'),'new');
 await assert.rejects(cache.read('failed',1000,async()=>{throw Error('temporary');}));
 assert.equal(await cache.read('failed',1000,async()=> 'recovered'),'recovered');
 assert.equal(readCacheTTL('/api/history'),60000);assert.equal(readCacheTTL('/api/community',{operation:'accept'}),0);assert.equal(readCacheTTL('/api/events/secret'),0);
});

test('compact server-only catalog preserves all summary permissions/progress while removing bottle identities and ranking payloads',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon; create role authenticated; create role service_role; create table bourbon_events(id uuid primary key,owner_id uuid,admin_ids uuid[],member_emails text[],created_at timestamptz,state jsonb);');
 await db.exec(await readFile(new URL('../supabase/migrations/20261229232540_compact_event_catalog.sql',import.meta.url),'utf8'));
 const host={id:'11111111-1111-4111-8111-111111111111',email:'host@test.invalid'},taster={id:'22222222-2222-4222-8222-222222222222',email:'taster@test.invalid',guestParticipantId:'seat'};
 const e=createEvent(host.id,'Night',2);e.workflowVersion=2;e.rosterInvited=true;e.createdBy=taster.id;e.blindParticipantIds=[taster.id];e.participants=[{id:'seat',accountId:taster.id,email:taster.email,name:'Taster',bottleDroppedOffAt:'2026-12-01'}];e.bottles=[{id:'bottle',number:1,ownerId:'seat',name:'SECRET BOURBON',distillery:'SECRET DISTILLERY',proof:100,bourbonConfirmed:true}];
 const compare=async()=>{
 await db.query('insert into bourbon_events values($1,$2,$3,$4,now(),$5::jsonb) on conflict(id) do update set state=excluded.state',[e.id,e.ownerId,[],[taster.email],JSON.stringify(e)]);
 const {rows}=await db.query<{state:Event}>('select state from bourbon_event_catalog');const compact=rows[0].state;
 for(const actor of [host,taster,{id:'other',email:'other@test.invalid'}])assert.deepEqual(eventSummary(compact,'date','Host',actor,{status:'active',role:'member'}),eventSummary(e,'date','Host',actor,{status:'active',role:'member'}));
 assert.ok(!JSON.stringify(compact).includes('SECRET'));return compact;
 };
 await compare();e.phase='opening';e.startedAt=123;e.groups=[{id:'g',name:'Round',stage:'opening',status:'open',openedAt:123,bottleIds:['bottle'],ballots:[{participantId:'seat',entries:Array.from({length:12},()=>({bottleId:'SECRET',rank:1,aroma:5,flavor:5,smoothness:5,enjoyment:5}))}]}];
 const compact=await compare();assert.ok(JSON.stringify(compact).length<JSON.stringify(e).length/2);
 e.phase='complete';e.revealed=true;await compare();
 const perms=await db.query<{a:boolean;u:boolean}>('select has_table_privilege(\'anon\',\'bourbon_event_catalog\',\'select\') as a,has_table_privilege(\'authenticated\',\'bourbon_event_catalog\',\'select\') as u');assert.deepEqual(perms.rows,[{a:false,u:false}]);
 }finally{await db.close();}
});

test('daily health check stays scheduled once daily and reads only a single ID',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));assert.deepEqual(config.crons,[{path:'/api/health',schedule:'23 13 * * *'}]);
 const edge=await readFile(new URL('../supabase/functions/bourbon-api/index.ts',import.meta.url),'utf8');assert.match(edge,/input.action === "health"[\s\S]*?select\("id"\)\.limit\(1\)/);
});

test('authorized image links are reused, isolated by project and invalidated after avatar replacement',async()=>{
 const {signedImage,invalidateSignedImage}=await import('../supabase/functions/bourbon-api/signed-image-cache');let calls=0;
 const client=(url:string)=>({supabaseUrl:url,storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:`signed-${++calls}`},error:null})})}} as any);
 const a=client('project-a'),b=client('project-a'),other=client('project-b');
 assert.equal(await signedImage(a,'avatars','person.jpg'),'signed-1');assert.equal(await signedImage(b,'avatars','person.jpg'),'signed-1');assert.equal(calls,1);
 assert.equal(await signedImage(other,'avatars','person.jpg'),'signed-2');invalidateSignedImage(a,'avatars','person.jpg');assert.equal(await signedImage(b,'avatars','person.jpg'),'signed-3');
});
