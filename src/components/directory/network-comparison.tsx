"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Activity,
  Download,
  Play,
  Shuffle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading, Notice } from "@/components/ui/shared";
import { api, csvCell, formatMetric } from "@/lib/utils";
import { canTest, priorityRank } from "@/lib/directory/catalog";
import {
  comparisonSchema,
  type DirectoryResponse,
  type ISPComparison,
} from "@/lib/directory/schema";
import { acquireMeasurement } from "@/lib/network/lock";
import { useLocalHistory } from "@/hooks/use-local-history";
import { saveLocalComparison, deleteLocalResult } from "@/lib/history/local";
interface Capabilities {
  configured: boolean;
  ready: boolean;
  allowed: boolean;
  measurement_source: string | null;
}
export function NetworkComparison({
  directory,
  initialIds,
}: {
  directory: DirectoryResponse;
  initialIds: string[];
}) {
  const [selected, setSelected] = useState(initialIds),
    [capability, setCapability] = useState<Capabilities | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [city, setCity] = useState(""),
    [sourceNetwork, setSourceNetwork] = useState(""),
    [fallback, setFallback] = useState(true),
    [sessionResults, setSessionResults] = useState<ISPComparison[]>([]),
    [cooldown, setCooldown] = useState(0);
  const local = useLocalHistory();
  useEffect(() => {
    let active = true;
    api<Capabilities>("/api/isp-tests")
      .then((c) => {
        if (active) setCapability(c);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(
      () => setCooldown((c) => Math.max(0, c - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [cooldown]);
  const chosen = selected.flatMap(
    (id) => directory.servers.find((s) => s.id === id) ?? [],
  );
  const results = [
    ...new Map(
      [...sessionResults, ...local.history.comparisons].map((r) => [r.id, r]),
    ).values(),
  ].sort((a, b) => b.tested_at.localeCompare(a.tested_at));
  const eligible = directory.servers.filter((s) => canTest(s));
  const enabled =
    !!capability?.ready && !!capability.allowed && !busy && !cooldown;
  const cities = [...new Set(directory.servers.map((s) => s.city))].sort(
    (a, b) => priorityRank(a) - priorityRank(b) || a.localeCompare(b),
  );
  const run = async (serverId?: string) => {
    const release = acquireMeasurement();
    if (!release) {
      setError("Finish the active network test first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage(
      serverId
        ? "Testing the selected destination from your configured agent…"
        : "Screening verified candidates from your configured agent…",
    );
    const began = Date.now();
    try {
      const response = await api<{
        result: ISPComparison;
        attempted: string[];
      }>("/api/isp-tests", {
        method: "POST",
        body: JSON.stringify({
          mode: serverId ? "manual" : "auto",
          server_id: serverId,
          source_network: sourceNetwork || null,
          location: { city: city || undefined },
          fallback,
        }),
      });
      const result = comparisonSchema.parse(response.result);
      setSessionResults((rows) => [result, ...rows]);
      let saved = "";
      try {
        saved = saveLocalComparison(result)
          ? " Saved in this browser."
          : " Local history saving is disabled.";
      } catch (e) {
        saved = ` Local save failed: ${(e as Error).message}`;
      }
      setMessage(
        `Measured ${result.provider_name} in ${result.city}.${response.attempted.length > 1 ? " A fallback destination was used." : ""}${saved}`,
      );
    } catch (e) {
      setError((e as Error).message);
      setMessage("");
    } finally {
      release();
      setBusy(false);
      setCooldown(
        Math.max(0, Math.ceil((30000 - (Date.now() - began)) / 1000)),
      );
    }
  };
  const exportResults = () => {
    const columns = [
      "tested_at",
      "source_network",
      "measurement_source",
      "provider_name",
      "city",
      "ookla_server_id",
      "download_mbps",
      "upload_mbps",
      "ping_ms",
      "jitter_ms",
      "consistency_score",
    ] as const;
    const csv = [
      columns.map(csvCell).join(","),
      ...results.map((r) => columns.map((c) => csvCell(r[c])).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "signalpulse-destination-comparisons.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const remove = (id: string) => {
    try {
      deleteLocalResult(id, "comparisons");
      setSessionResults((rows) => rows.filter((r) => r.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="DESTINATION NETWORK COMPARISON"
        title="One connection. Different destinations."
        description="See how your connection reaches different provider networks."
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/servers">Explore servers</Link>
        </Button>
      </PageHeading>
      <Notice>
        These tests measure the route from the configured test agent to each
        destination ISP. They do not measure that ISP’s retail subscriber speeds
        or customer service. To measure your current connection, run the agent
        on that connection.
      </Notice>
      {!capability?.configured && (
        <section className="panel comparison-setup">
          <h2>Ookla testing needs an authorized integration</h2>
          <p>
            The Philippine directory is ready to explore. Live Ookla
            measurements remain disabled until an authorized test agent and
            verified endpoints are configured.
          </p>
          <div className="table-action">
            <Button asChild size="sm">
              <Link href="/">Run a browser speed test</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/servers/admin">Integration setup</Link>
            </Button>
          </div>
        </section>
      )}
      {capability?.configured && !capability.allowed && (
        <Notice>
          Your account has not been authorized to use the configured agent.{" "}
          <Link href="/auth">Sign in</Link> with an authorized account.
        </Notice>
      )}
      {capability?.configured && !capability.ready && (
        <Notice>The configured test agent is busy or unavailable.</Notice>
      )}
      <section className="panel comparison-controls">
        <div>
          <span className="test-context-label">Measurement source</span>
          <strong>
            {capability?.measurement_source ?? "No authorized agent connected"}
          </strong>
          <p>
            Location is used to shortlist candidates; measured latency and
            variation decide the automatic choice.
          </p>
        </div>
        <div className="directory-filters">
          <label>
            Source network label
            <input
              maxLength={150}
              placeholder="e.g. My Globe fiber connection"
              value={sourceNetwork}
              onChange={(e) => setSourceNetwork(e.target.value)}
              disabled={busy}
            />
          </label>
          <label>
            Configured source location
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={busy}
            >
              <option value="">Location not configured</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="comparison-fallback">
          <input
            type="checkbox"
            checked={fallback}
            onChange={(e) => setFallback(e.target.checked)}
            disabled={busy}
          />
          Try one other verified server if the destination cannot connect
        </label>
        <Button onClick={() => run()} disabled={!enabled || !eligible.length}>
          <Shuffle />
          Choose automatically & test
        </Button>
        <p className="directory-footnote">
          {eligible.length} verified destinations available. Automatic selection
          compares three TCP handshake timings per candidate after protocol
          verification; the final measurement uses the official CLI.
        </p>
      </section>
      {(message || busy) && <Notice>{message}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {cooldown > 0 && (
        <p role="status" className="directory-footnote">
          Next test available in {cooldown}s.
        </p>
      )}
      <div className="directory-results-heading">
        <h2>Your destinations</h2>
        <span>{selected.length}/4 selected</span>
      </div>
      <label className="comparison-add">
        Add a destination
        <select
          value=""
          disabled={busy || selected.length >= 4}
          onChange={(e) => {
            if (e.target.value) setSelected((s) => [...s, e.target.value]);
          }}
        >
          <option value="">Choose a provider and location…</option>
          {directory.servers
            .filter(
              (s) =>
                !selected.includes(s.id) &&
                s.administrative_status !== "retired",
            )
            .sort(
              (a, b) =>
                priorityRank(a.city) - priorityRank(b.city) ||
                a.provider.provider_name.localeCompare(
                  b.provider.provider_name,
                ),
            )
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.provider.provider_name} · {s.city} · #{s.ookla_server_id}
              </option>
            ))}
        </select>
      </label>
      <div className="directory-grid comparison-destinations">
        {chosen.map((s) => (
          <section className="panel comparison-destination" key={s.id}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${s.provider.provider_name} ${s.ookla_server_id}`}
              disabled={busy}
              onClick={() =>
                setSelected((ids) => ids.filter((id) => id !== s.id))
              }
            >
              <X />
            </Button>
            <h3>{s.provider.provider_name}</h3>
            <p>
              {s.city} · #{s.ookla_server_id}
            </p>
            <span className="directory-footnote">
              {canTest(s)
                ? "Protocol verified"
                : "Awaiting authorized protocol verification"}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={!enabled || !canTest(s)}
              onClick={() => run(s.id)}
            >
              <Play />
              Test destination
            </Button>
          </section>
        ))}
      </div>
      {!chosen.length && (
        <section className="panel empty-state">
          <GlobePlaceholder />
          <h2>Choose a destination to compare</h2>
          <p>
            Add providers here or select them in the Philippine server explorer.
          </p>
        </section>
      )}
      <section className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Measured comparisons</h2>
            <p>Actual results only · newest first</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!results.length}
            onClick={exportResults}
          >
            <Download />
            Export CSV
          </Button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Destination / source</th>
                <th>
                  <ArrowDown size={12} /> Download
                </th>
                <th>
                  <ArrowUp size={12} /> Upload
                </th>
                <th>Ping / jitter</th>
                <th>Latency consistency</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.provider_name} · {r.city}
                    <br />
                    <small>
                      #{r.ookla_server_id} · {r.measurement_source}
                      {r.source_network ? ` · ${r.source_network}` : ""}
                    </small>
                  </td>
                  <td className="text-cyan">
                    {formatMetric(r.download_mbps)} Mbps
                  </td>
                  <td style={{ color: "var(--purple)" }}>
                    {formatMetric(r.upload_mbps)} Mbps
                  </td>
                  <td>
                    {formatMetric(r.ping_ms)} / {formatMetric(r.jitter_ms)} ms
                  </td>
                  <td>{r.consistency_score}/100</td>
                  <td>{new Date(r.tested_at).toLocaleString()}</td>
                  <td>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(r.id)}
                    >
                      Delete local
                    </Button>
                  </td>
                </tr>
              ))}
              {!results.length && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No measured comparisons yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="directory-footnote">
        Latency consistency is a per-test proxy from jitter relative to ping. It
        is not a long-term stability or retail ISP quality score. Source network
        labels are supplied by the user. Local comparison history follows your
        browser history preference.
      </p>
    </>
  );
}
function GlobePlaceholder() {
  return <Activity className="text-cyan" size={24} />;
}
