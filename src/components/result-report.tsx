"use client";
import { MetricCards } from "./speed-test/metric-cards";
import { HealthCard } from "./intelligence/health-card";
import { diagnose } from "@/lib/diagnostics";
import { Sparkles } from "lucide-react";
import type { TestResult } from "@/types/speed-test";
import { formatMetric } from "@/lib/utils";
export function ResultReport({ result }: { result: TestResult }) {
  return (
    <>
      <MetricCards metrics={result} />
      <div className="two-col">
        <HealthCard result={result} />
        <section className="panel">
          <div className="panel-head">
            <h2>Measurement details</h2>
            <span className="pill">Browser measured · unverified</span>
          </div>
          <div className="panel-body">
            <dl className="detail-grid">
              {[
                [
                  "Loaded latency",
                  `${formatMetric(result.loaded_latency_ms)} ms`,
                ],
                ["Packet loss", "Not measured"],
                [
                  "Duration",
                  `${(result.test_duration_ms / 1000).toFixed(1)} s`,
                ],
                ["Latency samples", result.sample_count],
                [
                  "Connection estimate",
                  result.connection_type ?? "Unavailable",
                ],
                ["Reliability", result.reliability],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>What your connection is telling you</h2>
          <Sparkles size={18} className="text-cyan" />
        </div>
        {diagnose(result).map((d) => (
          <div className="diagnosis" key={d.title}>
            <h3>{d.title}</h3>
            <p>{d.detail}</p>
          </div>
        ))}
      </section>
    </>
  );
}
