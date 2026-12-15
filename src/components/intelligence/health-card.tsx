import Link from "next/link";
import {
  Gamepad2,
  Video,
  MonitorPlay,
  Globe2,
  Sparkles,
  Phone,
} from "lucide-react";
import { rating, voiceCallScore } from "@/lib/scoring";
import type { TestResult } from "@/types/speed-test";
export function HealthCard({ result }: { result: TestResult | null }) {
  const score = result?.network_health_score;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Network health</h2>
        <Sparkles size={16} className="text-cyan" />
      </div>
      <div className="health-overview">
        <div className="health-ring">
          <svg
            viewBox="0 0 106 106"
            width="106"
            height="106"
            aria-hidden="true"
          >
            <circle
              cx="53"
              cy="53"
              r="46"
              fill="none"
              stroke="var(--border)"
              strokeWidth="5"
            />
            <circle
              cx="53"
              cy="53"
              r="46"
              fill="none"
              stroke="var(--cyan)"
              strokeWidth="5"
              strokeDasharray={`${((score ?? 0) / 100) * 289} 289`}
              strokeLinecap="round"
            />
          </svg>
          <strong>{score ?? "—"}</strong>
        </div>
        <div>
          <h3>{score === undefined ? "Awaiting your test" : rating(score)}</h3>
          <p>
            {score === undefined
              ? "Your connection, beyond speed."
              : `${score} out of 100 · ${result?.reliability} sample`}
          </p>
        </div>
      </div>
      <div className="readiness">
        {[
          { name: "Gaming", icon: Gamepad2, score: result?.gaming_score },
          {
            name: "Voice calls",
            icon: Phone,
            score: result
              ? voiceCallScore(result, result.sample_count)
              : undefined,
          },
          { name: "Video calls", icon: Video, score: result?.video_call_score },
          {
            name: "Streaming",
            icon: MonitorPlay,
            score: result?.streaming_score,
          },
          { name: "Browsing", icon: Globe2, score: result?.browsing_score },
        ].map(({ name, icon: Icon, score }) => (
          <div key={name} className="readiness-row">
            <span>
              <Icon />
              {name}
            </span>
            <span
              className={`rating ${score === undefined ? "" : rating(score)}`}
            >
              {score === undefined ? "Not tested" : rating(score)}
            </span>
          </div>
        ))}
      </div>
      <Link className="panel-link" href="/intelligence">
        Explore network intelligence
      </Link>
    </section>
  );
}
