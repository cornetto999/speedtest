import SpeedTest, { type Results } from "@cloudflare/speedtest";
import type { Metrics, TestPhase } from "@/types/speed-test";
import { average, jitter } from "@/lib/scoring";
import type { ProviderCallbacks, SpeedTestProvider } from "./provider";
const finite = (n: number | null | undefined) =>
  n != null && Number.isFinite(n) && n >= 0 ? n : undefined;
export function readMetrics(results: Results): Partial<Metrics> {
  const points = results
    .getUnloadedLatencyPoints()
    .filter((n) => finite(n) !== undefined);
  const loaded = [
    results.getDownLoadedLatency(),
    results.getUpLoadedLatency(),
  ].flatMap((n) => (finite(n) === undefined ? [] : [n!]));
  const download = finite(results.getDownloadBandwidth());
  const upload = finite(results.getUploadBandwidth());
  return {
    download_mbps: download === undefined ? undefined : download / 1e6,
    upload_mbps: upload === undefined ? undefined : upload / 1e6,
    ping_ms: average(points) ?? undefined,
    jitter_ms: jitter(points) ?? undefined,
    loaded_latency_ms: loaded.length ? Math.max(...loaded) : null,
    packet_loss_percent: null,
  };
}
export class CloudflareProvider implements SpeedTestProvider {
  private engine: SpeedTest;
  private disposed = false;
  private started = 0;
  private phase: TestPhase = "latency";
  private peak = 0;
  constructor(
    endpoint: string,
    private callbacks: ProviderCallbacks,
  ) {
    this.engine = new SpeedTest({
      autoStart: false,
      measurementTargets: [endpoint],
      logAimApiUrl: null,
      logMeasurementApiUrl: null,
      abortRequestDuration: 15000,
      abortTestDuration: 120000,
      measurements: [
        { type: "latency", numPackets: 20 },
        { type: "download", bytes: 1e5, count: 3 },
        { type: "download", bytes: 1e6, count: 4 },
        { type: "download", bytes: 1e7, count: 3 },
        { type: "download", bytes: 2.5e7, count: 2 },
        { type: "upload", bytes: 1e5, count: 3 },
        { type: "upload", bytes: 1e6, count: 4 },
        { type: "upload", bytes: 1e7, count: 3 },
        { type: "upload", bytes: 2.5e7, count: 2 },
      ],
    });
    this.engine.onPhaseChange = ({ measurement }) => {
      if (measurement.type !== "packetLoss") this.phase = measurement.type;
      this.update();
    };
    this.engine.onResultsChange = () => this.update();
    this.engine.onError = (message) => {
      if (!this.disposed) {
        this.dispose();
        callbacks.onError(
          `The measurement could not finish: ${message}. Check your connection and retry.`,
        );
      }
    };
    this.engine.onFinish = (results) => {
      if (this.disposed) return;
      const m = readMetrics(results);
      if (
        results.raw.error ||
        m.download_mbps === undefined ||
        m.upload_mbps === undefined ||
        m.ping_ms === undefined ||
        m.jitter_ms === undefined
      ) {
        this.dispose();
        callbacks.onError(
          "The engine did not return a complete set of valid measurements. No result was saved. Please retry.",
        );
        return;
      }
      const duration =
        results.getTotalDurationMs() ?? performance.now() - this.started;
      const sampleCount = results.getUnloadedLatencyPoints().length;
      this.dispose();
      callbacks.onComplete({ metrics: m as Metrics, sampleCount, duration });
    };
  }
  private update() {
    if (this.disposed) return;
    const metrics = readMetrics(this.engine.results);
    const download = this.engine.results
      .getDownloadBandwidthPoints()
      .at(-1)?.bps;
    const upload = this.engine.results.getUploadBandwidthPoints().at(-1)?.bps;
    if (this.phase === "download" && finite(download) !== undefined)
      this.peak = Math.max(this.peak, download! / 1e6);
    this.callbacks.onUpdate({
      phase: this.phase,
      metrics,
      peak: this.peak,
      sample: {
        seconds: Math.round((performance.now() - this.started) / 100) / 10,
        download:
          this.phase === "download" && finite(download) !== undefined
            ? download! / 1e6
            : null,
        upload:
          this.phase === "upload" && finite(upload) !== undefined
            ? upload! / 1e6
            : null,
        latency: this.engine.results.getUnloadedLatencyPoints().at(-1) ?? null,
      },
    });
  }
  start() {
    if (!this.disposed) {
      this.started = performance.now();
      this.engine.play();
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.engine.onResultsChange = () => {};
    this.engine.onPhaseChange = () => {};
    this.engine.onFinish = () => {};
    this.engine.onError = () => {};
    this.engine.pause();
  }
}
