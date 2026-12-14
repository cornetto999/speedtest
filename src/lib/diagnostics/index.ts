import type { Metrics } from "@/types/speed-test";
export interface Diagnosis {
  title: string;
  detail: string;
  level: "info" | "warning" | "good";
}
export function diagnose(m: Metrics): Diagnosis[] {
  const findings: Diagnosis[] = [];
  if (m.ping_ms > 80)
    findings.push({
      title: "Response time needs attention",
      detail: `${m.download_mbps >= 100 ? "Bandwidth is strong, but response time is relatively high. " : ""}Compare another network or test at a quieter time. Server distance and congestion can both affect latency.`,
      level: "warning",
    });
  if (m.upload_mbps < 5)
    findings.push({
      title: "Give your upload some room",
      detail:
        "Upload bandwidth is limited. Pause cloud backups, check other devices using the connection, and compare another time of day.",
      level: "warning",
    });
  if (m.jitter_ms > 20)
    findings.push({
      title: "Response times are inconsistent",
      detail:
        "Latency variation may affect games and calls. Try a wired connection and compare a longer stability test.",
      level: "warning",
    });
  if (m.loaded_latency_ms !== null && m.loaded_latency_ms - m.ping_ms > 50)
    findings.push({
      title: "Your connection slows under load",
      detail:
        "Higher loaded latency can indicate queueing. Investigate upload saturation and router queue management (SQM); this test cannot identify a specific fault.",
      level: "warning",
    });
  if (m.download_mbps < 25)
    findings.push({
      title: "Share bandwidth thoughtfully",
      detail:
        "Multiple high-resolution streams may compete for bandwidth. Try a lower video resolution while other devices are active.",
      level: "info",
    });
  if (!findings.length)
    findings.push({
      title: "A strong starting point",
      detail:
        "This snapshot looks well balanced. Run a stability test to see how response times hold up over several minutes.",
      level: "good",
    });
  return findings;
}
