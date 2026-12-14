import type { Metrics, LiveSample, TestPhase } from "@/types/speed-test";
export interface MeasurementUpdate {
  phase: TestPhase;
  metrics: Partial<Metrics>;
  sample: LiveSample;
  peak: number;
}
export interface MeasurementComplete {
  metrics: Metrics;
  sampleCount: number;
  duration: number;
}
export interface SpeedTestProvider {
  start(): void;
  dispose(): void;
}
export interface ProviderCallbacks {
  onUpdate(update: MeasurementUpdate): void;
  onComplete(result: MeasurementComplete): void;
  onError(message: string): void;
}
