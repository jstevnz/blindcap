import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("round progress stays private, ignores repeated starts, and cascades with event deletion", async () => {
  const db = new PGlite();
  const event = "11111111-1111-4111-8111-111111111111";
  const group = "22222222-2222-4222-8222-222222222222";
  const participant = "33333333-3333-4333-8333-333333333333";
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table bourbon_events(id uuid primary key, revision integer, state jsonb);");
    await db.query("insert into bourbon_events values($1,7,'{\"ballots\":[]}'::jsonb)", [event]);
    await db.exec(await readFile(new URL("../supabase/migrations/20261201193919_round_progress.sql", import.meta.url), "utf8"));
    const permissions = await db.query<{ anon: boolean; authenticated: boolean; rls: boolean }>("select has_table_privilege('anon','bourbon_round_progress','SELECT') as anon, has_table_privilege('authenticated','bourbon_round_progress','INSERT') as authenticated, relrowsecurity as rls from pg_class where oid='bourbon_round_progress'::regclass");
    assert.deepEqual(permissions.rows[0], { anon: false, authenticated: false, rls: true });
    await db.exec("set role service_role");
    const insert = "insert into bourbon_round_progress(event_id,group_id,participant_id) values($1,$2,$3) on conflict do nothing";
    await db.query(insert, [event, group, participant]);
    const first = (await db.query("select started_at from bourbon_round_progress")).rows[0];
    await db.query(insert, [event, group, participant]);
    assert.deepEqual((await db.query("select started_at from bourbon_round_progress")).rows, [first]);
    await db.exec("reset role; set role authenticated");
    await assert.rejects(db.query("select * from bourbon_round_progress"), /permission denied/);
    await db.exec("reset role");
    assert.equal((await db.query<{ revision: number }>("select revision from bourbon_events")).rows[0].revision, 7);
    await db.query("delete from bourbon_events where id=$1", [event]);
    assert.equal((await db.query("select * from bourbon_round_progress")).rows.length, 0);
  } finally { await db.close(); }
});
