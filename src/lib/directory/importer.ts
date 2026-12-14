import { createHash } from "node:crypto";
import { load } from "cheerio";
import { z } from "zod";
import geography from "../../data/psgc-cities.json";
import { normalizePlace, providerGroup } from "./catalog";
import {
  discoveredServerSchema,
  type DiscoveredServer,
  type DirectorySnapshot,
  type ISPProvider,
} from "./schema";
export const DIRECTORY_URL = "https://linuxspeedtest.com/servers/philippines/";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function stableId(value: string) {
  const hex = digest(`signalpulse:${value}`);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
export function parseDirectoryPage(html: string, url: string) {
  const $ = load(html),
    rows: DiscoveredServer[] = [];
  const heading = $("h1").first().text().trim();
  const city = heading.match(/^Speedtest servers in (.+), Philippines$/)?.[1];
  const dateText = $("main")
    .text()
    .match(/List date\s*(\d{1,2} [A-Za-z]+ \d{4})/)?.[1];
  if (!dateText || !Number.isFinite(Date.parse(dateText)))
    throw new Error("Catalog snapshot date missing; import stopped.");
  const snapshotDate = new Date(dateText + " UTC").toISOString().slice(0, 10);
  $("table").each((_, table) => {
    const headers = $(table)
      .find("thead th")
      .map((_, h) => $(h).text().trim())
      .get();
    if (
      !headers.includes("ID") ||
      !headers.includes("Host") ||
      !headers.includes("Provider")
    )
      return;
    $(table)
      .find("tbody tr")
      .each((_, row) => {
        const cells = $(row)
          .find("td")
          .map((_, cell) => $(cell).text().trim())
          .get();
        const get = (key: string) => cells[headers.indexOf(key)];
        const endpoint = get("Host")?.match(/^([a-zA-Z0-9.-]+):(\d{1,5})$/);
        if (!endpoint) throw new Error("Invalid catalog host; import stopped.");
        rows.push(
          discoveredServerSchema.parse({
            ookla_server_id: Number(get("ID")),
            provider_name: get("Provider"),
            city: get("City") ?? city,
            host: endpoint[1].toLowerCase(),
            port: Number(endpoint[2]),
            country: "Philippines",
            source_url: url,
          }),
        );
      });
  });
  const links = [
    ...new Set(
      $("main a[href]")
        .map((_, a) => {
          const u = new URL($(a).attr("href")!, url);
          u.hash = "";
          return u.origin === "https://linuxspeedtest.com" &&
            /^\/servers\/philippines\/[^/]+\/$/.test(u.pathname)
            ? u.href
            : "";
        })
        .get()
        .filter(Boolean),
    ),
  ];
  const counts = $("main")
    .text()
    .match(/(\d+) servers in (\d+) cities, run by (\d+) providers/);
  return {
    rows,
    links,
    snapshotDate,
    expected: counts
      ? {
          servers: Number(counts[1]),
          cities: Number(counts[2]),
          providers: Number(counts[3]),
        }
      : null,
  };
}
export function buildSnapshot(
  rows: DiscoveredServer[],
  source: DirectorySnapshot["source"],
): DirectorySnapshot {
  const unique = new Map<number, DiscoveredServer>();
  for (const raw of rows) {
    const row = discoveredServerSchema.parse(raw),
      previous = unique.get(row.ookla_server_id);
    if (
      previous &&
      ["provider_name", "city", "host", "port"].some(
        (k) =>
          previous[k as keyof DiscoveredServer] !==
          row[k as keyof DiscoveredServer],
      )
    )
      throw new Error(`Conflicting server ID ${row.ookla_server_id}.`);
    unique.set(row.ookla_server_id, row);
  }
  const providerNames = [
    ...new Set([...unique.values()].map((r) => r.provider_name)),
  ].sort();
  const providers: ISPProvider[] = providerNames.map((name) => ({
    id: stableId(`provider:${name}`),
    provider_name: name,
    provider_slug: `${name
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${digest(name).slice(0, 8)}`,
    logo_url: null,
    website_url: null,
    provider_category: [
      "Globe",
      "Smart",
      "PLDT",
      "DITO",
      "Converge",
      "Sky",
    ].includes(providerGroup(name))
      ? "major_network"
      : "regional_or_independent",
    is_active: true,
  }));
  const providerMap = new Map(providers.map((p) => [p.provider_name, p.id]));
  const servers = [...unique.values()]
    .sort((a, b) => a.ookla_server_id - b.ookla_server_id)
    .map((row) => {
      // Only explicitly named cities and a small set of unique metropolitan names are enriched.
      const qualified =
        /city/i.test(row.city) ||
        [
          "Manila",
          "Makati",
          "Pasig",
          "Cagayan de Oro",
          "Davao",
          "Mandaue",
          "Tagum",
          "Digos",
          "Koronadal",
          "Kidapawan",
          "Dumaguete",
          "Tagbilaran",
          "General Santos",
        ].includes(row.city);
      const matches = qualified
        ? geography.places.filter(
            (p) => normalizePlace(p.name) === normalizePlace(row.city),
          )
        : [];
      const place = matches.length === 1 ? matches[0] : null;
      const { provider_name, ...rest } = row;
      return {
        ...rest,
        id: stableId(`ookla:${row.ookla_server_id}`),
        provider_id: providerMap.get(provider_name)!,
        server_name: `${provider_name} · ${row.city}`,
        protocol: "ookla" as const,
        verification_status: "unverified" as const,
        administrative_status: "active" as const,
        test_enabled: false,
        verification_expires_at: null,
        last_checked_at: null,
        last_seen_at: source.retrieved_at,
        source_date: source.snapshot_date,
        province: row.province ?? place?.province ?? null,
        region: row.region ?? place?.region ?? null,
        location_source:
          row.region || row.province
            ? row.source_url
            : place
              ? geography.source
              : null,
      };
    });
  return {
    schema_version: 1,
    source,
    counts: {
      servers: servers.length,
      cities: new Set(servers.map((s) => s.city)).size,
      providers: providers.length,
    },
    providers,
    servers,
  };
}
async function fetchText(url: string, token?: string) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: token
      ? { Authorization: `Bearer ${token}` }
      : { "User-Agent": "SignalPulse-directory-import/1.0" },
  });
  if (!response.ok)
    throw new Error(`Catalog fetch failed (${response.status}).`);
  const text = await response.text();
  if (text.length > 5000000) throw new Error("Catalog response exceeds 5 MB.");
  return text;
}
export async function discoverDirectory() {
  const retrieved_at = new Date().toISOString();
  const official = process.env.DIRECTORY_OFFICIAL_FEED_URL;
  if (official) {
    const url = new URL(official);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error("Licensed feed must use HTTPS without URL credentials.");
    const text = await fetchText(
      url.href,
      process.env.DIRECTORY_OFFICIAL_FEED_TOKEN,
    );
    const feed = z
      .object({
        snapshot_date: z.iso.date(),
        complete: z.literal(true),
        total: z.number().int().positive(),
        servers: z.array(discoveredServerSchema).min(1).max(10000),
      })
      .parse(JSON.parse(text));
    const snapshot = buildSnapshot(feed.servers, {
      url: url.href,
      kind: "licensed_feed",
      snapshot_date: feed.snapshot_date,
      retrieved_at,
      complete: true,
      pages: [{ url: url.href, sha256: digest(text) }],
    });
    if (snapshot.counts.servers !== feed.total)
      throw new Error(
        "Licensed catalog total does not match unique imported IDs.",
      );
    return snapshot;
  }
  const html = await fetchText(DIRECTORY_URL),
    country = parseDirectoryPage(html, DIRECTORY_URL);
  if (!country.expected || country.links.length > 100)
    throw new Error("Country coverage metadata missing or unexpected.");
  const rows = [...country.rows],
    pages = [{ url: DIRECTORY_URL, sha256: digest(html) }];
  for (const url of country.links) {
    const text = await fetchText(url),
      page = parseDirectoryPage(text, url);
    if (page.snapshotDate !== country.snapshotDate || !page.rows.length)
      throw new Error("Incomplete or mixed-date catalog; no changes applied.");
    rows.push(...page.rows);
    pages.push({ url, sha256: digest(text) });
  }
  const snapshot = buildSnapshot(rows, {
    url: DIRECTORY_URL,
    kind: "third_party_directory",
    snapshot_date: country.snapshotDate,
    retrieved_at,
    complete: true,
    pages,
  });
  for (const key of ["servers", "cities", "providers"] as const)
    if (snapshot.counts[key] !== country.expected[key])
      throw new Error(
        `Incomplete catalog: ${key} expected ${country.expected[key]}, imported ${snapshot.counts[key]}.`,
      );
  return snapshot;
}
