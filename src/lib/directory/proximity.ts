import cityData from "@/data/philippine-city-centers.json";
import { normalizePlace } from "./catalog";
import type { ExplorerServer } from "./schema";

export type Coordinates = { latitude: number; longitude: number };
export type Origin = string | Coordinates | null;

// Map display names separately from the catalog's verified endpoint metadata.
const centers = new Map(
  Object.entries(cityData.centers).map(([city, [latitude, longitude]]) => [
    city,
    { latitude, longitude },
  ]),
);
const aliases = new Map(
  [...centers.keys()].map((name) => [normalizePlace(name), name]),
);
aliases.set("bacoor cavite", "Bacoor");

function cityName(city: string) {
  if (/^quezon$/i.test(city.trim())) return "Quezon";
  return aliases.get(normalizePlace(city)) ?? city;
}

export function originCities(servers: ExplorerServer[]) {
  return [
    ...new Set([...centers.keys(), ...servers.map((s) => cityName(s.city))]),
  ].sort((a, b) => a.localeCompare(b, "en"));
}

function distanceKm(a: Coordinates, b: Coordinates) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function groupDestinations(servers: ExplorerServer[], origin: Origin) {
  const city = typeof origin === "string" ? cityName(origin) : null;
  const point = typeof origin === "string" ? centers.get(city ?? "") : origin;
  const rows = servers
    .map((server) => {
      const destination = cityName(server.city);
      const { latitude, longitude } = server;
      const target =
        latitude != null &&
        longitude != null &&
        Math.abs(latitude) <= 90 &&
        Math.abs(longitude) <= 180
          ? { latitude, longitude }
          : centers.get(destination);
      const km = point && target ? distanceKm(point, target) : null;
      const sameCity = city === destination && (km === null || km <= 50);
      return { server, km, sameCity };
    })
    .sort(
      (a, b) =>
        Number(b.sameCity) - Number(a.sameCity) ||
        (a.km ?? Infinity) - (b.km ?? Infinity) ||
        a.server.provider.provider_name.localeCompare(
          b.server.provider.provider_name,
          "en",
        ) ||
        a.server.city.localeCompare(b.server.city, "en") ||
        a.server.ookla_server_id - b.server.ookla_server_id,
    );
  const nearby = rows.filter(
    (r) => r.sameCity || (r.km !== null && r.km <= 50),
  );
  const groups = [
    {
      label: point ? "Nearby ISPs · within ~50 km" : "Matching ISP locations",
      rows: nearby,
    },
    {
      label: point ? "ISPs · nearest first" : "Philippine ISP destinations",
      rows: rows.filter(
        (r) => !r.sameCity && (!point || (r.km !== null && r.km > 50)),
      ),
    },
    {
      label: "Distance unavailable",
      rows: point ? rows.filter((r) => !r.sameCity && r.km === null) : [],
    },
  ];
  return groups.filter((group) => group.rows.length > 0);
}
