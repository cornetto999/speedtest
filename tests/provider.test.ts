import { beforeEach, expect, it, vi } from "vitest";
const { instances } = vi.hoisted(() => ({
  instances: [] as Record<string, unknown>[],
}));
vi.mock("@cloudflare/speedtest", () => ({
  default: class {
    onResultsChange = () => {};
    onPhaseChange = () => {};
    onFinish = () => {};
    onError = () => {};
    pause = vi.fn();
    play = vi.fn();
    results = {
      raw: {},
      getDownloadBandwidth: () => 125e6,
      getUploadBandwidth: () => 25e6,
      getUnloadedLatencyPoints: () => [10, 20, 15],
      getDownLoadedLatency: () => 30,
      getUpLoadedLatency: () => 40,
      getDownloadBandwidthPoints: () => [],
      getUploadBandwidthPoints: () => [],
      getTotalDurationMs: () => 10000,
    };
    constructor(public config: unknown) {
      instances.push(this as unknown as Record<string, unknown>);
    }
  },
}));
import { CloudflareProvider } from "@/lib/speed-test/cloudflare";
beforeEach(() => {
  instances.length = 0;
});
it("uses explicit start, disables logging, and converts bps to Mbps", () => {
  const callbacks = {
    onUpdate: vi.fn(),
    onComplete: vi.fn(),
    onError: vi.fn(),
  };
  const provider = new CloudflareProvider(
    "https://speed.cloudflare.com",
    callbacks,
  );
  const instance = instances[0];
  expect(instance.config).toMatchObject({
    autoStart: false,
    logAimApiUrl: null,
    logMeasurementApiUrl: null,
  });
  provider.start();
  expect(instance.play).toHaveBeenCalledOnce();
  (instance.onFinish as (r: unknown) => void)(instance.results);
  expect(callbacks.onComplete).toHaveBeenCalledWith(
    expect.objectContaining({
      metrics: {
        download_mbps: 125,
        upload_mbps: 25,
        ping_ms: 15,
        jitter_ms: 7.5,
        loaded_latency_ms: 40,
        packet_loss_percent: null,
      },
    }),
  );
});
it("detaches callbacks and pauses when cancelled", () => {
  const callbacks = {
    onUpdate: vi.fn(),
    onComplete: vi.fn(),
    onError: vi.fn(),
  };
  const provider = new CloudflareProvider(
    "https://speed.cloudflare.com",
    callbacks,
  );
  provider.start();
  provider.dispose();
  provider.dispose();
  const i = instances[0];
  (i.onFinish as (r: unknown) => void)(i.results);
  expect(i.pause).toHaveBeenCalledOnce();
  expect(callbacks.onComplete).not.toHaveBeenCalled();
});
it("rejects incomplete results and never reports successful completion", () => {
  const callbacks = {
    onUpdate: vi.fn(),
    onComplete: vi.fn(),
    onError: vi.fn(),
  };
  new CloudflareProvider("https://speed.cloudflare.com", callbacks);
  const i = instances[0];
  (i.results as Record<string, unknown>).getUploadBandwidth = () => undefined;
  (i.onFinish as (r: unknown) => void)(i.results);
  expect(callbacks.onError).toHaveBeenCalledOnce();
  expect(callbacks.onComplete).not.toHaveBeenCalled();
});
it("stops the provider on an engine error", () => {
  const callbacks = {
    onUpdate: vi.fn(),
    onComplete: vi.fn(),
    onError: vi.fn(),
  };
  new CloudflareProvider("https://speed.cloudflare.com", callbacks);
  const i = instances[0];
  (i.onError as (s: string) => void)("network unavailable");
  expect(i.pause).toHaveBeenCalledOnce();
  expect(callbacks.onError).toHaveBeenCalledOnce();
});
