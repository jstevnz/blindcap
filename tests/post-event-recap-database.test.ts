import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('recap outbox is private, one per edition, claims each recipient once and cascades on deletion',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role;create table bourbon_editions(id uuid primary key);create table bourbon_profiles(id uuid primary key);');
 await db.exec(await readFile('supabase/migrations/20261221011729_post_event_recaps.sql','utf8'));
 const security=await db.query<{relrowsecurity:boolean;anon_read:boolean;member_read:boolean}>("select relname,relrowsecurity,has_table_privilege('anon',oid,'select') anon_read,has_table_privilege('authenticated',oid,'select') member_read from pg_class where relname in ('bourbon_recap_campaigns','bourbon_recap_deliveries')");
 for(const row of security.rows){assert.equal(row.relrowsecurity,true);assert.equal(row.anon_read,false);assert.equal(row.member_read,false);}
 await db.exec("insert into bourbon_editions values('11111111-1111-4111-8111-111111111111');insert into bourbon_recap_campaigns(id,edition_id,subject,message,model,source,recipients,missing) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Subject','Message','{}','source','[]','[]');insert into bourbon_recap_deliveries(campaign_id,email,name) values('22222222-2222-4222-8222-222222222222','one@example.com','One');");
 const claim="update bourbon_recap_deliveries set status='sending' where status='pending' returning email";
 assert.equal((await db.query(claim)).rows.length,1);assert.equal((await db.query(claim)).rows.length,0);
 await assert.rejects(db.exec("insert into bourbon_recap_campaigns select id,edition_id,created_by,created_at,revision,status,subject,message,model,source,recipients,missing,started_at,sent_at from bourbon_recap_campaigns"));
 await db.exec('delete from bourbon_editions');assert.equal((await db.query('select * from bourbon_recap_campaigns')).rows.length,0);assert.equal((await db.query('select * from bourbon_recap_deliveries')).rows.length,0);
 }finally{await db.close();}
});
