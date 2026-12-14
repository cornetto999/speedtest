"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NetworkInfo } from "@/types/network";
import type { TestState, TestServer, TestResult } from "@/types/speed-test";
import type { SpeedTestProvider } from "@/lib/speed-test/provider";
import { acquireMeasurement } from "@/lib/network/lock";
import { scoreMetrics } from "@/lib/scoring";
interface ActiveRun {
  provider?: SpeedTestProvider;
  release: () => void;
  timer?: ReturnType<typeof setInterval>;
  timeout?: ReturnType<typeof setTimeout>;
}
const INITIAL: TestState = {
  phase: "idle",
  metrics: {},
  samples: [],
  elapsed: 0,
  peak: 0,
  result: null,
  error: null,
};
export function useSpeedTest(
  server: TestServer,
  network: NetworkInfo | null,
  onComplete: (result: TestResult) => void,
) {
  const [state, setState] = useState<TestState>(INITIAL);
  const active = useRef<ActiveRun | null>(null);
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  }, [onComplete]);
  const cleanup = useCallback(() => {
    const run = active.current;
    active.current = null;
    run?.provider?.dispose();
    clearInterval(run?.timer);
    clearTimeout(run?.timeout);
    run?.release();
  }, []);
  const cancel = useCallback(() => {
    cleanup();
    setState((s) => ({ ...s, phase: "cancelled", error: null }));
  }, [cleanup]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && active.current) {
        cleanup();
        setState((s) => ({
          ...s,
          phase: "error",
          error:
            "The tab was hidden. Keep SignalPulse visible during a test for reliable measurements.",
        }));
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      cleanup();
    };
  }, [cleanup]);
  const start = async () => {
    if (active.current) return;
    if (!navigator.onLine || typeof PerformanceObserver === "undefined") {
      setState({
        ...INITIAL,
        phase: "error",
        error: !navigator.onLine
          ? "You are offline. Reconnect and try again."
          : "This browser does not support the required measurement APIs.",
      });
      return;
    }
    const release = acquireMeasurement();
    if (!release) {
      setState((s) => ({
        ...s,
        phase: "error",
        error: "Finish the stability monitor before starting a speed test.",
      }));
      return;
    }
    const run: ActiveRun = { release };
    active.current = run;
    setState({ ...INITIAL, phase: "initializing" });
    const began = performance.now();
    const fail = (error: string) => {
      if (active.current !== run) return;
      cleanup();
      setState((s) => ({ ...s, phase: "error", error }));
    };
    run.timer = setInterval(
      () =>
        setState((s) => ({
          ...s,
          elapsed: Math.floor((performance.now() - began) / 1000),
        })),
      1000,
    );
    run.timeout = setTimeout(
      () =>
        fail(
          "The test timed out after two minutes. No result was saved. Please try again.",
        ),
      125000,
    );
    try {
      const { CloudflareProvider } =
        await import("@/lib/speed-test/cloudflare");
      if (active.current !== run) return;
      run.provider = new CloudflareProvider(server.endpoint, {
        onUpdate: ({ phase, metrics, sample, peak }) => {
          if (active.current === run)
            setState((s) => ({
              ...s,
              phase,
              metrics,
              peak,
              samples: [...s.samples.slice(-119), sample],
            }));
        },
        onError: fail,
        onComplete: ({ metrics, sampleCount, duration }) => {
          if (active.current !== run) return;
          const result: TestResult = {
            ...metrics,
            ...scoreMetrics(metrics, sampleCount),
            id: crypto.randomUUID(),
            created_at: new Date().toISOString(),
            test_duration_ms: Math.round(duration),
            connection_type: network?.effectiveType ?? null,
            browser_name: network?.browser ?? null,
            server_id: server.id,
            sample_count: sampleCount,
            reliability: sampleCount < 10 ? "limited" : "standard",
          };
          cleanup();
          setState((s) => ({ ...s, phase: "complete", metrics, result }));
          complete.current(result);
        },
      });
      run.provider.start();
    } catch (e) {
      fail(
        e instanceof Error
          ? e.message
          : "Unable to start the measurement engine.",
      );
    }
  };
  return {
    ...state,
    start,
    cancel,
    running: ["initializing", "latency", "download", "upload"].includes(
      state.phase,
    ),
  };
}
