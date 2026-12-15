import { Gamepad2, Globe2, MonitorPlay, Phone } from "lucide-react";
import { rating, voiceCallScore } from "@/lib/scoring";
import type { TestResult } from "@/types/speed-test";

export function ActivityRatings({ result }: { result: TestResult }) {
  const activities = [
    { name: "Browsing", icon: Globe2, score: result.browsing_score },
    { name: "Gaming", icon: Gamepad2, score: result.gaming_score },
    { name: "Streaming", icon: MonitorPlay, score: result.streaming_score },
    {
      name: "Voice calls",
      icon: Phone,
      score: voiceCallScore(result, result.sample_count),
    },
  ];
  return (
    <section
      className="activity-ratings"
      aria-label="Estimated activity quality"
    >
      <div className="activity-heading">
        <h3>Activity quality</h3>
        <span>
          {result.reliability === "limited"
            ? "Limited sample"
            : "Estimated from this test"}
        </span>
      </div>
      <dl>
        {activities.map(({ name, icon: Icon, score }) => (
          <div key={name} className="activity-item">
            <dt>
              <Icon size={16} aria-hidden="true" />
              {name}
            </dt>
            <dd>
              <strong>
                {score}
                <span>/100</span>
              </strong>
              <span className={`rating ${rating(score)}`}>{rating(score)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
