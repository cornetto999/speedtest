import {
  appFeeds,
  compareIncidents,
  providerOutages,
  topAppIncident,
  type OutageReport,
} from "@/lib/outages";

async function readFeed(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Outage feed unavailable");
  return response.json();
}

async function loadReport(): Promise<OutageReport> {
  const checkedAt = Date.now();
  const until = Math.floor(checkedAt / 1000);
  const query = new URLSearchParams({
    entityType: "asn",
    relatedTo: "country/PH",
    limit: "500",
    from: String(until - 86400),
    until: String(until),
  });
  const [providers, results] = await Promise.all([
    readFeed(
      `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?${query}`,
    )
      .then(providerOutages)
      .catch(() => null),
    Promise.allSettled(
      appFeeds.map(async (feed) =>
        topAppIncident(
          feed,
          await readFeed(`${feed.url}/api/v2/incidents.json`),
          checkedAt,
        ),
      ),
    ),
  ]);
  const apps = results
    .flatMap((result) =>
      result.status === "fulfilled" && result.value ? [result.value] : [],
    )
    .sort(compareIncidents)
    .slice(0, 3)
    .map((entry) => entry.item);
  const unavailableApps = results.flatMap((result, i) =>
    result.status === "rejected" ? [appFeeds[i].name] : [],
  );
  return { checkedAt, providers, apps, unavailableApps };
}

// Share concurrent requests and bound the age of the complete snapshot, including failures.
let cached: { expires: number; report: Promise<OutageReport> } | undefined;
export async function GET() {
  if (!cached || cached.expires <= Date.now()) {
    cached = { expires: Date.now() + 300000, report: loadReport() };
  }
  const report = await cached.report;
  if (report.providers === null || report.unavailableApps.length) {
    cached.expires = Math.min(cached.expires, report.checkedAt + 60000);
  }
  return Response.json(report, { headers: { "Cache-Control": "no-store" } });
}
