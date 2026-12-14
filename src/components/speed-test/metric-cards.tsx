import { ArrowDown, ArrowUp, Activity, AudioLines, Minus } from "lucide-react";
import type { CSSProperties } from "react";
import type { Metrics } from "@/types/speed-test";
import { AnimatedNumber } from "@/components/ui/animated-number";
export function MetricCards({
  metrics,
  variant = "all",
}: {
  metrics: Partial<Metrics>;
  variant?: "all" | "bandwidth" | "latency";
}) {
  const data = [
    {
      label: "Download",
      key: "download_mbps",
      unit: "Mbps",
      foot: "How fast you receive data",
      icon: ArrowDown,
      color: "var(--cyan)",
    },
    {
      label: "Upload",
      key: "upload_mbps",
      unit: "Mbps",
      foot: "How fast you send data",
      icon: ArrowUp,
      color: "var(--purple)",
    },
    {
      label: "Ping",
      key: "ping_ms",
      unit: "ms",
      foot: "Average response time",
      icon: Activity,
      color: "var(--blue)",
    },
    {
      label: "Jitter",
      key: "jitter_ms",
      unit: "ms",
      foot: "Variation in response time",
      icon: AudioLines,
      color: "#e5b86b",
    },
  ] as const;
  const visible = data.filter(({ unit }) =>
    variant === "all" ? true : (unit === "Mbps") === (variant === "bandwidth"),
  );
  return (
    <div className={`metric-grid metric-grid-${variant}`}>
      {visible.map(({ label, key, unit, foot, icon: Icon, color }) => (
        <div
          className={`panel metric metric-${key}`}
          key={label}
          style={{ "--metric-color": color } as CSSProperties}
        >
          <div className="metric-label">
            <Icon style={{ color }} />
            {label}
          </div>
          <div className="metric-value">
            <AnimatedNumber value={metrics[key]} />
            <span>{unit}</span>
          </div>
          <div className="metric-foot">{foot}</div>
          <Minus className="metric-accent" style={{ color }} size={24} />
        </div>
      ))}
    </div>
  );
}
