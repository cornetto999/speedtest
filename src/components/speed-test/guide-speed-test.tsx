"use client";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { useApp } from "@/components/providers";
import { Notice } from "@/components/ui/shared";
import { MetricCards } from "./metric-cards";
import { SpeedTestPanel } from "./speed-test-panel";
import { formatMetric } from "@/lib/utils";

export function GuideSpeedTest() {
  const { server, servers, serversLoading, serversError, test, saveStatus } =
    useApp();
  const complete = test.phase === "complete" && test.result;
  return (
    <div>
      <SpeedTestPanel>
        <div className="test-server-row">
          <span className="server-info">
            <Globe2 size={16} className="text-cyan" aria-hidden />
            {serversLoading
              ? "Connecting…"
              : servers.length
                ? server.name
                : "No server available"}
          </span>
          <Link href="/" className="text-cyan" prefetch={false}>
            Full dashboard
          </Link>
        </div>
      </SpeedTestPanel>
      {serversError && <Notice>{serversError}</Notice>}
      {test.error && <Notice error>{test.error}</Notice>}
      {complete && saveStatus && (
        <Notice>
          {saveStatus}{" "}
          <Link className="text-cyan" href="/history">
            View history
          </Link>
        </Notice>
      )}
      <MetricCards
        metrics={complete || test.metrics}
        variant={complete ? "latency" : "all"}
      />
      {complete && (
        <p className="network-note">
          Loaded latency {formatMetric(complete.loaded_latency_ms)} ms ·{" "}
          {complete.sample_count} idle samples
        </p>
      )}
    </div>
  );
}
