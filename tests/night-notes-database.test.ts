import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('night notes are private, versioned and deleted with their year; old recaps are not backfilled',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role;create table bourbon_editions(id uuid primary key);create table bourbon_profiles(id uuid primary key);');
 await db.exec(await readFile('supabase/migrations/20261221011729_post_event_recaps.sql','utf8'));
 await db.exec("insert into bourbon_editions values('11111111-1111-4111-8111-111111111111');insert into bourbon_recap_campaigns(id,edition_id,subject,message,model,source,recipients,missing,status,sent_at) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Old subject','Old message','{}','source','[]','[]','sent',now());");
 await db.exec(await readFile('supabase/migrations/20261221013148_private_night_history.sql','utf8'));
 assert.equal((await db.query<{published_at:string|null}>('select published_at from bourbon_recap_campaigns')).rows[0].published_at,null);
 const security=await db.query<{rls:boolean;anon_read:boolean;member_read:boolean}>("select relrowsecurity rls,has_table_privilege('anon',oid,'select') anon_read,has_table_privilege('authenticated',oid,'select') member_read from pg_class where relname='bourbon_year_notes'");assert.deepEqual(security.rows,[{rls:true,anon_read:false,member_read:false}]);
 await db.exec("insert into bourbon_year_notes(edition_id,notes) values('11111111-1111-4111-8111-111111111111','{}');");
 assert.equal((await db.query("update bourbon_year_notes set revision=2 where revision=1 returning edition_id")).rows.length,1);assert.equal((await db.query("update bourbon_year_notes set revision=2 where revision=1 returning edition_id")).rows.length,0);
 await db.exec('delete from bourbon_editions');assert.equal((await db.query('select * from bourbon_year_notes')).rows.length,0);assert.equal((await db.query('select * from bourbon_recap_campaigns')).rows.length,0);
 }finally{await db.close();}
});
