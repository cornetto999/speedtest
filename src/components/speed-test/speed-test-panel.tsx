"use client";
import { Activity, Play, Square, RotateCcw, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { formatMetric } from "@/lib/utils";
import { Speedometer } from "./speedometer";
import { MetricCards } from "./metric-cards";
import { ActivityRatings } from "./activity-ratings";

export function SpeedTestPanel({ children }: { children: React.ReactNode }) {
  const { test, servers, serversLoading } = useApp();
  const phases = ["initializing", "latency", "download", "upload", "complete"];
  const phaseIndex = phases.indexOf(test.phase);
  const result = test.result;
  const completed = test.phase === "complete" && result !== null;
  const value =
    test.phase === "upload"
      ? test.metrics.upload_mbps
      : test.metrics.download_mbps;
  return (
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
        {["Connect", "Ping", "Download", "Upload", "Results"].map((p, i) => (
          <span
            className={`test-step ${i <= phaseIndex ? "is-active" : ""}`}
            key={p}
          >
            <span className="step-circle">{i < phaseIndex ? "✓" : i + 1}</span>
            {p}
          </span>
        ))}
      </div>
      {children}
      {test.running && (
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Test phase"
          aria-valuenow={Math.max(1, phaseIndex + 1)}
          aria-valuemin={0}
          aria-valuemax={5}
        >
          <div style={{ width: `${Math.max(10, (phaseIndex + 1) * 20)}%` }} />
        </div>
      )}
    </section>
  );
}
