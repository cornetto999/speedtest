"use client";
import { motion, useReducedMotion } from "framer-motion";
import type { TestPhase } from "@/types/speed-test";
import { AnimatedNumber } from "@/components/ui/animated-number";
function point(angle: number, radius: number) {
  const r = (angle * Math.PI) / 180;
  // Keep SVG attributes identical when server and browser trig results differ slightly.
  return {
    x: (210 + radius * Math.cos(r)).toFixed(3),
    y: (205 + radius * Math.sin(r)).toFixed(3),
  };
}
function arc(radius: number) {
  const a = point(145, radius),
    b = point(395, radius);
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 1 1 ${b.x} ${b.y}`;
}
export function Speedometer({
  value,
  phase,
}: {
  value?: number;
  phase: TestPhase;
}) {
  const reduced = useReducedMotion();
  const stops = [0, 10, 50, 100, 250, 500, 1000];
  const speed = Math.max(0, value ?? 0);
  const segment = stops.findIndex(
    (stop, i) => i < stops.length - 1 && speed < stops[i + 1],
  );
  const progress =
    segment < 0
      ? 1
      : (segment +
          (speed - stops[segment]) / (stops[segment + 1] - stops[segment])) /
        6;
  const angle = 145 + progress * 250;
  const tip = point(angle, 128);
  const left = point(angle - 1.6, 144);
  const right = point(angle + 1.6, 144);
  const labels = ["0", "10", "50", "100", "250", "500", "1,000"];
  return (
    <div
      className={`gauge${phase === "upload" ? " gauge-upload" : ""}`}
      aria-label={`Speedometer: ${value === undefined ? "not measured" : `${value.toFixed(1)} megabits per second`}`}
    >
      <svg viewBox="0 0 420 272" aria-hidden="true">
        <defs>
          <linearGradient id="gauge-gradient">
            <stop stopColor="var(--gauge-color)" stopOpacity=".35" />
            <stop
              offset=".55"
              stopColor="var(--gauge-color)"
              stopOpacity=".8"
            />
            <stop offset="1" stopColor="var(--gauge-color)" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <path d={arc(153)} fill="none" stroke="var(--border)" strokeWidth="1" />
        {Array.from({ length: 61 }, (_, i) => {
          const angle = 145 + (i / 60) * 250;
          const a = point(angle, 144),
            b = point(angle, i % 10 === 0 ? 132 : 138);
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={i / 60 <= progress ? "var(--gauge-color)" : "#405065"}
              strokeWidth={i % 10 === 0 ? 2 : 1}
            />
          );
        })}
        <path
          d={arc(121)}
          fill="none"
          stroke="var(--border)"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <motion.path
          d={arc(121)}
          fill="none"
          stroke="var(--gauge-color)"
          strokeWidth="13"
          strokeLinecap="round"
          filter="url(#glow)"
          initial={false}
          animate={{ pathLength: Math.max(0.025, progress), opacity: 0.3 }}
          transition={{ duration: reduced ? 0 : 0.45 }}
        />
        <motion.path
          d={arc(121)}
          fill="none"
          stroke="url(#gauge-gradient)"
          strokeWidth="9"
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: Math.max(0.025, progress) }}
          transition={{ duration: reduced ? 0 : 0.45 }}
        />
        {labels.map((label, i) => {
          const p = point(145 + (i / 6) * 250, 174);
          return (
            <text
              key={label}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--muted)"
              fontSize="10"
            >
              {label}
            </text>
          );
        })}
        <motion.polygon
          initial={false}
          animate={{
            points: `${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`,
          }}
          transition={{ duration: reduced ? 0 : 0.45, ease: "easeOut" }}
          fill="var(--gauge-color)"
        />
      </svg>
      <div className="gauge-number">
        <AnimatedNumber value={value} />
        <span>megabits per second</span>
      </div>
      <div className="gauge-status" role="status" aria-live="polite">
        {phase === "idle"
          ? "READY WHEN YOU ARE"
          : phase === "complete"
            ? "TEST COMPLETE"
            : phase === "error"
              ? "TEST INTERRUPTED"
              : phase === "cancelled"
                ? "TEST CANCELLED"
                : `${phase.toUpperCase()} MEASUREMENT`}
      </div>
    </div>
  );
}
