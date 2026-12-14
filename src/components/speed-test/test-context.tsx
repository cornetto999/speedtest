"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe2, Monitor, Smartphone, Tablet } from "lucide-react";
import { useApp } from "@/components/providers";
import { api } from "@/lib/utils";
import { canTest } from "@/lib/directory/catalog";
import type { DirectoryResponse } from "@/lib/directory/schema";

export function TestContext() {
  const router = useRouter();
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [directoryError, setDirectoryError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<DirectoryResponse>("/api/isp-directory", { signal: controller.signal })
      .then(setDirectory)
      .catch(() => {
        if (!controller.signal.aborted) setDirectoryError(true);
      });
    return () => controller.abort();
  }, []);
  const destinations = [...(directory?.servers ?? [])].sort(
    (a, b) =>
      a.provider.provider_name.localeCompare(b.provider.provider_name) ||
      a.city.localeCompare(b.city),
  );
  const {
    network,
    server,
    servers,
    serversLoading,
    serversError,
    selectServer,
    test,
  } = useApp();
  const DeviceIcon =
    network?.deviceType === "phone"
      ? Smartphone
      : network?.deviceType === "tablet"
        ? Tablet
        : Monitor;
  const deviceDetails = [network?.os, network?.browser]
    .filter(Boolean)
    .join(" · ");
  const serverHint = serversLoading
    ? "Loading available servers…"
    : test.running
      ? "Available after this test"
      : serversError
        ? serversError
        : servers.length === 0
          ? "No active servers available"
          : `${servers.length} available ${servers.length === 1 ? "server" : "servers"}`;
  return (
    <div className="test-server-row test-context">
      <div className="test-device">
        <DeviceIcon size={22} className="text-cyan" aria-hidden="true" />
        <div>
          <span className="test-context-label">Your device</span>
          <strong>{network?.device ?? "Detecting device…"}</strong>
          <p>{deviceDetails || "Device details unavailable"}</p>
        </div>
      </div>
      <div className="test-server-picker">
        <label htmlFor="test-server" className="test-context-label">
          <Globe2 size={12} aria-hidden="true" />
          Test server
        </label>
        <select
          id="test-server"
          value={servers.length ? server.id : ""}
          disabled={
            test.running ||
            serversLoading ||
            (!servers.length && !destinations.length)
          }
          aria-describedby="test-server-hint"
          onChange={(event) => {
            if (event.target.value.startsWith("isp:")) {
              const id = event.target.value.slice(4);
              if (destinations.some((s) => s.id === id))
                router.push(`/compare?servers=${id}`);
              return;
            }
            const selected = servers.find((s) => s.id === event.target.value);
            if (selected) selectServer(selected);
          }}
        >
          {!servers.length && <option value="">No servers available</option>}
          <optgroup label="Browser speed test">
            {servers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.city ? ` · ${s.city}` : ""}
              </option>
            ))}
          </optgroup>
          {!!destinations.length && (
            <optgroup label="Philippine ISP destinations · opens comparison">
              {destinations.map((s) => (
                <option key={s.id} value={`isp:${s.id}`}>
                  {s.provider.provider_name} · {s.city} · #{s.ookla_server_id}
                  {canTest(s) ? "" : " · Unverified"}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <div className="test-server-help">
          <span
            id="test-server-hint"
            role={serversError ? "status" : undefined}
          >
            {serverHint}
          </span>
          <Link href="/servers" aria-label="View test server details">
            Explore ISPs
          </Link>
        </div>
        <p className="test-context-note">
          {directoryError
            ? "ISP directory unavailable. Open Explore ISPs to retry."
            : directory
              ? `${destinations.length} ISP destinations listed. Choose one to open its comparison.`
              : "Loading Philippine ISP destinations…"}
        </p>
      </div>
    </div>
  );
}
