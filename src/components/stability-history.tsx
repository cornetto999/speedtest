"use client";
import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import type { StabilityReport } from "@/types/speed-test";
import { useLocalHistory } from "@/hooks/use-local-history";
import { deleteLocalResult } from "@/lib/history/local";
import { api, formatMetric } from "@/lib/utils";
import { LazyChart } from "./charts/lazy-chart";
import { Button } from "./ui/button";
import { Notice, EmptyState } from "./ui/shared";
type SavedReport = StabilityReport & { id: string; created_at: string };
export function StabilityHistory({
  revision,
  cloud = false,
}: {
  revision: string;
  cloud?: boolean;
}) {
  const local = useLocalHistory();
  const [cloudReports, setReports] = useState<SavedReport[]>([]);
  const [selected, setSelected] = useState<SavedReport | null>(null);
  const [error, setError] = useState("");
  const [cloudLoading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reports = cloud ? cloudReports : local.history.stability;
  const loading = cloud ? cloudLoading : !local.ready;
  useEffect(() => {
    if (!cloud) return;
    let active = true;
    api<{ results: SavedReport[] }>("/api/stability")
      .then((d) => {
        if (active) setReports(d.results);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision, cloud]);
  const remove = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      if (cloud) await api(`/api/stability?id=${id}`, { method: "DELETE" });
      else deleteLocalResult(id, "stability");
      setReports((rows) => rows.filter((r) => r.id !== id));
      if (selected?.id === id) setSelected(null);
      setDeleting(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel section-gap">
      <div className="panel-head">
        <div>
          <h2>Saved stability sessions</h2>
          <p>
            {cloud
              ? "Your 20 most recent cloud reports"
              : "Monitoring reports saved in this browser"}
          </p>
        </div>
      </div>
      {(error || (!cloud && local.error)) && (
        <Notice error>{error || local.error}</Notice>
      )}
      {loading ? (
        <div className="skeleton" />
      ) : !reports.length ? (
        <EmptyState
          title="Your stability timeline starts here."
          description="Complete a monitoring session with history saving enabled to see it here."
        />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Duration</th>
                  <th>Average</th>
                  <th>Jitter</th>
                  <th>Failed requests</th>
                  <th>Consistency</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        className="text-cyan"
                        onClick={() => setSelected(r)}
                      >
                        {new Date(r.created_at).toLocaleString()}
                      </button>
                    </td>
                    <td>{r.duration_seconds}s</td>
                    <td>{formatMetric(r.average_latency_ms)} ms</td>
                    <td>{formatMetric(r.jitter_ms)} ms</td>
                    <td>{r.failed_requests}</td>
                    <td>{r.stability_score}/100</td>
                    <td>
                      {deleting === r.id ? (
                        <div className="table-action">
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busy}
                            onClick={() => remove(r.id)}
                          >
                            Delete
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Keep report"
                            onClick={() => setDeleting(null)}
                          >
                            <X />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete stability report"
                          onClick={() => setDeleting(r.id)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selected && (
            <>
              <div className="panel-head">
                <h3>
                  Session from {new Date(selected.created_at).toLocaleString()}
                </h3>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Close saved session"
                  onClick={() => setSelected(null)}
                >
                  <X />
                </Button>
              </div>
              <LazyChart
                data={selected.measurements.map((s) => ({ ...s }))}
                series={[
                  {
                    key: "latency",
                    label: "HTTP round trip",
                    color: "var(--cyan)",
                  },
                ]}
                unit="ms"
              />
              <p className="network-note">
                Min {formatMetric(selected.min_latency_ms)} ms · Max{" "}
                {formatMetric(selected.max_latency_ms)} ms ·{" "}
                {selected.interruptions} interruption episodes · Failed probes
                are not packet loss.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
