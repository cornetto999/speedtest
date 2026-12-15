import type {
  Metrics,
  Rating,
  Scores,
  StabilitySample,
  StabilityReport,
} from "@/types/speed-test";
export const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
export function jitter(values: number[]): number | null {
  return values.length < 2
    ? null
    : average(values.slice(1).map((v, i) => Math.abs(v - values[i])));
}
// Piecewise transparent thresholds; never infer packet loss from HTTP failures.
export function descending(value: number, thresholds: number[]): number {
  return [100, 85, 65, 40, 15][thresholds.findIndex((t) => value <= t)] ?? 15;
}
export function ascending(value: number, thresholds: number[]): number {
  return [15, 40, 65, 85][thresholds.findIndex((t) => value < t)] ?? 100;
}
function latencyScores(m: Metrics) {
  const ping = descending(m.ping_ms, [20, 50, 100, 200]);
  const variation = descending(m.jitter_ms, [5, 15, 30, 60]);
  const load =
    m.loaded_latency_ms === null
      ? null
      : descending(
          Math.max(0, m.loaded_latency_ms - m.ping_ms),
          [10, 30, 75, 150],
        );
  const loss =
    m.packet_loss_percent === null
      ? null
      : descending(m.packet_loss_percent, [0, 0.5, 1, 3]);
  return { ping, variation, load, loss };
}

function weightedScore(sampleCount: number, items: [number | null, number][]) {
  const measured = items.filter((v): v is [number, number] => v[0] !== null);
  const value =
    measured.reduce((sum, [v, w]) => sum + v * w, 0) /
    measured.reduce((sum, [, w]) => sum + w, 0);
  return Math.round(Math.min(value, sampleCount < 10 ? 75 : 100));
}

// Derived from the original measurements so saved tests need no schema change.
export function voiceCallScore(m: Metrics, sampleCount: number) {
  const { ping, variation, load, loss } = latencyScores(m);
  const bandwidth = Math.min(m.download_mbps, m.upload_mbps);
  const capacity = ascending(bandwidth, [0.064, 0.1, 0.2, 0.5]);
  const score = weightedScore(sampleCount, [
    [ping, 30],
    [variation, 30],
    [load, 15],
    [loss, 15],
    [capacity, 10],
  ]);
  return Math.min(score, capacity);
}

export function scoreMetrics(m: Metrics, sampleCount = 20): Scores {
  const down = ascending(m.download_mbps, [5, 15, 25, 100]);
  const up = ascending(m.upload_mbps, [1, 3, 10, 25]);
  const { ping, variation, load, loss } = latencyScores(m);
  const weighted = (items: [number | null, number][]) =>
    weightedScore(sampleCount, items);
  return {
    network_health_score: weighted([
      [down, 20],
      [up, 15],
      [ping, 25],
      [variation, 20],
      [load, 10],
      [loss, 10],
    ]),
    gaming_score: weighted([
      [ping, 40],
      [variation, 30],
      [load, 15],
      [loss, 15],
    ]),
    video_call_score: weighted([
      [up, 30],
      [down, 10],
      [ping, 25],
      [variation, 20],
      [load, 10],
      [loss, 5],
    ]),
    streaming_score: weighted([
      [down, 75],
      [variation, 15],
      [loss, 10],
    ]),
    browsing_score: weighted([
      [down, 30],
      [ping, 50],
      [variation, 20],
    ]),
  };
}
export const rating = (score: number): Rating =>
  score >= 85
    ? "Excellent"
    : score >= 65
      ? "Good"
      : score >= 40
        ? "Fair"
        : "Poor";
export function summarizeStability(
  samples: StabilitySample[],
  duration: number,
): StabilityReport {
  const latencies = samples.flatMap((s) =>
    s.latency === null ? [] : [s.latency],
  );
  // Do not bridge failed requests when calculating successive-sample jitter.
  const diffs = samples
    .slice(1)
    .flatMap((s, i) =>
      s.latency !== null && samples[i].latency !== null
        ? [Math.abs(s.latency - samples[i].latency!)]
        : [],
    );
  const failed = samples.length - latencies.length;
  const j = average(diffs);
  return {
    duration_seconds: duration,
    average_latency_ms: average(latencies),
    min_latency_ms: latencies.length ? Math.min(...latencies) : null,
    max_latency_ms: latencies.length ? Math.max(...latencies) : null,
    jitter_ms: j,
    failed_requests: failed,
    interruptions: samples.filter(
      (s, i) =>
        (s.offline || s.latency === null) &&
        (i === 0 ||
          (!samples[i - 1].offline && samples[i - 1].latency !== null)),
    ).length,
    stability_score:
      latencies.length < 2
        ? 0
        : Math.max(
            0,
            Math.round(
              (1 - failed / samples.length) *
                descending(j ?? 0, [5, 15, 30, 60]),
            ),
          ),
    measurements: samples,
  };
}
