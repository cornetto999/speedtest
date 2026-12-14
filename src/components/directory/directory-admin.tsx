"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { PageHeading, Notice } from "@/components/ui/shared";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/utils";
import { acquireMeasurement } from "@/lib/network/lock";
import type { DirectoryResponse } from "@/lib/directory/schema";
interface AdminState {
  directory: DirectoryResponse;
  agent: { ready: boolean; measurement_source: string; busy: boolean } | null;
  database: boolean;
}
export function DirectoryAdmin() {
  const [state, setState] = useState<AdminState | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState(""),
    [largeRetirement, setLargeRetirement] = useState(false);
  const load = async () =>
    setState(await api<AdminState>("/api/admin/directory"));
  useEffect(() => {
    let active = true;
    api<AdminState>("/api/admin/directory")
      .then((s) => {
        if (active) setState(s);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const action = async (body: Record<string, unknown>) => {
    const release = body.action === "verify" ? acquireMeasurement() : () => {};
    if (!release) {
      setError("Finish the active network test first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage(
      body.action === "verify"
        ? "Running a full protocol test from the configured agent. This transfers real test data…"
        : "Updating the catalog…",
    );
    try {
      await api("/api/admin/directory", {
        method: "POST",
        body: JSON.stringify(body),
      });
      await load();
      setMessage("Operation completed. The catalog is up to date.");
    } catch (e) {
      setError((e as Error).message);
      setMessage("");
    } finally {
      setBusy(false);
      release();
    }
  };
  const matches =
    state?.directory.servers
      .filter((s) =>
        `${s.ookla_server_id} ${s.city} ${s.provider.provider_name} ${s.host}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .slice(0, 40) ?? [];
  return (
    <>
      <PageHeading
        eyebrow="DIRECTORY ADMINISTRATION"
        title="Keep the catalog trustworthy."
        description="Import metadata, verify actual protocol support, and manage maintenance."
      />
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {!state ? (
        <section className="panel comparison-setup">
          <ShieldCheck className="text-cyan" />
          <h2>Administrator access required</h2>
          <p>
            This page uses an authenticated account explicitly listed by the
            operator. Database credentials and job secrets stay on the server.
          </p>
          <Button asChild>
            <Link href="/auth">Sign in</Link>
          </Button>
          <p className="directory-footnote">
            Operator setup: apply the directory migration and follow
            docs/ISP_DIRECTORY.md in the project.
          </p>
        </section>
      ) : (
        <>
          <section className="panel comparison-controls">
            <h2>Catalog synchronization</h2>
            <p>
              Current snapshot: {state.directory.source.snapshot_date} ·{" "}
              {state.directory.counts.servers} IDs ·{" "}
              {state.database ? "Database imported" : "Bundled catalog only"}
            </p>
            <label className="comparison-fallback">
              <input
                type="checkbox"
                checked={largeRetirement}
                onChange={(e) => setLargeRetirement(e.target.checked)}
                disabled={busy}
              />
              Allow retirement of more than 20% of current servers after source
              review
            </label>
            <Button
              disabled={busy}
              onClick={() =>
                action({
                  action: "sync",
                  allow_large_retirement: largeRetirement,
                })
              }
            >
              <RefreshCw />
              Import latest catalog
            </Button>
            <p className="directory-footnote">
              Removed servers are flagged as retired. Their history remains.
              Changed endpoints require fresh protocol verification.
            </p>
          </section>
          <Notice>
            {state.agent
              ? `Authorized agent: ${state.agent.measurement_source}. Verification runs a full speed test and enables the endpoint for 24 hours.`
              : "No authorized Ookla agent is connected. Metadata imports are available; measurement verification stays disabled."}
          </Notice>
          <label className="comparison-add">
            Find a server to manage
            <input
              placeholder="Provider, server ID, city, or host"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="panel table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Server</th>
                  <th>Host</th>
                  <th>Verification</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.provider.provider_name}
                      <br />
                      <small>
                        #{s.ookla_server_id} · {s.city}
                      </small>
                    </td>
                    <td>
                      {s.host}:{s.port}
                    </td>
                    <td>
                      {s.administrative_status} · {s.verification_status}
                      <br />
                      <small>
                        {s.verification_expires_at
                          ? `Expires ${new Date(s.verification_expires_at).toLocaleString()}`
                          : "No current verification"}
                      </small>
                    </td>
                    <td>
                      <div className="table-action">
                        <Button
                          size="sm"
                          disabled={
                            busy ||
                            !state.agent ||
                            !state.database ||
                            s.administrative_status !== "active"
                          }
                          onClick={() =>
                            action({ action: "verify", server_id: s.id })
                          }
                        >
                          Verify with full test
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            busy ||
                            !state.database ||
                            s.administrative_status === "retired"
                          }
                          onClick={() =>
                            action({
                              action: "maintenance",
                              server_id: s.id,
                              maintenance:
                                s.administrative_status !== "maintenance",
                            })
                          }
                        >
                          {s.administrative_status === "maintenance"
                            ? "Restore"
                            : "Maintenance"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="directory-footnote">
            Showing up to 40 matches. Narrow the search to find a specific
            server. Restored endpoints must pass verification again.
          </p>
        </>
      )}
    </>
  );
}
