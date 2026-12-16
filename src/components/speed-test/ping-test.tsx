"use client";
import { Activity, Play, Square } from "lucide-react";
import { useApp } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/shared";
import { useStabilityTest } from "@/hooks/use-stability-test";
import { summarizeStability } from "@/lib/scoring";
import { formatMetric } from "@/lib/utils";
import styles from "@/components/seo/guides.module.css";

const duration = 15;
export function PingTest() {
  const { server, servers, serversLoading, serversError, test } = useApp();
  const monitor = useStabilityTest(server.endpoint);
  const summary =
    monitor.report ?? summarizeStability(monitor.samples, duration);
  const failures = summary.failed_requests;
  const successes = monitor.samples.length - failures;
  const status = monitor.running
    ? `Testing · ${Math.floor(monitor.elapsed)} of ${duration} seconds`
    : monitor.report
      ? successes
        ? "Test complete"
        : "No successful responses"
      : monitor.error
        ? "Session stopped"
        : "Ready to test";
  return (
    <section className={`panel ${styles.ping}`}>
      <div className="panel-head">
        <h2>
          <Activity size={18} aria-hidden /> HTTP latency
        </h2>
        <span className="engine-label">
          {serversLoading
            ? "Connecting…"
            : servers.length
              ? server.name
              : "No server available"}
        </span>
      </div>
      <p role="status">{status}</p>
      <div className={styles.average}>
        <strong>{formatMetric(summary.average_latency_ms)}</strong> ms
      </div>
      <p>Average round trip</p>
      <progress
        value={monitor.elapsed}
        max={duration}
        aria-label="Ping test progress"
      />
      <Button
        className="start-button"
        variant={monitor.running ? "outline" : "default"}
        disabled={
          !monitor.running &&
          (test.running || serversLoading || !servers.length)
        }
        onClick={
          monitor.running ? monitor.cancel : () => monitor.start(duration)
        }
      >
        {monitor.running ? <Square /> : <Play fill="currentColor" />}
        {monitor.running
          ? "Stop ping test"
          : monitor.report
            ? "Test again"
            : "Start ping test"}
      </Button>
      <p>
        {test.running
          ? "Finish the speed test first."
          : "Keep this tab visible. This quick check is not saved."}
      </p>
      {serversError && <Notice>{serversError}</Notice>}
      {monitor.error && <Notice error>{monitor.error}</Notice>}
      {monitor.report && !successes && (
        <Notice error>
          Check your connection and try again. The server may be unreachable.
        </Notice>
      )}
      <dl>
        <div>
          <dt>Jitter</dt>
          <dd>{formatMetric(summary.jitter_ms)} ms</dd>
        </div>
        <div>
          <dt>Highest</dt>
          <dd>{formatMetric(summary.max_latency_ms)} ms</dd>
        </div>
        <div>
          <dt>Responses</dt>
          <dd>
            {successes}/{monitor.samples.length}
          </dd>
        </div>
      </dl>
    </section>
  );
}
