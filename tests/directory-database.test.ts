import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import snapshot from "@/data/philippine-servers.json";
const db = new PGlite();
const uid = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002";
const target = snapshot.servers[0];
async function role(
  name: string,
  sql: string,
  params: unknown[] = [],
  user = uid,
) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${name}`);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
      user,
    ]);
    return tx.query(sql, params);
  });
}
const sync = (data: unknown = snapshot, large = false) =>
  role("service_role", "select public.sync_isp_directory($1::jsonb,$2)", [
    data,
    large,
  ]);
beforeAll(async () => {
  await db.exec(
    "create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema public,auth to anon,authenticated,service_role;",
  );
  await db.exec(
    readFileSync("supabase/migrations/202612070001_signalpulse.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/202612070002_isp_directory.sql", "utf8"),
  );
  await db.query("insert into auth.users values($1),($2)", [uid, other]);
});
afterAll(() => db.close());
describe("PostgreSQL directory lifecycle and authorization", () => {
  it("imports all entries transactionally and is idempotent by server ID", async () => {
    await sync();
    await sync();
    expect(
      (await db.query("select id from public.ookla_servers")).rows,
    ).toHaveLength(251);
    expect(
      (await role("anon", "select id from public.isp_providers")).rows,
    ).toHaveLength(169);
    expect(
      (await db.query("select id from public.server_metadata_history")).rows,
    ).toHaveLength(0);
  });
  it("denies catalog writes and verification to ordinary users and anonymous callers", async () => {
    await expect(
      role("anon", "update public.ookla_servers set test_enabled=true"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      role(
        "authenticated",
        "select public.sync_isp_directory($1::jsonb,false)",
        [snapshot],
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      role(
        "authenticated",
        "insert into public.server_availability(server_id,is_available,check_method,measurement_source) values($1,false,'authorized_ookla_cli','spoof')",
        [target.id],
      ),
    ).rejects.toThrow(/permission denied/);
  });
  it("rejects invalid measurements before granting test authorization", async () => {
    await expect(
      role(
        "service_role",
        "select public.record_isp_measurement($1,$2,$3,$4,$5,$6,$7,$8)",
        [
          target.id,
          target.host,
          target.port,
          {
            ookla_server_id: target.ookla_server_id,
            download_mbps: -1,
            upload_mbps: 10,
            ping_ms: 20,
            jitter_ms: 2,
          },
          "Fixture agent",
          "fixture-authorization",
          uid,
          null,
        ],
      ),
    ).rejects.toThrow(/invalid_measurement/);
    expect(
      (
        await db.query(
          "select test_enabled from public.ookla_servers where id=$1",
          [target.id],
        )
      ).rows[0],
    ).toMatchObject({ test_enabled: false });
  });
  it("records verified measurements and isolates comparison ownership", async () => {
    await role(
      "service_role",
      "select public.record_isp_measurement($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        target.id,
        target.host,
        target.port,
        {
          ookla_server_id: target.ookla_server_id,
          download_mbps: 100,
          upload_mbps: 20,
          ping_ms: 20,
          jitter_ms: 2,
        },
        "Fixture agent",
        "fixture-authorization",
        uid,
        "User supplied label",
      ],
    );
    expect(
      (
        await db.query(
          "select test_enabled,verification_status from public.ookla_servers where id=$1",
          [target.id],
        )
      ).rows[0],
    ).toMatchObject({ test_enabled: true, verification_status: "verified" });
    expect(
      (
        await role(
          "authenticated",
          "select * from public.server_test_comparisons",
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (
        await role(
          "authenticated",
          "select * from public.server_test_comparisons",
          [],
          other,
        )
      ).rows,
    ).toHaveLength(0);
    await expect(
      role("anon", "select * from public.server_test_comparisons"),
    ).rejects.toThrow(/permission denied/);
    await role(
      "authenticated",
      "delete from public.server_test_comparisons",
      [],
      other,
    );
    expect(
      (await db.query("select id from public.server_test_comparisons")).rows,
    ).toHaveLength(1);
  });
  it("invalidates verification on endpoint change and preserves measurement history", async () => {
    const changed = structuredClone(snapshot);
    changed.servers[0].host = "changed.example.test";
    await sync(changed);
    expect(
      (
        await db.query(
          "select host,test_enabled,verification_status,last_checked_at from public.ookla_servers where id=$1",
          [target.id],
        )
      ).rows[0],
    ).toMatchObject({
      host: "changed.example.test",
      test_enabled: false,
      verification_status: "unverified",
      last_checked_at: null,
    });
    expect(
      (
        await db.query(
          "select id from public.server_metadata_history where server_id=$1",
          [target.id],
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("select id from public.server_test_comparisons")).rows,
    ).toHaveLength(1);
  });
  it("keeps authorization references private while exposing catalog identity", async () => {
    expect(
      (await role("anon", "select id,host,port from public.ookla_servers"))
        .rows,
    ).toHaveLength(251);
    await expect(
      role("anon", "select authorization_ref from public.ookla_servers"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      role(
        "authenticated",
        "select authorization_ref from public.ookla_servers",
      ),
    ).rejects.toThrow(/permission denied/);
  });
  it("honors disabled cloud history while still recording operational verification", async () => {
    await role(
      "authenticated",
      "update public.user_settings set save_history=false where user_id=$1",
      [other],
      other,
    );
    const unchanged = snapshot.servers[1];
    await role(
      "service_role",
      "select public.record_isp_measurement($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        unchanged.id,
        unchanged.host,
        unchanged.port,
        {
          ookla_server_id: unchanged.ookla_server_id,
          download_mbps: 100,
          upload_mbps: 20,
          ping_ms: 20,
          jitter_ms: 2,
        },
        "Fixture agent",
        "fixture-authorization",
        other,
        null,
      ],
    );
    expect(
      (
        await role(
          "authenticated",
          "select id from public.server_test_comparisons",
          [],
          other,
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await db.query(
          "select test_enabled from public.ookla_servers where id=$1",
          [unchanged.id],
        )
      ).rows[0],
    ).toMatchObject({ test_enabled: true });
  });
  it("refuses incomplete snapshots and large retirements without explicit review", async () => {
    await expect(
      sync({ ...snapshot, source: { ...snapshot.source, complete: false } }),
    ).rejects.toThrow(/incomplete/);
    await expect(
      sync({
        ...snapshot,
        servers: snapshot.servers.slice(0, 1),
        counts: { ...snapshot.counts, servers: 1 },
      }),
    ).rejects.toThrow(/large_retirement/);
    await expect(sync({ ...snapshot, servers: null }, true)).rejects.toThrow(
      /incomplete/,
    );
    expect(
      (
        await db.query(
          "select id from public.ookla_servers where administrative_status='active'",
        )
      ).rows,
    ).toHaveLength(251);
  });
  it("flags absent servers as retired without deleting their history, then restores unverified", async () => {
    const smaller = {
      ...snapshot,
      servers: snapshot.servers.slice(1),
      counts: { ...snapshot.counts, servers: 250 },
    };
    await sync(smaller);
    expect(
      (
        await db.query(
          "select administrative_status,test_enabled from public.ookla_servers where id=$1",
          [target.id],
        )
      ).rows[0],
    ).toMatchObject({ administrative_status: "retired", test_enabled: false });
    expect(
      (await db.query("select id from public.server_test_comparisons")).rows,
    ).toHaveLength(1);
    await sync();
    expect(
      (
        await db.query(
          "select administrative_status,verification_status,test_enabled from public.ookla_servers where id=$1",
          [target.id],
        )
      ).rows[0],
    ).toMatchObject({
      administrative_status: "active",
      verification_status: "unverified",
      test_enabled: false,
    });
  });
  it("keeps throttles independent of comparison deletion", async () => {
    await role("service_role", "select public.reserve_isp_test($1)", [uid]);
    await role("authenticated", "delete from public.server_test_comparisons");
    await expect(
      role("service_role", "select public.reserve_isp_test($1)", [uid]),
    ).rejects.toThrow(/rate_limit/);
    await expect(
      role("authenticated", "delete from public.isp_test_requests"),
    ).rejects.toThrow(/permission denied/);
  });
});
