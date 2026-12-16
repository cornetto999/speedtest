import { load } from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TestHome } from "@/components/speed-test/test-home";
import { Speedometer } from "@/components/speed-test/speedometer";
import { scoreMetrics, voiceCallScore } from "@/lib/scoring";
import { CLOUDFLARE_SERVER } from "@/lib/speed-test/servers";
import type { TestResult } from "@/types/speed-test";

const { useApp } = vi.hoisted(() => ({ useApp: vi.fn() }));
vi.mock("@/components/providers", () => ({ useApp }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const metrics = {
  download_mbps: 150,
  upload_mbps: 0.5,
  ping_ms: 30,
  jitter_ms: 5,
  packet_loss_percent: null,
  loaded_latency_ms: 55,
};
const result: TestResult = {
  ...metrics,
  ...scoreMetrics(metrics),
  id: "test",
  created_at: "2026-12-15T02:00:00Z",
  test_duration_ms: 12000,
  sample_count: 20,
  reliability: "standard",
  server_id: CLOUDFLARE_SERVER.id,
  connection_type: null,
  browser_name: null,
};

function renderTest(phase: "complete" | "upload" | "cancelled") {
  useApp.mockReturnValue({
    test: {
      phase,
      running: phase === "upload",
      metrics,
      samples: [],
      result: phase === "complete" ? result : null,
    },
    server: CLOUDFLARE_SERVER,
    servers: [CLOUDFLARE_SERVER],
    recentResults: [],
    saveStatus: "Result saved in this browser.",
  });
  return load(renderToStaticMarkup(<TestHome />));
}

describe("speed test result layout", () => {
  it("renders identical gauge markup across small differences in trigonometric precision", () => {
    const renderGauge = () =>
      renderToStaticMarkup(<Speedometer phase="idle" />);
    const server = renderGauge();
    const { sin, cos } = Math;
    const sine = vi
      .spyOn(Math, "sin")
      .mockImplementation((r) => sin(r) + Number.EPSILON);
    const cosine = vi
      .spyOn(Math, "cos")
      .mockImplementation((r) => cos(r) - Number.EPSILON);
    try {
      expect(renderGauge()).toBe(server);
    } finally {
      sine.mockRestore();
      cosine.mockRestore();
    }
  });

  it("shows the four scores with bandwidth and puts outage reports below the save notice", () => {
    const $ = renderTest("complete");
    const rows = $(".completed-results .activity-item");
    expect(
      rows
        .find("dt")
        .toArray()
        .map((el) => $(el).text()),
    ).toEqual(["Browsing", "Gaming", "Streaming", "Voice calls"]);
    expect(
      rows
        .find("strong")
        .toArray()
        .map((el) => $(el).text()),
    ).toEqual(
      [
        result.browsing_score,
        result.gaming_score,
        result.streaming_score,
        voiceCallScore(result, result.sample_count),
      ].map((score) => `${score}/100`),
    );
    expect(rows.find(".rating")).toHaveLength(4);
    expect($(".notice + .outage-panel h2").text()).toBe("Top outages");
  });
  it("keeps incomplete results unrated and pauses outage requests during a test", () => {
    const $ = renderTest("upload");
    expect($(".activity-ratings, .outage-panel, .notice")).toHaveLength(0);
    expect($("#isp-location, #test-server").filter("[disabled]")).toHaveLength(
      2,
    );
    expect(renderTest("cancelled")(".activity-ratings")).toHaveLength(0);
  });
});
