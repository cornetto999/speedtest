"use client";
import { useState } from "react";
import { Globe2, Check, Radio } from "lucide-react";
import { useApp } from "@/components/providers";
import { PageHeading, Notice } from "@/components/ui/shared";
import { Button } from "@/components/ui/button";
import { formatMetric } from "@/lib/utils";
import type { TestServer } from "@/types/speed-test";
export function CompatibleServers() {
  const { server, servers, serversLoading, serversError, selectServer, test } =
    useApp();
  const [probes, setProbes] = useState<
    Record<string, { latency?: number; status: string }>
  >({});
  const probe = async (target: TestServer) => {
    setProbes((p) => ({ ...p, [target.id]: { status: "Checking…" } }));
    const start = performance.now();
    try {
      const response = await fetch(
        `${target.endpoint}/__down?bytes=0&nonce=${crypto.randomUUID()}`,
        { cache: "no-store", signal: AbortSignal.timeout(5000) },
      );
      if (!response.ok) throw new Error();
      await response.arrayBuffer();
      setProbes((p) => ({
        ...p,
        [target.id]: {
          status: "Reachable",
          latency: performance.now() - start,
        },
      }));
    } catch {
      setProbes((p) => ({
        ...p,
        [target.id]: { status: "Could not reach endpoint" },
      }));
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="TEST INFRASTRUCTURE"
        title="Closer to your connection."
        description="Only real, configured measurement endpoints appear here."
      />
      {serversError && <Notice error>{serversError}</Notice>}
      {serversLoading && <Notice>Loading available servers…</Notice>}
      {!serversLoading && !servers.length && (
        <Notice>No active test servers are available.</Notice>
      )}
      <div className="stack">
        {servers.map((s) => (
          <section key={s.id} className="panel server-card">
            <Globe2 size={40} className="text-cyan" />
            <div style={{ flex: 1 }}>
              <h2>{s.name}</h2>
              <p>
                {s.city && s.country
                  ? `${s.city}, ${s.country}`
                  : "Anycast network · edge location selected by network routing"}
              </p>
              <div className="details">
                <span className="pill">{new URL(s.endpoint).hostname}</span>
                <span className="pill">
                  {probes[s.id]?.status ??
                    "Configured · reachability not checked"}
                </span>
                <span className="pill">
                  {probes[s.id]?.latency === undefined
                    ? "Latency not yet measured"
                    : `${formatMetric(probes[s.id].latency)} ms HTTP round trip`}
                </span>
              </div>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <Button
                variant={s.id === server.id ? "outline" : "default"}
                disabled={test.running || serversLoading || s.id === server.id}
                onClick={() => selectServer(s)}
              >
                {s.id === server.id && <Check />}
                {s.id === server.id ? "Selected" : "Use server"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => probe(s)}
                disabled={test.running || probes[s.id]?.status === "Checking…"}
              >
                <Radio />
                Check endpoint
              </Button>
            </div>
          </section>
        ))}
      </div>
      <Notice>
        Cloudflare uses anycast routing. This app cannot choose a Cloudflare
        city or guarantee a specific edge. Administrators can add compatible
        HTTPS measurement origins to the server table; ordinary users cannot
        change infrastructure.
      </Notice>
    </>
  );
}
