"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Trophy, Users } from "lucide-react";
import type { CommunityGroup } from "@/types/database";
import { api, formatMetric } from "@/lib/utils";
import { PageHeading, EmptyState, Notice } from "./ui/shared";
import { Button } from "./ui/button";
import { LazyChart } from "./charts/lazy-chart";
export function CommunityView({
  leaderboard = false,
}: {
  leaderboard?: boolean;
}) {
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [isp, setIsp] = useState("");
  const [connection, setConnection] = useState("");
  const [week, setWeek] = useState("");
  const [sort, setSort] = useState<
    "download" | "upload" | "latency" | "health"
  >("download");
  useEffect(() => {
    api<{ groups: CommunityGroup[]; configured: boolean }>("/api/community")
      .then((d) => {
        setGroups(d.groups);
        setConfigured(d.configured);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  const filtered = useMemo(
    () =>
      groups
        .filter(
          (g) =>
            (!region || g.region === region) &&
            (!city || g.city === city) &&
            (!isp || g.isp === isp) &&
            (!connection || g.connection === connection) &&
            (!week || g.week === week),
        )
        .sort((a, b) =>
          sort === "latency" ? a[sort] - b[sort] : b[sort] - a[sort],
        ),
    [groups, region, city, isp, connection, week, sort],
  );
  const trends = useMemo(
    () =>
      Object.values(
        filtered.reduce<
          Record<string, { week: string; tests: number; sum: number }>
        >((acc, g) => {
          const v = acc[g.week] ?? { week: g.week, tests: 0, sum: 0 };
          v.tests += Number(g.tests);
          v.sum += g.download * Number(g.tests);
          acc[g.week] = v;
          return acc;
        }, {}),
      )
        .sort((a, b) => a.week.localeCompare(b.week))
        .map((g) => ({ week: g.week, download: g.sum / g.tests })),
    [filtered],
  );
  return (
    <>
      <PageHeading
        eyebrow="COMMUNITY NETWORK INTELLIGENCE"
        title={
          leaderboard
            ? "Great connections, together."
            : "A wider view of the internet."
        }
        description={
          leaderboard
            ? "Compare qualifying connection groups by their weekly average performance."
            : "Understand community performance through consent-based, aggregated results."
        }
      >
        <Button variant="outline" asChild>
          <Link href="/settings">
            <Users />
            Contribution settings
          </Link>
        </Button>
      </PageHeading>
      <Notice>
        {leaderboard
          ? "This leaderboard ranks aggregate groups, never individual private results. "
          : ""}
        All submissions are browser measured and unverified. Provider and
        location labels are self-reported. Each completed-week group needs at
        least 10 tests from 5 consenting participants.
      </Notice>
      {error && <Notice error>{error}</Notice>}
      <div className="filters">
        {(
          [
            {
              label: "Region",
              key: "region",
              value: region,
              setter: setRegion,
            },
            { label: "City", key: "city", value: city, setter: setCity },
            { label: "Provider", key: "isp", value: isp, setter: setIsp },
            {
              label: "Connection",
              key: "connection",
              value: connection,
              setter: setConnection,
            },
            { label: "Week (UTC)", key: "week", value: week, setter: setWeek },
          ] as const
        ).map((f) => (
          <label key={f.key}>
            {f.label}
            <select value={f.value} onChange={(e) => f.setter(e.target.value)}>
              <option value="">All {f.label.toLowerCase()}</option>
              {[...new Set(groups.map((g) => g[f.key]))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {leaderboard && (
          <label>
            Rank by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="download">Highest download</option>
              <option value="upload">Highest upload</option>
              <option value="latency">Lowest latency</option>
              <option value="health">Best network health</option>
            </select>
          </label>
        )}
      </div>
      {loading ? (
        <div className="skeleton" />
      ) : !filtered.length ? (
        <section className="panel">
          <EmptyState
            title={
              configured
                ? "Good insights need a little community."
                : "Community insights are ready to connect."
            }
            description={
              configured
                ? "No qualifying groups match these filters yet. Statistics appear when the participation threshold is met for a completed week."
                : "Connect Supabase and apply the migration to enable private contributions and aggregated community statistics."
            }
            action={
              <Button variant="outline" asChild>
                <Link href="/settings">Manage contributions</Link>
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>
                {leaderboard
                  ? "Connection group rankings"
                  : "Community performance"}
              </h2>
              <span className="pill">Unverified browser measurements</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {leaderboard && <th>Rank</th>}
                    <th>Provider / location</th>
                    <th>Week</th>
                    <th>Download</th>
                    <th>Upload</th>
                    <th>Latency</th>
                    <th>Health</th>
                    <th>Participation</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((g, i) => (
                    <tr
                      key={`${g.isp}-${g.region}-${g.city}-${g.connection}-${g.week}`}
                    >
                      {leaderboard && (
                        <td>
                          {i === 0 ? (
                            <Trophy size={17} className="text-cyan" />
                          ) : (
                            i + 1
                          )}
                        </td>
                      )}
                      <td>
                        {g.isp}
                        <br />
                        <small>
                          {g.city}, {g.region} · {g.connection}
                        </small>
                      </td>
                      <td>{g.week}</td>
                      <td>{formatMetric(g.download)} Mbps</td>
                      <td>{formatMetric(g.upload)} Mbps</td>
                      <td>{formatMetric(g.latency)} ms</td>
                      <td>{g.health}/100</td>
                      <td>
                        {g.tests} tests
                        <br />
                        <small>{g.participants} participants</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {!leaderboard && (
            <section className="panel section-gap">
              <div className="panel-head">
                <h2>Weekly download trends</h2>
                <p>Weighted by tests in qualifying groups</p>
              </div>
              <LazyChart
                data={trends}
                xKey="week"
                series={[
                  {
                    key: "download",
                    label: "Average download",
                    color: "var(--cyan)",
                  },
                ]}
              />
            </section>
          )}
        </>
      )}
    </>
  );
}
