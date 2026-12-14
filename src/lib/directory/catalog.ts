import type { ExplorerServer } from "./schema";

export const priorityCities = [
  "Cagayan de Oro",
  "Talakag",
  "Bukidnon",
  "Butuan",
  "Ozamiz",
  "Iligan",
  "Davao",
  "General Santos",
  "Koronadal",
  "Kidapawan",
  "Digos",
  "Tagum",
  "Monkayo",
  "Surigao",
  "Pagadian",
  "Marawi",
  "Cebu",
  "Mandaue",
  "Iloilo",
  "Bacolod",
  "Dumaguete",
  "Tagbilaran",
  "Manila",
  "Makati",
  "Quezon City",
  "Pasig",
  "Cavite",
  "Batangas",
  "Baguio",
  "Pampanga",
];
export function normalizePlace(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^city of /, "")
    .replace(/ city$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export function priorityRank(city: string) {
  const rank = priorityCities.findIndex(
    (name) => normalizePlace(name) === normalizePlace(city),
  );
  return rank < 0 ? 1000 : rank;
}
export function providerGroup(name: string) {
  if (/^globe\b/i.test(name)) return "Globe";
  if (/^smart\b/i.test(name)) return "Smart";
  if (/^pldt\b/i.test(name)) return "PLDT";
  if (/^dito\b/i.test(name)) return "DITO";
  if (/^converge\b/i.test(name)) return "Converge";
  if (/^sky\b/i.test(name)) return "Sky";
  if (/^rise\b/i.test(name)) return "RISE";
  if (/^asian vision\b/i.test(name)) return "Asian Vision";
  return "Regional ISPs";
}
export function serverStatus(
  server: ExplorerServer,
  now = Date.now(),
): "Online" | "Offline" | "Unverified" | "Maintenance" {
  if (
    server.administrative_status !== "active" ||
    server.verification_status === "retired"
  )
    return "Maintenance";
  const check = server.availability;
  if (
    !server.last_checked_at ||
    !check ||
    Date.parse(check.checked_at) < Date.parse(server.last_checked_at) ||
    check.check_method !== "authorized_ookla_cli" ||
    now - Date.parse(check.checked_at) > 3600000 ||
    Date.parse(check.checked_at) > now + 60000
  )
    return "Unverified";
  return check.is_available ? "Online" : "Offline";
}
export function canTest(server: ExplorerServer, now = Date.now()) {
  return (
    server.test_enabled &&
    server.administrative_status === "active" &&
    server.verification_status === "verified" &&
    !!server.verification_expires_at &&
    Date.parse(server.verification_expires_at) > now
  );
}
export interface DirectoryFilters {
  query: string;
  provider: string;
  providerId: string;
  region: string;
  province: string;
  city: string;
  status: string;
  priorityOnly: boolean;
}
export function filterDirectory(
  servers: ExplorerServer[],
  filters: DirectoryFilters,
) {
  const query = filters.query.trim().toLocaleLowerCase();
  const matches = (value: string | null, filter: string) =>
    !filter || (filter === "unknown" ? !value : value === filter);
  return servers
    .filter(
      (s) =>
        (!query ||
          `${s.provider.provider_name} ${s.city} ${s.ookla_server_id} ${s.host} ${s.province ?? ""} ${s.region ?? ""}`
            .toLocaleLowerCase()
            .includes(query)) &&
        (!filters.provider ||
          providerGroup(s.provider.provider_name) === filters.provider) &&
        (!filters.providerId || s.provider_id === filters.providerId) &&
        matches(s.region, filters.region) &&
        matches(s.province, filters.province) &&
        matches(s.city, filters.city) &&
        (!filters.status || serverStatus(s) === filters.status) &&
        (!filters.priorityOnly || priorityRank(s.city) < 1000),
    )
    .sort(
      (a, b) =>
        priorityRank(a.city) - priorityRank(b.city) ||
        a.city.localeCompare(b.city) ||
        a.provider.provider_name.localeCompare(b.provider.provider_name) ||
        a.ookla_server_id - b.ookla_server_id,
    );
}
export function nearbyCandidates(
  servers: ExplorerServer[],
  location: { city?: string; region?: string },
  limit = 6,
) {
  const locationRank = (s: ExplorerServer) =>
    location.city && normalizePlace(s.city) === normalizePlace(location.city)
      ? 0
      : location.region && s.region === location.region
        ? 1
        : 2;
  return servers
    .filter((s) => canTest(s))
    .sort(
      (a, b) =>
        locationRank(a) - locationRank(b) ||
        priorityRank(a.city) - priorityRank(b.city),
    )
    .slice(0, limit);
}
export interface LatencyCandidate {
  server_id: string;
  samples: number[];
}
export function rankCandidates(candidates: LatencyCandidate[]) {
  return candidates
    .filter(
      (c) =>
        c.samples.length >= 3 &&
        c.samples.every((n) => Number.isFinite(n) && n >= 0 && n <= 10000),
    )
    .map((c) => {
      const mean = c.samples.reduce((a, b) => a + b, 0) / c.samples.length;
      const deviation = Math.sqrt(
        c.samples.reduce((a, b) => a + (b - mean) ** 2, 0) / c.samples.length,
      );
      return {
        ...c,
        latency_ms: mean,
        jitter_ms: deviation,
        rank: mean + 2 * deviation,
      };
    })
    .sort((a, b) => a.rank - b.rank);
}
