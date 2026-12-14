"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Trash2, Check, X, GitCompareArrows } from "lucide-react";
import { useLocalHistory } from "@/hooks/use-local-history";
import { deleteLocalResult } from "@/lib/history/local";
import { useApp } from "./providers";
import { api, csvCell, formatMetric } from "@/lib/utils";
import type { TestResult } from "@/types/speed-test";
import { Button } from "./ui/button";
import { EmptyState, Notice, PageHeading } from "./ui/shared";
import { rating } from "@/lib/scoring";
import { LazyChart } from "./charts/lazy-chart";
interface HistoryResponse {
  results: TestResult[];
  count: number;
  page: number;
}
export function HistoryView({
  dashboard = false,
  cloud = false,
}: {
  dashboard?: boolean;
  cloud?: boolean;
}) {
  const local = useLocalHistory();
  const { user } = useApp();
  const [page, setPage] = useState(1);
  const [date, setDate] = useState("");
  const [quality, setQuality] = useState("");
  const [remoteData, setData] = useState<HistoryResponse | null>(null);
  const [error, setError] = useState("");
  const [remoteLoading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<TestResult[]>([]);
  const [compare, setCompare] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [trend, setTrend] = useState("bandwidth");
  const params = useCallback(
    (p: number) =>
      new URLSearchParams({ page: String(p), date, quality }).toString(),
    [date, quality],
  );
  const matching = local.history.results.filter(
    (r) =>
      (!date || r.created_at.slice(0, 10) === date) &&
      (!quality || rating(r.network_health_score) === quality),
  );
  const displayPage = cloud
    ? page
    : Math.min(page, Math.max(1, Math.ceil(matching.length / 20)));
  const data: HistoryResponse | null = cloud
    ? remoteData
    : {
        results: matching.slice((displayPage - 1) * 20, displayPage * 20),
        count: matching.length,
        page: displayPage,
      };
  const loading = cloud ? remoteLoading : !local.ready;
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<HistoryResponse>(`/api/results?${params(page)}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, params]);
  useEffect(() => {
    if (!cloud) return;
    let live = true;
    api<HistoryResponse>(`/api/results?${params(page)}`)
      .then((d) => {
        if (live) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [page, params, cloud]);
  const remove = async (id: string) => {
    setBusy(true);
    try {
      if (cloud) await api(`/api/results?id=${id}`, { method: "DELETE" });
      else deleteLocalResult(id);
      setSelected((s) => s.filter((r) => r.id !== id));
      setDeleting(null);
      if (data?.results.length === 1 && displayPage > 1)
        setPage(displayPage - 1);
      else if (cloud) await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const exportCsv = async () => {
    setBusy(true);
    setError("");
    try {
      const rows: TestResult[] = cloud ? [] : matching;
      let p = 1;
      let count = Infinity;
      while (cloud && rows.length < count) {
        const batch = await api<HistoryResponse>(`/api/results?${params(p++)}`);
        count = batch.count;
        rows.push(...batch.results);
        if (!batch.results.length) break;
      }
      const fields = [
        "created_at",
        "download_mbps",
        "upload_mbps",
        "ping_ms",
        "jitter_ms",
        "loaded_latency_ms",
        "packet_loss_percent",
        "network_health_score",
        "connection_type",
        "test_duration_ms",
      ] as const;
      const content = [
        fields.map(csvCell).join(","),
        ...rows.map((r) => fields.map((k) => csvCell(r[k])).join(",")),
      ].join("\r\n");
      const url = URL.createObjectURL(
        new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "signalpulse-history.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const chartSeries =
    trend === "bandwidth"
      ? [
          { key: "download_mbps", label: "Download", color: "var(--cyan)" },
          { key: "upload_mbps", label: "Upload", color: "var(--purple)" },
        ]
      : trend === "latency"
        ? [
            { key: "ping_ms", label: "Ping", color: "var(--blue)" },
            { key: "jitter_ms", label: "Jitter", color: "#e5b86b" },
          ]
        : [
            {
              key: "network_health_score",
              label: "Health",
              color: "var(--cyan)",
            },
          ];
  return (
    <>
      <PageHeading
        eyebrow={cloud ? "YOUR CLOUD HISTORY" : "SAVED ON THIS DEVICE"}
        title={
          dashboard
            ? "Your network, over time."
            : "A record of your connection."
        }
        description="Find patterns, compare results, and see what’s changing."
      >
        <Button
          variant="outline"
          onClick={exportCsv}
          disabled={busy || !data?.count}
        >
          <Download />
          {busy ? "Working…" : "Export CSV"}
        </Button>
      </PageHeading>
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 18 }}>
        {cloud
          ? "Signed-in account history. Deleting here only removes the cloud copy."
          : "History is saved in local storage on this browser. No sign-in needed. Clearing site data removes it; CSV export keeps a backup."}{" "}
        <Link className="text-cyan" href={cloud ? "/history" : "/settings"}>
          {cloud ? "View browser history" : "Manage browser storage"}
        </Link>
        {!cloud && user && (
          <>
            {" "}
            ·{" "}
            <Link className="text-cyan" href="/history/cloud">
              View cloud history
            </Link>
          </>
        )}
      </p>
      {!cloud && local.error && <Notice error>{local.error}</Notice>}
      <div className="filters">
        <label>
          Date (UTC)
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setLoading(true);
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Connection quality
          <select
            value={quality}
            onChange={(e) => {
              setLoading(true);
              setQuality(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All ratings</option>
            {["Excellent", "Good", "Fair", "Poor"].map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <Button
          variant="ghost"
          onClick={() => {
            if (date || quality || page !== 1) setLoading(true);
            setDate("");
            setQuality("");
            setPage(1);
          }}
        >
          Reset filters
        </Button>
        <Button
          variant="outline"
          onClick={() => setCompare((c) => !c)}
          disabled={selected.length !== 2}
        >
          <GitCompareArrows />
          Compare {selected.length}/2
        </Button>
      </div>
      {error && <Notice error>{error}</Notice>}
      {compare && selected.length === 2 && (
        <section className="panel section-gap">
          <div className="panel-head">
            <h2>Side-by-side comparison</h2>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Close comparison"
              onClick={() => setCompare(false)}
            >
              <X />
            </Button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  {selected.map((r) => (
                    <th key={r.id}>
                      {new Date(r.created_at).toLocaleString()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["Download (Mbps)", "download_mbps"],
                  ["Upload (Mbps)", "upload_mbps"],
                  ["Ping (ms)", "ping_ms"],
                  ["Jitter (ms)", "jitter_ms"],
                  ["Loaded latency (ms)", "loaded_latency_ms"],
                  ["Health (/100)", "network_health_score"],
                ].map(([label, key]) => (
                  <tr key={key}>
                    <td>{label}</td>
                    {selected.map((r) => (
                      <td key={r.id}>
                        {formatMetric(
                          r[key as keyof TestResult] as number | null,
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {loading ? (
        <div className="skeleton" />
      ) : !data?.results.length ? (
        <section className="panel">
          <EmptyState
            title="A fresh start for your network."
            description={
              date || quality
                ? "No results match these filters. Try another date or quality rating."
                : "Run a speed test to begin saving history in this browser."
            }
            action={
              <Button asChild>
                <Link href="/">Run a speed test</Link>
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Performance trends</h2>
                <p>Showing the {data.results.length} results on this page</p>
              </div>
              <select
                aria-label="Trend metric"
                value={trend}
                onChange={(e) => setTrend(e.target.value)}
              >
                <option value="bandwidth">Bandwidth</option>
                <option value="latency">Ping & jitter</option>
                <option value="health">Network health</option>
              </select>
            </div>
            <LazyChart
              data={[...data.results].reverse().map((r) => ({
                ...r,
                label: new Date(r.created_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                }),
              }))}
              series={chartSeries}
              xKey="label"
              unit={
                trend === "bandwidth"
                  ? "Mbps"
                  : trend === "latency"
                    ? "ms"
                    : "/100"
              }
            />
          </section>
          <section className="panel section-gap">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Compare</th>
                    <th>Date</th>
                    <th>Download</th>
                    <th>Upload</th>
                    <th>Ping</th>
                    <th>Jitter</th>
                    <th>Health</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Compare result from ${r.created_at}`}
                          checked={selected.some((s) => s.id === r.id)}
                          disabled={
                            selected.length === 2 &&
                            !selected.some((s) => s.id === r.id)
                          }
                          onChange={(e) =>
                            setSelected((s) =>
                              e.target.checked
                                ? [...s, r]
                                : s.filter((x) => x.id !== r.id),
                            )
                          }
                        />
                      </td>
                      <td>
                        <Link
                          href={`/history/${r.id}${cloud ? "?source=cloud" : ""}`}
                          className="text-cyan"
                        >
                          {new Date(r.created_at).toLocaleString()}
                        </Link>
                      </td>
                      <td>{formatMetric(r.download_mbps)} Mbps</td>
                      <td>{formatMetric(r.upload_mbps)} Mbps</td>
                      <td>{formatMetric(r.ping_ms)} ms</td>
                      <td>{formatMetric(r.jitter_ms)} ms</td>
                      <td>
                        <span
                          className={`rating ${rating(r.network_health_score)}`}
                        >
                          {r.network_health_score} ·{" "}
                          {rating(r.network_health_score)}
                        </span>
                      </td>
                      <td>
                        <div className="table-action">
                          {deleting === r.id ? (
                            <>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => remove(r.id)}
                                disabled={busy}
                              >
                                <Check />
                                Delete
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Keep result"
                                onClick={() => setDeleting(null)}
                              >
                                <X />
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete result"
                              onClick={() => setDeleting(r.id)}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>
                {data.count} results · Page {displayPage} of{" "}
                {Math.max(1, Math.ceil(data.count / 20))}
              </span>
              <div className="table-action">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={displayPage === 1}
                  onClick={() => {
                    setLoading(true);
                    setPage(displayPage - 1);
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={displayPage * 20 >= data.count}
                  onClick={() => {
                    setLoading(true);
                    setPage(displayPage + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
