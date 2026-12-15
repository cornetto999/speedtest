import { describe, expect, it } from "vitest";
import {
  appFeeds,
  providerOutages,
  topAppIncident,
  compareIncidents,
} from "@/lib/outages";

const now = Date.parse("2026-12-15T12:00:00Z");
const active = {
  name: "Intermittent errors",
  status: "monitoring",
  impact: "minor",
  created_at: "2026-12-15T10:00:00Z",
};
const resolved = {
  ...active,
  status: "resolved",
  impact: "critical",
  resolved_at: "2026-12-15T11:00:00Z",
};
const network = (org: string, code: string, score: number) => ({
  entity: { code, type: "asn", attrs: { org } },
  event_cnt: 1,
  scores: { overall: score },
});

describe("outage reports", () => {
  it("ranks recognized provider signals by score, combining multiple networks", () => {
    const rows = providerOutages({
      error: null,
      data: [
        network("Unrelated organization", "1", 999),
        network("Globe Telecom Inc.", "2", 3),
        network("PLDT Inc.", "3", 4),
        network("Globe Telecom Inc.", "4", 2),
      ],
    });
    expect(rows.map((r) => r.name)).toEqual(["Globe Telecom", "PLDT"]);
    expect(rows[0]).toMatchObject({
      detail: "2 network signals",
      status: "Detected",
      logo: "globe.png",
    });
  });
  it("distinguishes a failed source from an empty report", () => {
    expect(providerOutages({ error: null, data: [] })).toEqual([]);
    expect(() => providerOutages({ error: "Unavailable", data: [] })).toThrow();
    expect(() =>
      topAppIncident(appFeeds[0], { status: "unavailable" }, now),
    ).toThrow();
  });
  it("ranks open app incidents ahead of resolved ones and uses trusted status links", () => {
    const first = topAppIncident(
      appFeeds[0],
      {
        incidents: [
          resolved,
          { ...active, shortlink: "https://untrusted.example" },
        ],
      },
      now,
    )!;
    const second = topAppIncident(appFeeds[1], { incidents: [resolved] }, now)!;
    expect(first.item).toMatchObject({
      status: "Monitoring",
      url: appFeeds[0].url,
    });
    expect(second.item.status).toBe("Resolved");
    expect([second, first].sort(compareIncidents)[0]).toBe(first);
  });
  it("excludes old resolutions, future events, and scheduled maintenance", () => {
    const incidents = [
      {
        ...resolved,
        created_at: "2026-12-11T11:00:00Z",
        resolved_at: "2026-12-12T11:00:00Z",
      },
      { ...active, created_at: "2026-12-19T00:00:00Z" },
      { ...active, impact: "maintenance" },
    ];
    expect(topAppIncident(appFeeds[0], { incidents }, now)).toBeNull();
  });
});
