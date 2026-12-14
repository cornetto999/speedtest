import { z } from "zod";
import { resultSchema, stabilitySchema } from "@/lib/validation";
import { summarizeStability } from "@/lib/scoring";
import type { TestResult, StabilityReport } from "@/types/speed-test";
import { comparisonSchema, type ISPComparison } from "@/lib/directory/schema";
export const HISTORY_KEY = "signalpulse-history-v1";
export const MAX_LOCAL_TESTS = 500;
export const MAX_LOCAL_STABILITY = 50;
export const MAX_LOCAL_COMPARISONS = 100;
const changed = "signalpulse-history-changed";
const score = z.number().int().min(0).max(100);
const localResultSchema = resultSchema.extend({
  server_id: z.uuid().nullable(),
  created_at: z.iso.datetime(),
  network_health_score: score,
  gaming_score: score,
  video_call_score: score,
  streaming_score: score,
  browsing_score: score,
  reliability: z.enum(["limited", "standard"]),
});
const savedStabilitySchema = stabilitySchema.safeExtend({
  id: z.uuid(),
  created_at: z.iso.datetime(),
});
const historySchema = z.object({
  version: z.literal(1),
  enabled: z.boolean(),
  results: z.array(localResultSchema).max(MAX_LOCAL_TESTS),
  stability: z.array(savedStabilitySchema).max(MAX_LOCAL_STABILITY),
  comparisons: z.array(comparisonSchema).max(MAX_LOCAL_COMPARISONS).default([]),
});
export type SavedStability = StabilityReport & {
  id: string;
  created_at: string;
};
export interface LocalHistory {
  version: 1;
  enabled: boolean;
  results: TestResult[];
  stability: SavedStability[];
  comparisons: ISPComparison[];
}
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const empty = (): LocalHistory => ({
  version: 1,
  enabled: true,
  results: [],
  stability: [],
  comparisons: [],
});
export function readLocalHistory(storage: StorageLike): LocalHistory {
  let raw: string | null;
  try {
    raw = storage.getItem(HISTORY_KEY);
  } catch {
    throw new Error(
      "Browser storage is unavailable. Allow site storage to save history on this device.",
    );
  }
  if (raw === null) return empty();
  try {
    const parsed = historySchema.parse(JSON.parse(raw));
    return {
      ...parsed,
      results: parsed.results.sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      ),
      stability: parsed.stability
        .map((r) => ({
          ...r,
          ...summarizeStability(r.measurements, r.duration_seconds),
        }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
  } catch {
    throw new Error(
      "Saved browser history could not be read. The existing data was left untouched. Clear browser history in Settings to reset it.",
    );
  }
}
function browserStorage(): StorageLike {
  try {
    return window.localStorage;
  } catch {
    throw new Error(
      "Browser storage is unavailable. Allow site storage to save history on this device.",
    );
  }
}
function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changed));
}
function write(history: LocalHistory, storage: StorageLike) {
  try {
    storage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    throw new Error(
      "History could not be saved because browser storage is full or blocked. Export or delete older results and try again.",
    );
  }
  notify();
}
export function saveLocalResult(
  result: TestResult,
  storage: StorageLike = browserStorage(),
): boolean {
  const history = readLocalHistory(storage);
  if (!history.enabled) return false;
  const valid = localResultSchema.parse(result);
  history.results = [valid, ...history.results.filter((r) => r.id !== valid.id)]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_LOCAL_TESTS);
  write(history, storage);
  return true;
}
export function saveLocalStability(
  report: SavedStability,
  storage: StorageLike = browserStorage(),
): boolean {
  const history = readLocalHistory(storage);
  if (!history.enabled) return false;
  const valid = savedStabilitySchema.parse(report);
  history.stability = [
    {
      ...valid,
      ...summarizeStability(valid.measurements, valid.duration_seconds),
    },
    ...history.stability.filter((r) => r.id !== valid.id),
  ]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_LOCAL_STABILITY);
  write(history, storage);
  return true;
}
export function deleteLocalResult(
  id: string,
  kind: "results" | "stability" | "comparisons" = "results",
  storage: StorageLike = browserStorage(),
) {
  const history = readLocalHistory(storage);
  if (kind === "results")
    history.results = history.results.filter((r) => r.id !== id);
  else if (kind === "stability")
    history.stability = history.stability.filter((r) => r.id !== id);
  else history.comparisons = history.comparisons.filter((r) => r.id !== id);
  write(history, storage);
}
export function saveLocalComparison(
  result: ISPComparison,
  storage: StorageLike = browserStorage(),
) {
  const history = readLocalHistory(storage);
  if (!history.enabled) return false;
  const valid = comparisonSchema.parse(result);
  history.comparisons = [
    valid,
    ...history.comparisons.filter((r) => r.id !== valid.id),
  ]
    .sort((a, b) => b.tested_at.localeCompare(a.tested_at))
    .slice(0, MAX_LOCAL_COMPARISONS);
  write(history, storage);
  return true;
}
export function setLocalHistoryEnabled(
  enabled: boolean,
  storage: StorageLike = browserStorage(),
) {
  const history = readLocalHistory(storage);
  write({ ...history, enabled }, storage);
}
export function clearLocalHistory(storage: StorageLike = browserStorage()) {
  // A corrupt store can still be reset. Preserve a valid save preference.
  let enabled = true;
  try {
    enabled = readLocalHistory(storage).enabled;
  } catch {
    /* Explicit reset requested. */
  }
  write({ ...empty(), enabled }, storage);
}
export interface HistorySnapshot {
  history: LocalHistory;
  ready: boolean;
  error: string | null;
}
export const serverHistorySnapshot: HistorySnapshot = {
  history: empty(),
  ready: false,
  error: null,
};
let lastRaw: string | null | undefined;
let cached: HistorySnapshot = serverHistorySnapshot;
const unavailable: HistorySnapshot = {
  history: empty(),
  ready: true,
  error:
    "Browser storage is unavailable. Results cannot be saved on this device.",
};
export function getHistorySnapshot(): HistorySnapshot {
  if (typeof window === "undefined") return serverHistorySnapshot;
  let storage: StorageLike, raw: string | null;
  try {
    storage = browserStorage();
    raw = storage.getItem(HISTORY_KEY);
  } catch {
    lastRaw = undefined;
    return unavailable;
  }
  if (raw === lastRaw && cached.ready) return cached;
  lastRaw = raw;
  try {
    cached = { history: readLocalHistory(storage), ready: true, error: null };
  } catch (e) {
    cached = { history: empty(), ready: true, error: (e as Error).message };
  }
  return cached;
}
export function subscribeHistory(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === HISTORY_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changed, callback);
  };
}
