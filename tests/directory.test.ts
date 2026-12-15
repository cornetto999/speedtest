import { describe, expect, it } from "vitest";
import catalog from "@/data/philippine-servers.json";
import { parseDirectoryPage, buildSnapshot } from "@/lib/directory/importer";
import {
  filterDirectory,
  canTest,
  nearbyCandidates,
  rankCandidates,
  serverStatus,
} from "@/lib/directory/catalog";
import type { DirectorySnapshot, ExplorerServer } from "@/lib/directory/schema";
import { parseCLIResult } from "@/lib/directory/measurements";
import { isPublicAddress } from "../services/ookla-agent/network";
import { groupDestinations, originCities } from "@/lib/directory/proximity";
const snapshot = catalog as DirectorySnapshot;
const servers: ExplorerServer[] = snapshot.servers.map((s) => ({
  ...s,
  provider: snapshot.providers.find((p) => p.id === s.provider_id)!,
  availability: null,
}));
const filters = {
  query: "",
  provider: "",
  providerId: "",
  region: "",
  province: "",
  city: "",
  status: "",
  priorityOnly: false,
};
const source = snapshot.source;
describe("nearby ISP menu", () => {
  it("keeps every destination and groups city spelling variants together", () => {
    const cities = originCities(servers);
    expect(cities).toContain("Cagayan de Oro");
    expect(cities).not.toContain("Cagayan de Oro City");
    const groups = groupDestinations(servers, "Cagayan de Oro");
    const rows = groups.flatMap((g) => g.rows);
    expect(new Set(rows.map((r) => r.server.id))).toEqual(
      new Set(servers.map((s) => s.id)),
    );
    expect(rows).toHaveLength(servers.length);
    expect(groups[0].rows.filter((r) => r.sameCity)).toHaveLength(6);
    const talakag = groups[0].rows.find((r) => r.server.city === "Talakag");
    expect(talakag?.km).toBeCloseTo(28, 0);
    expect(groups.at(-1)?.rows.every((r) => r.km === null)).toBe(true);
  });
  it("uses actual coordinates when available and sorts by device proximity", () => {
    const point = { latitude: 7.07306, longitude: 125.61278 };
    const groups = groupDestinations(servers, point);
    expect(groups[0].rows[0].server.city).toBe("Davao City");
    const distances = groups
      .flatMap((g) => g.rows)
      .map((r) => r.km ?? Infinity);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    const published = { ...servers[0], ...point };
    expect(groupDestinations([published], point)[0].rows[0].km).toBe(0);
  });
  it("handles ambiguous locations and clearing location without guessing", () => {
    const groups = groupDestinations(servers, "Quezon");
    expect(
      groups[0].rows.every((r) => r.server.city === "Quezon" && r.km === null),
    ).toBe(true);
    const cleared = groupDestinations(servers, null);
    expect(cleared).toHaveLength(1);
    expect(cleared[0].rows.every((r) => r.km === null && !r.sameCity)).toBe(
      true,
    );
    expect(cleared[0].rows[0].server.provider.provider_name).toBe(
      "1RACE ICT INC",
    );
  });
});
const sample = {
  ookla_server_id: 1,
  provider_name: "Fixture provider",
  city: "Fixture city",
  host: "speed.example.test",
  port: 8080,
  country: "Philippines" as const,
  province: null,
  region: null,
  latitude: null,
  longitude: null,
  source_url: source.url,
};
describe("complete discovery with honest compatibility", () => {
  it("ships all source rows and exact published counts, without test authorization", () => {
    expect(snapshot.counts).toEqual({
      servers: 251,
      cities: 146,
      providers: 169,
    });
    expect(snapshot.source.pages).toHaveLength(9);
    expect(new Set(servers.map((s) => s.ookla_server_id)).size).toBe(251);
    expect(new Set(servers.map((s) => s.city)).size).toBe(146);
    expect(
      servers.every((s) => !canTest(s) && serverStatus(s) === "Unverified"),
    ).toBe(true);
    expect(servers.some((s) => s.provider.provider_name === "AFTECH")).toBe(
      true,
    );
    expect(servers.some((s) => s.provider.provider_name === "WiiPRO")).toBe(
      true,
    );
  });
  it("searches IDs, hosts, cities, grouped provider aliases and unknown locations", () => {
    expect(
      filterDirectory(servers, { ...filters, query: "75430" })[0].provider
        .provider_name,
    ).toBe("Converge ICT");
    expect(
      filterDirectory(servers, {
        ...filters,
        query: "cdo2-speedtest.globe.com.ph",
      }),
    ).toHaveLength(1);
    expect(
      filterDirectory(servers, { ...filters, provider: "Converge" }),
    ).toHaveLength(15);
    expect(
      filterDirectory(servers, { ...filters, region: "unknown" }).every(
        (s) => s.region === null,
      ),
    ).toBe(true);
    expect(filterDirectory(servers, filters)[0].city).toMatch(/Cagayan de Oro/);
  });
  it("preserves published locality variants and sources geographic enrichment conservatively", () => {
    expect(servers.some((s) => s.city === "Cagayan de Oro")).toBe(true);
    expect(servers.some((s) => s.city === "Cagayan de Oro City")).toBe(true);
    expect(servers.find((s) => s.city === "Butuan City")?.region).toContain(
      "Caraga",
    );
    expect(servers.find((s) => s.city === "Quezon")?.region).toBeNull();
  });
  it("parses both country and city table formats and rejects invalid hosts", () => {
    const html =
      "<main><h1>Speedtest servers in Fixture city, Philippines</h1>List date 11 November 2026<table><thead><tr><th>ID</th><th>Provider</th><th>Host</th></tr></thead><tbody><tr><td>1</td><td>Fixture provider</td><td>speed.example.test:8080</td></tr></tbody></table></main>";
    expect(parseDirectoryPage(html, source.url).rows[0]).toMatchObject(sample);
    expect(() =>
      parseDirectoryPage(
        html.replace("speed.example.test:8080", "http://localhost/path"),
        source.url,
      ),
    ).toThrow(/host/);
  });
  it("deduplicates stable identities and refuses conflicting records", () => {
    const once = buildSnapshot([sample], source),
      twice = buildSnapshot([sample, sample], source);
    expect(once).toEqual(twice);
    expect(() =>
      buildSnapshot(
        [sample, { ...sample, host: "different.example.test" }],
        source,
      ),
    ).toThrow(/Conflicting/);
  });
  it("requires fresh protocol authorization and does not reuse checks after metadata changes", () => {
    const now = Date.now(),
      time = new Date(now).toISOString();
    const verified: ExplorerServer = {
      ...servers[0],
      test_enabled: true,
      verification_status: "verified",
      last_checked_at: time,
      verification_expires_at: new Date(now + 60000).toISOString(),
      availability: {
        server_id: servers[0].id,
        is_available: true,
        latency_ms: 20,
        check_method: "authorized_ookla_cli",
        error_message: null,
        checked_at: time,
        measurement_source: "Test agent",
      },
    };
    expect(canTest(verified, now)).toBe(true);
    expect(serverStatus(verified, now)).toBe("Online");
    expect(canTest(verified, now + 60001)).toBe(false);
    expect(serverStatus({ ...verified, last_checked_at: null }, now)).toBe(
      "Unverified",
    );
    expect(
      serverStatus({ ...verified, administrative_status: "maintenance" }, now),
    ).toBe("Maintenance");
  });
  it("shortlists by configured place but chooses measured latency and stability", () => {
    const future = new Date(Date.now() + 60000).toISOString();
    const eligible = servers.slice(0, 3).map((s) => ({
      ...s,
      test_enabled: true,
      verification_status: "verified" as const,
      verification_expires_at: future,
    }));
    expect(nearbyCandidates(eligible, { city: eligible[2].city })[0].city).toBe(
      eligible[2].city,
    );
    expect(
      rankCandidates([
        { server_id: "unstable-nearby", samples: [1, 100, 1] },
        { server_id: "stable-farther", samples: [20, 21, 20] },
        { server_id: "unreachable", samples: [] },
      ]).map((s) => s.server_id),
    ).toEqual(["stable-farther", "unstable-nearby"]);
  });
});
describe("authorized measurement validation and network boundaries", () => {
  const target = {
    id: servers[0].id,
    ookla_server_id: 1,
    host: "speed.example.test",
    port: 8080,
  };
  const raw = () => ({
    type: "result",
    timestamp: new Date().toISOString(),
    server: { id: 1, host: target.host, port: 8080, country: "Philippines" },
    ping: { latency: 20, jitter: 2 },
    download: { bandwidth: 12500000, bytes: 50000000, elapsed: 4000 },
    upload: { bandwidth: 2500000, bytes: 10000000, elapsed: 4000 },
    interface: { externalIp: "private fixture omitted" },
  });
  it("converts CLI byte rates, validates identity, and excludes IP data", () => {
    const result = parseCLIResult(raw(), target);
    expect(result.download_mbps).toBe(100);
    expect(result.upload_mbps).toBe(20);
    expect(result).not.toHaveProperty("interface");
  });
  it("rejects mismatched, partial, stale, and nonfinite output", () => {
    expect(() =>
      parseCLIResult({ ...raw(), server: { ...raw().server, id: 2 } }, target),
    ).toThrow(/identity/);
    expect(() =>
      parseCLIResult({ ...raw(), type: "download" }, target),
    ).toThrow();
    expect(() =>
      parseCLIResult(
        { ...raw(), timestamp: "2000-01-01T00:00:00.000Z" },
        target,
      ),
    ).toThrow(/timestamp/);
    expect(() =>
      parseCLIResult(
        { ...raw(), download: { ...raw().download, bandwidth: Infinity } },
        target,
      ),
    ).toThrow();
  });
  it("rejects private, loopback, link-local and documentation addresses during screening", () => {
    for (const address of [
      "127.0.0.1",
      "10.1.1.1",
      "172.16.1.1",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "198.18.0.1",
      "203.0.113.5",
      "::1",
      "::ffff:127.0.0.1",
      "fc00::1",
      "fe80::1",
      "2001:db8::1",
    ])
      expect(isPublicAddress(address), address).toBe(false);
    expect(isPublicAddress("1.1.1.1")).toBe(true);
    expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  });
});
