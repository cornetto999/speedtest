"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { StabilityReport, StabilitySample } from "@/types/speed-test";
import { acquireMeasurement } from "@/lib/network/lock";
import { summarizeStability } from "@/lib/scoring";
export function useStabilityTest(
  endpoint: string,
  onComplete?: (report: StabilityReport) => void,
) {
  const [samples, setSamples] = useState<StabilitySample[]>([]);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [report, setReport] = useState<StabilityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    active.current?.abort();
  }, []);
  useEffect(() => () => active.current?.abort(), []);
  const start = async (duration: number) => {
    if (active.current) return;
    const release = acquireMeasurement();
    if (!release) {
      setError("Finish the speed test before starting the stability monitor.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setSamples([]);
    setReport(null);
    setError(null);
    setElapsed(0);
    const collected: StabilitySample[] = [];
    const began = performance.now();
    let interrupted = false;
    const hidden = () => {
      if (document.hidden) {
        interrupted = true;
        controller.abort();
      }
    };
    document.addEventListener("visibilitychange", hidden);
    try {
      while (
        !controller.signal.aborted &&
        performance.now() - began < duration * 1000
      ) {
        const t0 = performance.now();
        let latency: number | null = null;
        try {
          const response = await fetch(
            `${endpoint}/__down?bytes=0&nonce=${crypto.randomUUID()}`,
            {
              cache: "no-store",
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(4000),
              ]),
            },
          );
          if (!response.ok) throw new Error("Probe failed");
          await response.arrayBuffer();
          latency = performance.now() - t0;
        } catch {
          /* A failed HTTP probe is not packet loss. */
        }
        if (controller.signal.aborted) break;
        const seconds = Math.min(duration, (performance.now() - began) / 1000);
        collected.push({
          seconds: Math.round(seconds * 10) / 10,
          latency,
          offline: !navigator.onLine,
        });
        setSamples([...collected]);
        setElapsed(seconds);
        const wait = Math.max(
          0,
          Math.min(
            1000 - (performance.now() - t0),
            duration * 1000 - (performance.now() - began),
          ),
        );
        await new Promise<void>((resolve) => {
          const done = () => {
            clearTimeout(timer);
            controller.signal.removeEventListener("abort", done);
            resolve();
          };
          const timer = setTimeout(done, wait);
          controller.signal.addEventListener("abort", done, { once: true });
        });
      }
      if (controller.signal.aborted)
        setError(
          interrupted
            ? "Monitoring stopped because this tab was hidden. Keep it visible for reliable timing."
            : "Monitoring cancelled. Partial samples are shown but were not saved.",
        );
      else {
        const completed = summarizeStability(collected, duration);
        setElapsed(duration);
        setReport(completed);
        onComplete?.(completed);
      }
    } finally {
      document.removeEventListener("visibilitychange", hidden);
      active.current = null;
      release();
      setRunning(false);
    }
  };
  return { samples, running, elapsed, report, error, start, cancel };
}
