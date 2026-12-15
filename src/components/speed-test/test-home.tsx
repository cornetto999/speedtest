"use client";
import Link from "next/link";
import {
  Activity,
  Play,
  Square,
  RotateCcw,
  ChevronRight,
  Sparkles,
  History,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { PageHeading, Notice } from "@/components/ui/shared";
import { Speedometer } from "./speedometer";
import { MetricCards } from "./metric-cards";
import { ActivityRatings } from "./activity-ratings";
import { TestContext } from "./test-context";
import { TopOutages } from "./top-outages";
import { HealthCard } from "@/components/intelligence/health-card";
import { NetworkPanel } from "@/components/network-info";
import { LazyChart } from "@/components/charts/lazy-chart";
import { formatMetric } from "@/lib/utils";
import { rating } from "@/lib/scoring";
import { diagnose } from "@/lib/diagnostics";
export function TestHome() {
  const { test, servers, serversLoading, recentResults, saveStatus } = useApp();
  const phases = ["initializing", "latency", "download", "upload", "complete"];
  const phaseIndex = phases.indexOf(test.phase);
  const result = test.result;
  const completed = test.phase === "complete" && result !== null;
  const value =
    test.phase === "upload"
      ? test.metrics.upload_mbps
      : test.metrics.download_mbps;
  const insight = result ? diagnose(result)[0] : null;
  return (
    <div className="speedtest-page">
      <PageHeading
        title="Understand your connection."
        description="Go beyond the numbers. Discover what your internet can do."
      >
        <Button variant="outline" size="sm" asChild>
          <Link href="/history">
            <History />
            Test history
          </Link>
        </Button>
      </PageHeading>
      <div className="dashboard-grid">
        <section
          className={`panel test-panel${test.phase === "upload" ? " is-uploading" : ""}`}
        >
          <div className="panel-head">
            <span className="pill teal">
              <Activity size={12} />
              {test.running
                ? "TEST IN PROGRESS"
                : result
                  ? "MEASUREMENT COMPLETE"
                  : "LIVE SPEED TEST"}
            </span>
            <span className="engine-label">
              <ShieldCheck size={12} />
              Powered by Cloudflare
            </span>
          </div>
          <div className="test-intro">
            <h2>
              {test.running
                ? "Getting to know your connection"
                : result
                  ? "Your connection, measured."
                  : "How’s your internet today?"}
            </h2>
            <p>
              {test.running
                ? `${test.elapsed}s elapsed · keep this tab open`
                : result
                  ? `${(result.test_duration_ms / 1000).toFixed(1)} seconds · ${new Date(result.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : "One test. A clearer picture of your network."}
            </p>
          </div>
          {completed && result ? (
            <section
              className="completed-results"
              aria-label="Completed speed test results"
            >
              <MetricCards metrics={result} variant="bandwidth" />
              <ActivityRatings result={result} />
            </section>
          ) : (
            <Speedometer value={value} phase={test.phase} />
          )}
          <div className="test-action">
            <Button
              className="start-button"
              variant={test.running ? "outline" : "default"}
              onClick={test.running ? test.cancel : test.start}
              disabled={!test.running && (serversLoading || !servers.length)}
            >
              {test.running ? (
                <Square size={15} />
              ) : test.phase === "idle" ? (
                <Play size={15} fill="currentColor" />
              ) : (
                <RotateCcw size={15} />
              )}
              {test.running
                ? "Cancel test"
                : test.phase === "idle"
                  ? "Start speed test"
                  : "Test again"}
            </Button>
            <span className="test-subtext">
              {test.running
                ? `Peak download ${formatMetric(test.peak || undefined)} Mbps · measuring real transfers`
                : "Uses up to ~170 MB · connects directly to the test network"}
            </span>
          </div>
          <div className="test-steps">
            {["Connect", "Ping", "Download", "Upload", "Results"].map(
              (p, i) => (
                <span
                  className={`test-step ${i <= phaseIndex ? "is-active" : ""}`}
                  key={p}
                >
                  <span className="step-circle">
                    {i < phaseIndex ? "✓" : i + 1}
                  </span>
                  {p}
                </span>
              ),
            )}
          </div>
          <TestContext />
          {test.running && (
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Test phase"
              aria-valuenow={Math.max(1, phaseIndex + 1)}
              aria-valuemin={0}
              aria-valuemax={5}
            >
              <div
                style={{ width: `${Math.max(10, (phaseIndex + 1) * 20)}%` }}
              />
            </div>
          )}
        </section>
        <div className="sidebar-stack">
          <HealthCard result={result} />
          <NetworkPanel />
        </div>
      </div>
      {test.error && <Notice error>{test.error}</Notice>}
      {test.phase === "complete" && saveStatus && <Notice>{saveStatus}</Notice>}
      {completed && <TopOutages />}
      <MetricCards
        metrics={test.metrics}
        variant={completed ? "latency" : "all"}
      />
      {!completed && !test.running && <TopOutages />}
      <div className="lower-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Connection performance</h2>
              <p>
                {test.samples.length
                  ? "Live bandwidth samples · seconds elapsed"
                  : "Your bandwidth, as it happens"}
              </p>
            </div>
            <div className="legend">
              <span>
                <i />
                Download
              </span>
              <span>
                <i className="purple" />
                Upload
              </span>
            </div>
          </div>
          {test.samples.some(
            (s) => s.download !== null || s.upload !== null,
          ) ? (
            <LazyChart
              data={test.samples.map((s) => ({ ...s }))}
              series={[
                { key: "download", label: "Download", color: "var(--cyan)" },
                { key: "upload", label: "Upload", color: "var(--purple)" },
              ]}
            />
          ) : (
            <div className="chart-empty">
              <Activity size={26} className="text-muted" />
              <p>A little data goes a long way.</p>
              <span>Start a test to see your connection in real time.</span>
            </div>
          )}
        </section>
        <section className="panel insight-card">
          <div className="insight-icon">
            <Sparkles size={19} />
            <h2>Signal insights</h2>
          </div>
          <h3>{insight?.title ?? "There’s more to speed than Mbps."}</h3>
          <p>
            {insight?.detail ??
              "A fast download is only part of the story. Latency, jitter, and consistency shape how your connection actually feels."}
          </p>
          <Link href="/intelligence">
            {insight
              ? "See your full analysis"
              : "Meet your network intelligence"}
            <ChevronRight size={14} />
          </Link>
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="panel-head">
          <div>
            <h2>Recent tests</h2>
            <p>Saved in this browser</p>
          </div>
          <Link href="/history" className="text-cyan" style={{ fontSize: 12 }}>
            View history
          </Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Download</th>
                <th>Upload</th>
                <th>Ping</th>
                <th>Network health</th>
              </tr>
            </thead>
            <tbody>
              {recentResults.slice(0, 3).map((r) => (
                <tr key={r.id}>
                  <td>
                    {new Date(r.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="text-cyan">
                    {formatMetric(r.download_mbps)} <small>Mbps</small>
                  </td>
                  <td style={{ color: "var(--purple)" }}>
                    {formatMetric(r.upload_mbps)} <small>Mbps</small>
                  </td>
                  <td>
                    {formatMetric(r.ping_ms)} <small>ms</small>
                  </td>
                  <td>
                    <span
                      className={`rating ${rating(r.network_health_score)}`}
                    >
                      {r.network_health_score} ·{" "}
                      {rating(r.network_health_score)}
                    </span>
                  </td>
                </tr>
              ))}
              {!recentResults.length && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    Your next test is the start of a smarter connection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {result && (
        <p className="network-note" style={{ padding: "16px 0 0" }}>
          Loaded latency: {formatMetric(result.loaded_latency_ms)} ms · Packet
          loss: not measured · Results are browser measurements, not
          independently verified.
        </p>
      )}
    </div>
  );
}
