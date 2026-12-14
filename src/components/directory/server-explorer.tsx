"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Search,
  MapPin,
  ArrowUpRight,
  RefreshCw,
  SlidersHorizontal,
  Globe2,
  Check,
  Layers3,
  Server,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice, PageHeading } from "@/components/ui/shared";
import { CompatibleServers } from "@/components/compatible-servers";
import {
  canTest,
  filterDirectory,
  serverStatus,
  type DirectoryFilters,
} from "@/lib/directory/catalog";
import type { DirectoryResponse, ExplorerServer } from "@/lib/directory/schema";
import { api, formatMetric } from "@/lib/utils";
const defaults: DirectoryFilters = {
  query: "",
  provider: "",
  providerId: "",
  region: "",
  province: "",
  city: "",
  status: "",
  priorityOnly: false,
};
const providerGroups = [
  "All providers",
  "Globe",
  "Smart",
  "PLDT",
  "DITO",
  "Converge",
  "Sky",
  "RISE",
  "Asian Vision",
  "Regional ISPs",
];
const displayDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not checked";
export function ServerExplorer({ initial }: { initial: DirectoryResponse }) {
  const [directory, setDirectory] = useState(initial),
    [filters, setFilters] = useState(defaults),
    [tab, setTab] = useState<"directory" | "browser">("directory"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<string[]>([]),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState("");
  const update = <K extends keyof DirectoryFilters>(
    key: K,
    value: DirectoryFilters[K],
  ) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "region"
        ? { province: "", city: "" }
        : key === "province"
          ? { city: "" }
          : {}),
    }));
    setPage(1);
  };
  const results = filterDirectory(directory.servers, filters);
  const pages = Math.max(1, Math.ceil(results.length / 18)),
    current = Math.min(page, pages);
  const providers = [
    ...new Map(
      directory.servers.map((s) => [s.provider_id, s.provider]),
    ).values(),
  ].sort((a, b) => a.provider_name.localeCompare(b.provider_name));
  const regions = [
    ...new Set(directory.servers.flatMap((s) => (s.region ? [s.region] : []))),
  ].sort();
  const provinces = [
    ...new Set(
      directory.servers
        .filter(
          (s) =>
            !filters.region ||
            (filters.region === "unknown"
              ? !s.region
              : s.region === filters.region),
        )
        .flatMap((s) => (s.province ? [s.province] : [])),
    ),
  ].sort();
  const cities = [
    ...new Set(
      directory.servers
        .filter(
          (s) =>
            (!filters.region ||
              (filters.region === "unknown"
                ? !s.region
                : s.region === filters.region)) &&
            (!filters.province ||
              (filters.province === "unknown"
                ? !s.province
                : s.province === filters.province)),
        )
        .map((s) => s.city),
    ),
  ].sort();
  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id)
        ? s.filter((x) => x !== id)
        : s.length < 4
          ? [...s, id]
          : s,
    );
  const refresh = async () => {
    setRefreshing(true);
    setError("");
    try {
      setDirectory(await api<DirectoryResponse>("/api/isp-directory"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="PHILIPPINE SERVER EXPLORER"
        title="Every network. A new perspective."
        description="Discover national networks and the independent ISPs connecting your community."
      >
        <Button
          variant="outline"
          size="sm"
          onClick={refresh}
          disabled={refreshing}
        >
          <RefreshCw size={14} />
          {refreshing ? "Refreshing…" : "Refresh status"}
        </Button>
      </PageHeading>
      <div className="directory-stats">
        {[
          {
            icon: Server,
            value: directory.counts.servers,
            label: "Catalog servers",
          },
          {
            icon: Building2,
            value: directory.counts.providers,
            label: "Provider names",
          },
          {
            icon: MapPin,
            value: directory.counts.cities,
            label: "Published locations",
          },
          {
            icon: Check,
            value: directory.servers.filter((s) => canTest(s)).length,
            label: "Verified for testing",
          },
        ].map(({ icon: Icon, value, label }) => (
          <div className="panel directory-stat" key={label}>
            <Icon />
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="directory-tabs" aria-label="Server collections">
        <button
          className={tab === "directory" ? "selected" : ""}
          onClick={() => setTab("directory")}
          aria-pressed={tab === "directory"}
        >
          <Globe2 size={15} /> Philippine directory
        </button>
        <button
          className={tab === "browser" ? "selected" : ""}
          onClick={() => setTab("browser")}
          aria-pressed={tab === "browser"}
        >
          <Layers3 size={15} /> Browser test servers
        </button>
        <Link
          href={`/compare${selected.length ? `?servers=${selected.join(",")}` : ""}`}
        >
          Compare networks{" "}
          {selected.length > 0 && <span>{selected.length}/4</span>}
          <ArrowUpRight size={14} />
        </Link>
      </div>
      {tab === "browser" ? (
        <CompatibleServers />
      ) : (
        <>
          <div className="directory-provenance">
            <span className="status-dot" />
            <p>
              Discovery snapshot ·{" "}
              <strong>{directory.source.snapshot_date}</strong> ·{" "}
              {directory.source.kind === "licensed_feed"
                ? "Configured licensed feed"
                : "Independent directory reference"}
              . Listing does not establish availability or test compatibility.
            </p>
            <a href={directory.source.url} target="_blank" rel="noreferrer">
              View source <ArrowUpRight size={12} />
            </a>
          </div>
          {(error || directory.warning) && (
            <Notice error={!!error}>{error || directory.warning}</Notice>
          )}
          <section
            className="panel directory-filter-panel"
            aria-label="Filter Philippine servers"
          >
            <div className="directory-search">
              <Search size={18} />
              <input
                aria-label="Search Philippine servers"
                placeholder="Search ISP, city, server ID, or hostname…"
                value={filters.query}
                onChange={(e) => update("query", e.target.value)}
              />
              <SlidersHorizontal size={17} />
            </div>
            <div className="provider-chips">
              {providerGroups.map((group, i) => (
                <button
                  key={group}
                  className={
                    filters.provider === (i ? group : "") ? "selected" : ""
                  }
                  aria-pressed={filters.provider === (i ? group : "")}
                  onClick={() => {
                    update("provider", i ? group : "");
                    update("providerId", "");
                  }}
                >
                  {group}
                </button>
              ))}
            </div>
            <div className="directory-filters">
              <label>
                Exact provider
                <select
                  value={filters.providerId}
                  onChange={(e) => update("providerId", e.target.value)}
                >
                  <option value="">All {providers.length} providers</option>
                  {providers.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.provider_name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Region
                <select
                  value={filters.region}
                  onChange={(e) => update("region", e.target.value)}
                >
                  <option value="">All regions</option>
                  {regions.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                  <option value="unknown">Not supplied</option>
                </select>
              </label>
              <label>
                Province
                <select
                  value={filters.province}
                  onChange={(e) => update("province", e.target.value)}
                >
                  <option value="">All provinces</option>
                  {provinces.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                  <option value="unknown">
                    Not supplied / independent city
                  </option>
                </select>
              </label>
              <label>
                City / locality
                <select
                  value={filters.city}
                  onChange={(e) => update("city", e.target.value)}
                >
                  <option value="">All locations</option>
                  {cities.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={filters.status}
                  onChange={(e) => update("status", e.target.value)}
                >
                  <option value="">Any status</option>
                  {["Online", "Offline", "Unverified", "Maintenance"].map(
                    (r) => (
                      <option key={r}>{r}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <div className="directory-filter-footer">
              <label>
                <input
                  type="checkbox"
                  checked={filters.priorityOnly}
                  onChange={(e) => update("priorityOnly", e.target.checked)}
                />
                Priority areas only
              </label>
              <button
                onClick={() => {
                  setFilters(defaults);
                  setPage(1);
                }}
              >
                Reset filters
              </button>
            </div>
          </section>
          <div className="directory-results-heading">
            <p>
              <strong>{results.length}</strong> matching servers{" "}
              <span>· Mindanao priority locations first</span>
            </p>
            <span>Choose up to 4 destinations to compare</span>
          </div>
          {results.length ? (
            <div className="directory-grid">
              {results.slice((current - 1) * 18, current * 18).map((server) => (
                <ServerCard
                  key={server.id}
                  server={server}
                  selected={selected.includes(server.id)}
                  disabled={
                    selected.length >= 4 && !selected.includes(server.id)
                  }
                  onToggle={() => toggle(server.id)}
                />
              ))}
            </div>
          ) : (
            <section className="panel empty-state">
              <Search size={28} />
              <h2>No matching catalog entries</h2>
              <p>
                Try another place or provider. Missing locations are not
                represented by invented servers.
              </p>
            </section>
          )}
          <div className="pagination">
            <span>
              Page {current} of {pages} · {results.length} results
            </span>
            <div className="table-action">
              <Button
                variant="outline"
                size="sm"
                disabled={current <= 1}
                onClick={() => setPage(current - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={current >= pages}
                onClick={() => setPage(current + 1)}
              >
                Next
              </Button>
            </div>
          </div>
          <Notice>
            Ookla destinations use an authorized Ookla test integration. Browser
            speed tests use their own compatible servers. An online status and
            latency describe the most recent check from the named test agent,
            not every user’s route.
          </Notice>
          <p className="directory-footnote">
            Province and region are supplied only where a sourced city match is
            available. Unknown and ambiguous locations remain unassigned.
            Geographic reference:{" "}
            <a
              href="https://psa.gov.ph/classification/psgc"
              target="_blank"
              rel="noreferrer"
            >
              Philippine Statistics Authority (CC BY 4.0)
            </a>
            . <Link href="/servers/admin">Directory administration</Link>
          </p>
        </>
      )}
    </>
  );
}
function ServerCard({
  server,
  selected,
  disabled,
  onToggle,
}: {
  server: ExplorerServer;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const status = serverStatus(server),
    ready = canTest(server),
    initials = server.provider.provider_name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  return (
    <article
      className={`panel directory-card ${selected ? "is-selected" : ""}`}
    >
      <div className="directory-card-heading">
        <div className="provider-monogram" aria-hidden="true">
          {initials}
        </div>
        <div>
          <h2>{server.provider.provider_name}</h2>
          <p>
            <MapPin size={12} />
            {server.city}
          </p>
        </div>
        <span className={`server-status status-${status.toLowerCase()}`}>
          <i />
          {status}
        </span>
      </div>
      <dl className="directory-server-details">
        <div>
          <dt>Province</dt>
          <dd>{server.province ?? "Not supplied / independent city"}</dd>
        </div>
        <div>
          <dt>Region</dt>
          <dd>{server.region ?? "Not supplied"}</dd>
        </div>
        <div>
          <dt>Server ID</dt>
          <dd>#{server.ookla_server_id}</dd>
        </div>
        <div>
          <dt>Hostname</dt>
          <dd className="server-host">
            {server.host}:{server.port}
          </dd>
        </div>
        <div>
          <dt>Last measured latency</dt>
          <dd>
            {server.availability?.is_available
              ? `${formatMetric(server.availability.latency_ms)} ms`
              : "Not measured"}
          </dd>
        </div>
        <div>
          <dt>Last checked</dt>
          <dd>{displayDate(server.last_checked_at)}</dd>
        </div>
      </dl>
      {server.availability && (
        <p className="directory-agent-label">
          Check source: {server.availability.measurement_source}
        </p>
      )}
      <div className="directory-card-bottom">
        <span>
          {server.administrative_status === "retired"
            ? "Retired from latest catalog"
            : ready
              ? "Authorized protocol verified"
              : "Verification required to test"}
        </span>
        <Button
          variant={selected ? "default" : "outline"}
          size="sm"
          disabled={disabled}
          aria-pressed={selected}
          onClick={onToggle}
        >
          {selected ? (
            <>
              <Check size={12} />
              Added
            </>
          ) : (
            "Compare"
          )}
        </Button>
      </div>
      <a
        className="catalog-source-link"
        href={`${server.source_url}#id-${server.ookla_server_id}`}
        target="_blank"
        rel="noreferrer"
      >
        Catalog source <ArrowUpRight size={10} />
      </a>
    </article>
  );
}
