"use client";
import Link from "next/link";
import {
  Gamepad2,
  Video,
  MonitorPlay,
  Globe2,
  Sparkles,
  Phone,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { PageHeading, EmptyState, Notice } from "@/components/ui/shared";
import { Button } from "@/components/ui/button";
import { ResultReport } from "@/components/result-report";
import { rating, voiceCallScore } from "@/lib/scoring";
export default function Intelligence() {
  const { test } = useApp();
  const r = test.result;
  return (
    <>
      <PageHeading
        eyebrow="NETWORK INTELLIGENCE"
        title="Make sense of your signal."
        description="Clear explanations. Practical next steps. A connection that works for you."
      />
      {!r ? (
        <section className="panel">
          <EmptyState
            title="First, let’s get to know your connection."
            description="Run a speed test to unlock a health score, activity readiness, and recommendations based on your actual measurements."
            action={
              <Button asChild>
                <Link href="/">Run a speed test</Link>
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <ResultReport result={r} />
          <div className="two-col section-gap">
            {[
              {
                name: "Gaming",
                icon: Gamepad2,
                score: r.gaming_score,
                text: `Your ${r.ping_ms.toFixed(1)} ms average ping and ${r.jitter_ms.toFixed(1)} ms jitter shape responsiveness. Loaded latency is included when available. Packet loss and long-term stability have not been measured.`,
              },
              {
                name: "Voice calls",
                icon: Phone,
                score: voiceCallScore(r, r.sample_count),
                text: `Your ping of ${r.ping_ms.toFixed(1)} ms and jitter of ${r.jitter_ms.toFixed(1)} ms affect how smoothly conversation flows. The slower transfer direction limits the score. This estimate uses your speed test without placing a call.`,
              },
              {
                name: "Video calls",
                icon: Video,
                score: r.video_call_score,
                text: `Your ${r.upload_mbps.toFixed(1)} Mbps upload determines how much video you can send. Latency, jitter, and available loaded-latency data also contribute to this rating.`,
              },
              {
                name: "Streaming",
                icon: MonitorPlay,
                score: r.streaming_score,
                text: `${r.download_mbps.toFixed(1)} Mbps download bandwidth is evaluated against 5, 15, 25, and 100 Mbps thresholds. Jitter gives a limited consistency signal; this is not a guarantee of uninterrupted playback.`,
              },
              {
                name: "Browsing",
                icon: Globe2,
                score: r.browsing_score,
                text: `Page responsiveness depends on both bandwidth and latency. Your ${r.ping_ms.toFixed(1)} ms ping carries half the weight in this rating, with bandwidth and jitter making up the rest.`,
              },
            ].map(({ name, icon: Icon, score, text }) => (
              <section key={name} className="panel readiness-detail">
                <div className="title">
                  <Icon size={21} className="text-cyan" />
                  <h2>{name} readiness</h2>
                  <span
                    className={`rating ${rating(score)}`}
                    style={{ marginLeft: "auto" }}
                  >
                    {rating(score)}
                  </span>
                </div>
                <div className="score-bar">
                  <div style={{ width: `${score}%` }} />
                </div>
                <p>{text}</p>
              </section>
            ))}
          </div>
          <Notice>
            These are transparent heuristic ratings for this test, not service
            guarantees. Run the{" "}
            <Link href="/stability" className="text-cyan">
              stability monitor
            </Link>{" "}
            to examine consistency over time.
          </Notice>
        </>
      )}
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>
            <Sparkles size={17} style={{ display: "inline", marginRight: 8 }} />
            No black box. Just your measurements.
          </h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/methodology">Scoring methodology</Link>
          </Button>
        </div>
        <div className="panel-body">
          <p style={{ fontSize: 13 }}>
            Bandwidth is only 35% of the full health score. Latency, jitter,
            loaded latency, and measured packet loss carry the rest. Unavailable
            metrics are omitted, and limited sample sets cannot score above 75.
          </p>
        </div>
      </section>
    </>
  );
}
