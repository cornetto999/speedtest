"use client";
import { useState } from "react";
import { Play, Square, Activity } from "lucide-react";
import type { StabilityReport } from "@/types/speed-test";
import { StabilityHistory } from "@/components/stability-history";
import { useApp } from "@/components/providers";
import { useStabilityTest } from "@/hooks/use-stability-test";
import { summarizeStability } from "@/lib/scoring";
import { saveLocalStability } from "@/lib/history/local";
import { api, formatMetric } from "@/lib/utils";
import { PageHeading, Notice } from "@/components/ui/shared";
import { Button } from "@/components/ui/button";
import { LazyChart } from "@/components/charts/lazy-chart";
export default function Stability() {
  const { server, user } = useApp();
  const [duration, setDuration] = useState(60);
  const [saved, setSaved] = useState("");
  const [cloudHistory, setCloudHistory] = useState(false);
  const completed = (report: StabilityReport) => {
    let localMessage: string;
    try {
      localMessage = saveLocalStability({
        ...report,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      })
        ? "Stability report saved in this browser."
        : "Browser history saving is turned off in Settings.";
    } catch (e) {
      localMessage = `Report not saved locally: ${(e as Error).message}`;
    }
    setSaved(localMessage);
    if (!user) return;
    api("/api/stability", { method: "POST", body: JSON.stringify(report) })
      .then(() => setSaved(`${localMessage} Also saved to your cloud history.`))
      .catch((e) =>
        setSaved(`${localMessage} Cloud save failed: ${e.message}`),
      );
  };
  const monitor = useStabilityTest(server.endpoint, completed);
  const summary =
    monitor.report ?? summarizeStability(monitor.samples, duration);
  return (
    <>
      <PageHeading
        eyebrow="NETWORK STABILITY"
        title="Consistency makes the difference."
        description="Watch how your connection responds, one moment at a time."
      />
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Latency over time</h2>
            <p>
              HTTP round-trip timing to {server.name} · one request per second
            </p>
          </div>
          <div className="stability-controls">
            <select
              aria-label="Monitor duration"
              value={duration}
              disabled={monitor.running}
              onChange={(e) => setDuration(Number(e.target.value))}
            >
              <option value={60}>1 minute</option>
              <option value={180}>3 minutes</option>
              <option value={300}>5 minutes</option>
            </select>
            <Button
              onClick={
                monitor.running
                  ? monitor.cancel
                  : () => {
                      setSaved("");
                      monitor.start(duration);
                    }
              }
              variant={monitor.running ? "outline" : "default"}
            >
              {monitor.running ? <Square /> : <Play />}
              {monitor.running ? "Stop monitor" : "Start monitor"}
            </Button>
          </div>
        </div>
        <div
          className="panel-body"
          style={{ display: "flex", alignItems: "center", gap: 16 }}
        >
          <strong className="timer">
            {Math.floor(monitor.elapsed / 60)}:
            {String(Math.floor(monitor.elapsed % 60)).padStart(2, "0")}
          </strong>
          <span className="pill teal">
            {monitor.running
              ? "Monitoring live"
              : monitor.report
                ? "Session complete"
                : "Ready to monitor"}
          </span>
        </div>
        {monitor.samples.length ? (
          <LazyChart
            data={monitor.samples.map((s) => ({ ...s }))}
            series={[
              {
                key: "latency",
                label: "HTTP round trip",
                color: "var(--cyan)",
              },
            ]}
            unit="ms"
          />
        ) : (
          <div className="chart-empty">
            <Activity size={28} className="text-cyan" />
            <p>A steady connection starts with a closer look.</p>
            <span>Start monitoring to see real latency samples.</span>
          </div>
        )}
        <div className="progress-track">
          <div style={{ width: `${(monitor.elapsed / duration) * 100}%` }} />
        </div>
      </section>
      {monitor.error && <Notice error>{monitor.error}</Notice>}
      {saved && <Notice>{saved}</Notice>}
      <div className="metric-grid">
        {[
          ["Average latency", summary.average_latency_ms, "ms"],
          ["Minimum latency", summary.min_latency_ms, "ms"],
          ["Maximum latency", summary.max_latency_ms, "ms"],
          ["Jitter", summary.jitter_ms, "ms"],
          [
            "Failed requests",
            monitor.samples.length ? summary.failed_requests : null,
            "requests",
          ],
          [
            "Interruption episodes",
            monitor.samples.length ? summary.interruptions : null,
            "episodes",
          ],
          [
            "Consistency score",
            monitor.samples.length ? summary.stability_score : null,
            "/100",
          ],
          ["Samples collected", monitor.samples.length || null, "samples"],
        ].map(([label, value, unit]) => (
          <div className="panel metric" key={String(label)}>
            <div className="metric-label">{label}</div>
            <div className="metric-value">
              <strong>{formatMetric(value as number | null)}</strong>
              <span>{unit}</span>
            </div>
          </div>
        ))}
      </div>
      {monitor.report && (
        <section className="panel">
          <div className="panel-head">
            <h2>
              {summary.failed_requests
                ? "Some requests did not complete."
                : (summary.jitter_ms ?? 100) <= 15
                  ? "Response times held steady."
                  : "Response times varied during this session."}
            </h2>
          </div>
          <div className="panel-body">
            <p style={{ fontSize: 14 }}>
              We recorded {monitor.samples.length} probes over {duration}{" "}
              seconds. {summary.failed_requests} failed to complete;{" "}
              {summary.interruptions} interruption episodes were observed.{" "}
              {summary.failed_requests
                ? "Failures may be caused by connectivity, endpoint availability, or browser restrictions. Compare another session before drawing conclusions."
                : "Compare these results at different times of day to spot recurring changes."}
            </p>
          </div>
        </section>
      )}
      <Notice>
        HTTP round-trip time includes browser and server overhead; it is not
        ICMP ping. Failed requests are not a packet-loss measurement. Keep this
        tab visible; hiding it stops the monitor to avoid misleading timing.
      </Notice>
      {!monitor.running && (
        <>
          {user && (
            <div className="section-gap">
              <label>
                History location{" "}
                <select
                  aria-label="Stability history location"
                  value={cloudHistory ? "cloud" : "local"}
                  onChange={(e) => setCloudHistory(e.target.value === "cloud")}
                >
                  <option value="local">This browser</option>
                  <option value="cloud">Cloud account</option>
                </select>
              </label>
            </div>
          )}
          <StabilityHistory
            key={cloudHistory ? "cloud" : "local"}
            revision={saved}
            cloud={cloudHistory}
          />
        </>
      )}
    </>
  );
}
