export type TestPhase =
  | "idle"
  | "initializing"
  | "latency"
  | "download"
  | "upload"
  | "complete"
  | "cancelled"
  | "error";
export interface Metrics {
  download_mbps: number;
  upload_mbps: number;
  ping_ms: number;
  jitter_ms: number;
  loaded_latency_ms: number | null;
  packet_loss_percent: number | null;
}
export interface Scores {
  network_health_score: number;
  gaming_score: number;
  video_call_score: number;
  streaming_score: number;
  browsing_score: number;
}
export interface TestResult extends Metrics, Scores {
  id: string;
  created_at: string;
  test_duration_ms: number;
  connection_type: string | null;
  browser_name: string | null;
  server_id: string | null;
  sample_count: number;
  reliability: "limited" | "standard";
}
export interface LiveSample {
  seconds: number;
  download: number | null;
  upload: number | null;
  latency: number | null;
}
export interface TestState {
  phase: TestPhase;
  metrics: Partial<Metrics>;
  samples: LiveSample[];
  elapsed: number;
  peak: number;
  result: TestResult | null;
  error: string | null;
}
export interface TestServer {
  id: string;
  name: string;
  city: string | null;
  country: string | null;
  endpoint: string;
  is_active: boolean;
}
export interface StabilitySample {
  seconds: number;
  latency: number | null;
  offline: boolean;
}
export interface StabilityReport {
  duration_seconds: number;
  average_latency_ms: number | null;
  min_latency_ms: number | null;
  max_latency_ms: number | null;
  jitter_ms: number | null;
  failed_requests: number;
  interruptions: number;
  stability_score: number;
  measurements: StabilitySample[];
}
export type Rating = "Excellent" | "Good" | "Fair" | "Poor";
