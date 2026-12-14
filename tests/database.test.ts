import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { scoreMetrics } from "@/lib/scoring";
const db = new PGlite();
const userA = "10000000-0000-4000-8000-000000000001";
const userB = "10000000-0000-4000-8000-000000000002";
const server = "00000000-0000-4000-8000-000000000001";
const payload = () => ({
  id: randomUUID(),
  download_mbps: 200,
  upload_mbps: 40,
  ping_ms: 18,
  jitter_ms: 6,
  loaded_latency_ms: 55,
  packet_loss_percent: null,
  test_duration_ms: 16000,
  sample_count: 20,
  server_id: server,
  connection_type: "4g",
  browser_name: "Firefox",
});
async function asUser(uid: string, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [uid]);
    return tx.query(sql, params);
  });
}
async function asAnon(sql: string) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    return tx.query(sql);
  });
}
beforeAll(async () => {
  await db.exec(
    `create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema public,auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(
    readFileSync("supabase/migrations/202612070001_signalpulse.sql", "utf8"),
  );
  await db.query("insert into auth.users values ($1),($2)", [userA, userB]);
});
afterAll(async () => {
  await db.close();
});
describe("real PostgreSQL migration and security", () => {
  let id: string;
  it("bootstraps profiles and private opt-out settings", async () => {
    const data = await asUser(userA, "select * from public.user_settings");
    expect(data.rows).toHaveLength(1);
    expect(data.rows[0]).toMatchObject({
      user_id: userA,
      share_anonymous_results: false,
    });
  });
  it("saves as authenticated owner and recomputes scores inside the database", async () => {
    const p = payload();
    id = p.id;
    const result = await asUser(
      userA,
      "select public.save_speed_result($1::jsonb)",
      [{ ...p, user_id: userB, network_health_score: 1 }],
    );
    expect(result.rows).toHaveLength(1);
    const rows = await asUser(userA, "select * from public.speed_test_results");
    expect(rows.rows[0]).toMatchObject({
      user_id: userA,
      network_health_score: scoreMetrics(p).network_health_score,
      community_consent: false,
    });
  });
  it("allows idempotent retries and blocks cross-user reads/deletes", async () => {
    await asUser(userA, "select public.save_speed_result($1::jsonb)", [
      { ...payload(), id },
    ]);
    expect(
      (await asUser(userB, "select * from public.speed_test_results")).rows,
    ).toHaveLength(0);
    await asUser(userB, "delete from public.speed_test_results where id=$1", [
      id,
    ]);
    expect(
      (await asUser(userA, "select * from public.speed_test_results")).rows,
    ).toHaveLength(1);
  });
  it("denies direct insertion, mutation of owners, server configuration and anonymous reads", async () => {
    await expect(
      asUser(
        userA,
        "insert into public.speed_test_results(id,user_id) values($1,$2)",
        [randomUUID(), userB],
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asUser(userA, "update public.user_settings set user_id=$1", [userB]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asUser(userA, "update public.test_servers set name='spoofed'"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asAnon("select * from public.speed_test_results"),
    ).rejects.toThrow(/permission denied/);
  });
  it("keeps rate limits after a user deletes history", async () => {
    await asUser(userA, "delete from public.speed_test_results where id=$1", [
      id,
    ]);
    await expect(
      asUser(userA, "select public.save_speed_result($1::jsonb)", [payload()]),
    ).rejects.toThrow(/rate_limit/);
    await expect(
      asUser(userA, "delete from public.submission_events"),
    ).rejects.toThrow(/permission denied/);
  });
  it("rejects saving without history consent or with invented packet loss", async () => {
    await asUser(userB, "update public.user_settings set save_history=false");
    await expect(
      asUser(userB, "select public.save_speed_result($1::jsonb)", [payload()]),
    ).rejects.toThrow(/history_disabled/);
    await asUser(userB, "update public.user_settings set save_history=true");
    await expect(
      asUser(userB, "select public.save_speed_result($1::jsonb)", [
        { ...payload(), packet_loss_percent: 0 },
      ]),
    ).rejects.toThrow(/packet_loss_not_configured/);
  });
  it("validates and derives stability report statistics from samples", async () => {
    const measurements = Array.from({ length: 60 }, (_, i) => ({
      seconds: i + 1,
      latency: i === 30 ? null : i % 2 ? 12 : 10,
      offline: false,
    }));
    await asUser(userB, "select public.save_stability_result($1::jsonb)", [
      { duration_seconds: 60, measurements, stability_score: 999 },
    ]);
    const data = await asUser(
      userB,
      "select * from public.network_stability_results",
    );
    expect(data.rows[0]).toMatchObject({
      failed_requests: 1,
      interruptions: 1,
      stability_score: 98,
    });
    expect(
      (await asUser(userA, "select * from public.network_stability_results"))
        .rows,
    ).toHaveLength(0);
  });
  it("suppresses undersized community groups and excludes nonconsenting rows", async () => {
    expect(
      (await asAnon("select * from public.community_statistics()")).rows,
    ).toHaveLength(0);
    for (let i = 0; i < 5; i++) {
      const uid = randomUUID();
      await db.query("insert into auth.users values($1)", [uid]);
      await db.query(
        "update public.user_settings set share_anonymous_results=true,isp_label='Test ISP',region_label='Test Region',city_label='Test City',connection_label='Ethernet' where user_id=$1",
        [uid],
      );
      for (let j = 0; j < 2; j++) {
        await asUser(uid, "select public.save_speed_result($1::jsonb)", [
          payload(),
        ]);
        await db.query(
          "update public.submission_events set created_at=now()-interval '2 minutes' where user_id=$1",
          [uid],
        );
      }
      await db.query(
        "update public.speed_test_results set created_at=date_trunc('week',now())-interval '2 days' where user_id=$1",
        [uid],
      );
      if (i < 4)
        expect(
          (await asAnon("select * from public.community_statistics()")).rows,
        ).toHaveLength(0);
    }
    const result = await asAnon("select * from public.community_statistics()");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      isp: "Test ISP",
      tests: 10,
      participants: 5,
    });
    expect(result.rows[0]).not.toHaveProperty("user_id");
    await db.exec(
      "update public.user_settings set share_anonymous_results=false where user_id=(select user_id from public.speed_test_results where isp_label='Test ISP' limit 1)",
    );
    expect(
      (await asAnon("select * from public.community_statistics()")).rows,
    ).toHaveLength(0);
  });
  it("matches SQL and TypeScript scoring across thresholds and missing loaded latency", async () => {
    for (const [d, u, p, j, l, n] of [
      [5, 1, 20, 5, null, 20],
      [15, 3, 50, 15, 100, 20],
      [25, 10, 100, 30, 200, 5],
      [100, 25, 200, 60, 300, 20],
      [2000, 100, 400, 200, 1000, 20],
    ]) {
      const result = await db.query<{ scores: number[] }>(
        "select public.metric_scores($1,$2,$3,$4,$5,$6) scores",
        [d, u, p, j, l, n],
      );
      const expected = scoreMetrics(
        {
          download_mbps: d!,
          upload_mbps: u!,
          ping_ms: p!,
          jitter_ms: j!,
          loaded_latency_ms: l,
          packet_loss_percent: null,
        },
        n!,
      );
      expect(result.rows[0].scores).toEqual(Object.values(expected));
    }
  });
});
