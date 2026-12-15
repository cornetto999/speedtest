import { z } from "zod";

export const appFeeds = [
  { name: "Discord", logo: "discord.png", url: "https://discordstatus.com" },
  { name: "GitHub", logo: "github.ico", url: "https://www.githubstatus.com" },
  { name: "OpenAI", logo: "openai.png", url: "https://status.openai.com" },
  { name: "Zoom", logo: "zoom.ico", url: "https://www.zoomstatus.com" },
  { name: "Reddit", logo: "reddit.png", url: "https://www.redditstatus.com" },
  { name: "Dropbox", logo: "dropbox.png", url: "https://status.dropbox.com" },
  {
    name: "Cloudflare",
    logo: "cloudflare.png",
    url: "https://www.cloudflarestatus.com",
  },
];

// IODA's country association also includes foreign transit and hosting networks.
// Only match recognized operator organizations from the PH feed.
const providers: [RegExp, string, string][] = [
  [/^(pldt\b|philippine long distance telephone)/i, "PLDT", "pldt.png"],
  [/^globe telecom\b/i, "Globe Telecom", "globe.png"],
  [/^smart communications\b/i, "Smart", "smart.ico"],
  [/^converge ict\b/i, "Converge ICT", "converge.png"],
  [/^dito telecommunity\b/i, "DITO", "dito.png"],
  [/^sky\s?cable\b/i, "Sky Cable", "sky.png"],
  [/^streamtech systems technologies\b/i, "Streamtech", "streamtech.png"],
  [/^infinivan\b/i, "InfiniVAN", "infinivan.png"],
  [/^eastern telecommunications philippines\b/i, "Eastern", "eastern.png"],
  [/^parasat cable\b/i, "Parasat", "parasat.jpg"],
  [/^radius telecom/i, "Radius Telecoms", "radius.png"],
];

export interface OutageItem {
  name: string;
  logo: string;
  url: string;
  detail: string;
  status:
    "Detected" | "Investigating" | "Identified" | "Monitoring" | "Resolved";
}

export interface OutageReport {
  checkedAt: number;
  providers: OutageItem[] | null;
  apps: OutageItem[];
  unavailableApps: string[];
}

const networkSummary = z.object({
  error: z.null(),
  data: z.array(
    z.object({
      entity: z.object({
        code: z.string().regex(/^\d+$/),
        type: z.literal("asn"),
        attrs: z.object({ org: z.string().nullish() }).nullish(),
      }),
      event_cnt: z.number().int().nonnegative(),
      scores: z.object({ overall: z.number().nonnegative() }),
    }),
  ),
});

export function providerOutages(raw: unknown) {
  const totals = new Map<
    string,
    { logo: string; events: number; score: number }
  >();
  for (const { entity, event_cnt, scores } of networkSummary.parse(raw).data) {
    const provider = providers.find(([pattern]) =>
      pattern.test(entity.attrs?.org?.trim() ?? ""),
    );
    if (!provider || !event_cnt || !scores.overall) continue;
    const [, name, logo] = provider;
    const total = totals.get(name) ?? { logo, events: 0, score: 0 };
    total.events += event_cnt;
    total.score += scores.overall;
    totals.set(name, total);
  }
  return [...totals]
    .sort(([, a], [, b]) => b.score - a.score)
    .slice(0, 3)
    .map(([name, { logo, events }]): OutageItem => ({
      name,
      logo,
      url: "https://ioda.inetintel.cc.gatech.edu/country/PH",
      detail: `${events} network ${events === 1 ? "signal" : "signals"}`,
      status: "Detected",
    }));
}

const statusLabels = {
  investigating: "Investigating",
  identified: "Identified",
  monitoring: "Monitoring",
  resolved: "Resolved",
} as const;
const incidentFeed = z.object({
  incidents: z.array(
    z.object({
      name: z.string().trim().min(1),
      status: z.string(),
      impact: z.string(),
      created_at: z.iso.datetime({ offset: true }),
      resolved_at: z.iso.datetime({ offset: true }).nullish(),
    }),
  ),
});
const impacts = ["none", "minor", "major", "critical"];

export function topAppIncident(
  feed: (typeof appFeeds)[number],
  raw: unknown,
  now: number,
) {
  return (
    incidentFeed
      .parse(raw)
      .incidents.flatMap((incident) => {
        if (
          !Object.hasOwn(statusLabels, incident.status) ||
          !impacts.includes(incident.impact)
        )
          return [];
        const status =
          statusLabels[incident.status as keyof typeof statusLabels];
        const started = Date.parse(incident.created_at);
        const ended = incident.resolved_at
          ? Date.parse(incident.resolved_at)
          : started;
        if (started > now || (status === "Resolved" && ended < now - 86400000))
          return [];
        const item: OutageItem = { ...feed, detail: incident.name, status };
        const rank =
          (status === "Resolved" ? 0 : 4) + impacts.indexOf(incident.impact);
        return [{ item, rank, started }];
      })
      .sort(compareIncidents)[0] ?? null
  );
}

export function compareIncidents(
  a: { rank: number; started: number },
  b: { rank: number; started: number },
) {
  return b.rank - a.rank || b.started - a.started;
}
