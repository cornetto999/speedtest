import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  HISTORY_KEY,
  MAX_LOCAL_TESTS,
  readLocalHistory,
  saveLocalResult,
  saveLocalStability,
  saveLocalComparison,
  deleteLocalResult,
  setLocalHistoryEnabled,
  clearLocalHistory,
} from "@/lib/history/local";
import { scoreMetrics, summarizeStability } from "@/lib/scoring";
import type { TestResult } from "@/types/speed-test";
function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}
function result(): TestResult {
  const metrics = {
    download_mbps: 100,
    upload_mbps: 20,
    ping_ms: 30,
    jitter_ms: 5,
    loaded_latency_ms: 40,
    packet_loss_percent: null,
  };
  return {
    ...metrics,
    ...scoreMetrics(metrics),
    id: randomUUID(),
    created_at: new Date().toISOString(),
    test_duration_ms: 16000,
    connection_type: null,
    browser_name: "Test browser",
    server_id: null,
    sample_count: 20,
    reliability: "standard",
  };
}
describe("browser-local history", () => {
  it("upgrades older local stores and persists validated destination comparisons", () => {
    const s = storage();
    const previous = result();
    s.setItem(
      HISTORY_KEY,
      JSON.stringify({
        version: 1,
        enabled: true,
        results: [previous],
        stability: [],
      }),
    );
    expect(readLocalHistory(s).comparisons).toEqual([]);
    const comparison = {
      id: randomUUID(),
      selected_server_id: randomUUID(),
      ookla_server_id: 46776,
      source_network: null,
      measurement_source: "Fixture agent",
      provider_name: "Fixture provider",
      city: "Fixture city",
      download_mbps: 100,
      upload_mbps: 20,
      ping_ms: 20,
      jitter_ms: 2,
      consistency_score: 90,
      tested_at: new Date().toISOString(),
      engine: "ookla-cli" as const,
    };
    saveLocalComparison(comparison, s);
    saveLocalComparison(comparison, s);
    expect(readLocalHistory(s).comparisons).toEqual([comparison]);
    expect(readLocalHistory(s).results).toEqual([previous]);
    expect(() =>
      saveLocalComparison({ ...comparison, upload_mbps: NaN }, s),
    ).toThrow();
    setLocalHistoryEnabled(false, s);
    expect(saveLocalComparison({ ...comparison, id: randomUUID() }, s)).toBe(
      false,
    );
    deleteLocalResult(comparison.id, "comparisons", s);
    expect(readLocalHistory(s).comparisons).toEqual([]);
  });
  it("persists complete reports for a fresh reader, deduplicates retries, and deletes by ID", () => {
    const s = storage();
    const r = result();
    saveLocalResult(r, s);
    saveLocalResult(r, s);
    expect(readLocalHistory(s).results).toEqual([r]);
    const second = result();
    saveLocalResult(second, s);
    deleteLocalResult(r.id, "results", s);
    expect(readLocalHistory(s).results).toEqual([second]);
  });
  it("saves anonymous tests with no account or network access", () => {
    const s = storage();
    expect(saveLocalResult(result(), s)).toBe(true);
    expect(s.getItem(HISTORY_KEY)).toContain('"version":1');
  });
  it("respects the local preference without erasing existing records", () => {
    const s = storage();
    saveLocalResult(result(), s);
    setLocalHistoryEnabled(false, s);
    expect(saveLocalResult(result(), s)).toBe(false);
    expect(readLocalHistory(s).results).toHaveLength(1);
    clearLocalHistory(s);
    expect(readLocalHistory(s)).toMatchObject({
      enabled: false,
      results: [],
      stability: [],
    });
  });
  it("retains the newest records within the storage budget", () => {
    const s = storage();
    const rows = Array.from({ length: MAX_LOCAL_TESTS }, (_, i) => ({
      ...result(),
      created_at: new Date(1700000000000 + i * 1000).toISOString(),
    }));
    s.setItem(
      HISTORY_KEY,
      JSON.stringify({
        version: 1,
        enabled: true,
        results: rows,
        stability: [],
      }),
    );
    const newest = result();
    saveLocalResult(newest, s);
    const stored = readLocalHistory(s).results;
    expect(stored).toHaveLength(MAX_LOCAL_TESTS);
    expect(stored[0]).toEqual(newest);
    expect(stored.some((r) => r.id === rows[0].id)).toBe(false);
  });
  it("rejects corrupt data without silently overwriting it and permits an explicit reset", () => {
    const s = storage();
    s.setItem(HISTORY_KEY, "broken-json");
    expect(() => saveLocalResult(result(), s)).toThrow(/left untouched/);
    expect(s.getItem(HISTORY_KEY)).toBe("broken-json");
    clearLocalHistory(s);
    expect(readLocalHistory(s).results).toEqual([]);
  });
  it("reports full or blocked storage and preserves the previous contents", () => {
    const s = storage();
    const r = result();
    saveLocalResult(r, s);
    expect(() =>
      saveLocalResult(result(), {
        ...s,
        setItem: () => {
          throw new Error("quota");
        },
      }),
    ).toThrow(/full or blocked/);
    expect(readLocalHistory(s).results).toEqual([r]);
    expect(() =>
      readLocalHistory({
        ...s,
        getItem: () => {
          throw new Error("denied");
        },
      }),
    ).toThrow(/unavailable/);
  });
  it("rejects an invalid result instead of creating a misleading history entry", () => {
    const s = storage();
    expect(() =>
      saveLocalResult({ ...result(), download_mbps: NaN }, s),
    ).toThrow();
    expect(readLocalHistory(s).results).toEqual([]);
  });
  it("restores stability samples and derived statistics independently of speed results", () => {
    const s = storage();
    const r = result();
    saveLocalResult(r, s);
    const measurements = Array.from({ length: 60 }, (_, i) => ({
      seconds: i + 1,
      latency: 10 + (i % 2),
      offline: false,
    }));
    const report = {
      ...summarizeStability(measurements, 60),
      id: randomUUID(),
      created_at: new Date().toISOString(),
    };
    saveLocalStability(report, s);
    expect(readLocalHistory(s).stability).toEqual([report]);
    deleteLocalResult(report.id, "stability", s);
    expect(readLocalHistory(s).stability).toEqual([]);
    expect(readLocalHistory(s).results).toEqual([r]);
  });
});
