"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe2,
  LocateFixed,
  MapPin,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { api } from "@/lib/utils";
import { canTest } from "@/lib/directory/catalog";
import { groupDestinations, originCities } from "@/lib/directory/proximity";
import { deviceLocation, useNearbyLocation } from "@/hooks/use-nearby-location";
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
  const { origin, locate, locating, error, chooseCity } = useNearbyLocation();
  const cities = useMemo(
    () => originCities(directory?.servers ?? []),
    [directory],
  );
  const location =
    typeof origin === "string" && !cities.includes(origin) ? null : origin;
  const groups = useMemo(
    () => groupDestinations(directory?.servers ?? [], location),
    [directory, location],
  );
  const closest = groups[0]?.rows[0];
  const localCount = groups[0]?.rows.filter((row) => row.sameCity).length ?? 0;
  const {
    network,
    server,
    servers,
    serversLoading,
    serversError,
    retryServers,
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
      <div className="test-origin">
        <div className="test-device">
          <DeviceIcon size={22} className="text-cyan" aria-hidden="true" />
          <div>
            <span className="test-context-label">Your device</span>
            <strong>{network?.device ?? "Detecting device…"}</strong>
            <p>{deviceDetails || "Device details unavailable"}</p>
          </div>
        </div>
        <label htmlFor="isp-location" className="test-context-label">
          <MapPin size={12} aria-hidden="true" /> Sort ISPs near
        </label>
        <select
          id="isp-location"
          disabled={test.running}
          value={
            typeof location === "string"
              ? location
              : location
                ? deviceLocation
                : ""
          }
          onChange={(e) => chooseCity(e.target.value)}
        >
          <option value="">All locations</option>
          {location && typeof location !== "string" && (
            <option value={deviceLocation}>Current location</option>
          )}
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="locate-button"
          disabled={test.running || locating}
          onClick={locate}
        >
          <LocateFixed size={14} aria-hidden="true" />
          {locating ? "Locating…" : "Use my location"}
        </button>
        {error && (
          <p className="test-context-note" role="status">
            {error}
          </p>
        )}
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
            (!servers.length && !groups.length)
          }
          aria-describedby="test-server-hint isp-directory-hint"
          onChange={(event) => {
            if (event.target.value.startsWith("isp:")) {
              const id = event.target.value.slice(4);
              if (directory?.servers.some((s) => s.id === id))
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
          {groups.map(({ label, rows }) => (
            <optgroup key={label} label={label}>
              {rows.map(({ server: s, km, sameCity }) => (
                <option key={s.id} value={`isp:${s.id}`}>
                  {s.provider.provider_name} · {s.city}
                  {sameCity
                    ? " · Local"
                    : km !== null
                      ? ` · ${km < 1 ? "<1" : "~" + Math.round(km)} km`
                      : ""}{" "}
                  · #{s.ookla_server_id}
                  {canTest(s) ? "" : " · Unverified"}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <div className="test-server-help">
          <span
            id="test-server-hint"
            role={serversError ? "status" : undefined}
          >
            {serverHint}
            {serversError && !serversLoading && (
              <button
                type="button"
                disabled={test.running}
                onClick={retryServers}
              >
                Retry
              </button>
            )}
          </span>
          <Link href="/servers" aria-label="View test server details">
            Explore ISPs
          </Link>
        </div>
        {location && closest && (closest.sameCity || closest.km !== null) && (
          <p className="closest-isp" role="status">
            <MapPin size={14} aria-hidden="true" />
            <span>
              {closest.sameCity
                ? `${localCount} matching ${localCount === 1 ? "destination" : "destinations"} in ${location}`
                : closest.km !== null &&
                  `Closest · ${closest.server.provider.provider_name} · ${closest.server.city} · ${closest.km < 1 ? "<1" : "~" + Math.round(closest.km)} km`}
            </span>
          </p>
        )}
        <p className="test-context-note" id="isp-directory-hint">
          {directoryError
            ? "ISP directory unavailable. Open Explore ISPs to retry."
            : directory
              ? `${directory.servers.length} ISP destinations. Choose one to compare.${location && closest?.km != null ? " Distances are approximate." : ""}`
              : "Loading Philippine ISP destinations…"}
        </p>
      </div>
    </div>
  );
}
