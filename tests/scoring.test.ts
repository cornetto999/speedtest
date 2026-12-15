import { describe, expect, it } from "vitest";
import {
  jitter,
  scoreMetrics,
  voiceCallScore,
  summarizeStability,
  rating,
} from "@/lib/scoring";
import { diagnose } from "@/lib/diagnostics";
import { csvCell } from "@/lib/utils";
import { resultSchema, stabilitySchema } from "@/lib/validation";
import { acquireMeasurement } from "@/lib/network/lock";
const good = {
  download_mbps: 200,
  upload_mbps: 50,
  ping_ms: 10,
  jitter_ms: 2,
  loaded_latency_ms: 15,
  packet_loss_percent: null,
};
describe("honest measurement interpretation", () => {
  it("rates voice independently of video bandwidth and caps limited samples", () => {
    const voiceOnly = {
      ...good,
      upload_mbps: 0.6,
      download_mbps: 1,
      loaded_latency_ms: null,
    };
    expect(voiceCallScore(voiceOnly, 20)).toBe(100);
    expect(scoreMetrics(voiceOnly).video_call_score).toBeLessThan(85);
    expect(voiceCallScore(voiceOnly, 4)).toBe(75);
    expect(rating(voiceCallScore({ ...good, upload_mbps: 0.03 }, 20))).toBe(
      "Poor",
    );
    expect(
      rating(
        voiceCallScore(
          { ...good, ping_ms: 300, jitter_ms: 80, loaded_latency_ms: 800 },
          20,
        ),
      ),
    ).toBe("Poor");
  });
  it("computes mean absolute successive jitter and requires two observations", () => {
    expect(jitter([10, 20, 15])).toBe(7.5);
    expect(jitter([10])).toBeNull();
  });
  it("does not let high download conceal latency and jitter problems", () => {
    const scores = scoreMetrics({
      ...good,
      download_mbps: 2000,
      ping_ms: 250,
      jitter_ms: 80,
      loaded_latency_ms: 600,
    });
    expect(scores.network_health_score).toBeLessThan(65);
    expect(scores.gaming_score).toBeLessThan(40);
  });
  it("caps confidence with few samples and normalizes unavailable fields", () => {
    expect(scoreMetrics(good, 5).network_health_score).toBe(75);
    expect(
      scoreMetrics({ ...good, loaded_latency_ms: null }).network_health_score,
    ).toBe(100);
    expect(
      scoreMetrics({ ...good, packet_loss_percent: 10 }).network_health_score,
    ).toBeLessThan(100);
  });
  it("does not bridge missing samples when computing stability jitter", () => {
    const report = summarizeStability(
      [
        { seconds: 1, latency: 10, offline: false },
        { seconds: 2, latency: null, offline: true },
        { seconds: 3, latency: 80, offline: false },
        { seconds: 4, latency: 82, offline: false },
      ],
      60,
    );
    expect(report.jitter_ms).toBe(2);
    expect(report.failed_requests).toBe(1);
    expect(report.interruptions).toBe(1);
    expect(report.stability_score).toBe(75);
  });
  it("does not invent stats when every probe fails", () => {
    const report = summarizeStability(
      [
        { seconds: 1, latency: null, offline: false },
        { seconds: 2, latency: null, offline: false },
      ],
      60,
    );
    expect(report.average_latency_ms).toBeNull();
    expect(report.jitter_ms).toBeNull();
    expect(report.stability_score).toBe(0);
  });
  it("explains congestion without claiming a device defect", () => {
    expect(
      diagnose({ ...good, loaded_latency_ms: 100 }).some((d) =>
        d.title.includes("load"),
      ),
    ).toBe(true);
    expect(rating(85)).toBe("Excellent");
    expect(rating(64)).toBe("Fair");
  });
  it("neutralizes formula injection in CSV exports", () => {
    expect(csvCell("=1+1")).toBe('"\'=1+1"');
    expect(csvCell('a"b')).toBe('"a""b"');
  });
  it("rejects nonfinite, implausible, or unsupported measurements", () => {
    expect(
      resultSchema.safeParse({ ...good, download_mbps: Infinity }).success,
    ).toBe(false);
    expect(
      stabilitySchema.safeParse({
        duration_seconds: 60,
        measurements: [
          { seconds: 1, latency: 1, offline: false },
          { seconds: 2, latency: 1, offline: false },
        ],
      }).success,
    ).toBe(false);
  });
  it("allows one network measurement at a time and releases idempotently", () => {
    const release = acquireMeasurement();
    expect(release).not.toBeNull();
    expect(acquireMeasurement()).toBeNull();
    release!();
    const second = acquireMeasurement();
    release!();
    expect(acquireMeasurement()).toBeNull();
    second!();
  });
});
