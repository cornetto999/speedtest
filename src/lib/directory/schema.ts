import { z } from "zod";

export const hostSchema = z
  .string()
  .min(3)
  .max(253)
  .regex(
    /^(?=.{3,253}$)(?!.*\.\.)(?:[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?)$/,
  );
export const discoveredServerSchema = z.object({
  ookla_server_id: z.number().int().positive().max(2147483647),
  provider_name: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(150),
  host: hostSchema,
  port: z.number().int().min(1).max(65535),
  country: z.literal("Philippines"),
  province: z.string().max(150).nullable().default(null),
  region: z.string().max(150).nullable().default(null),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  source_url: z
    .url()
    .startsWith("https://")
    .refine((value) => {
      const url = new URL(value);
      return !url.username && !url.password && !url.search && !url.hash;
    }, "Public source URLs must not include credentials, query parameters, or fragments."),
});
export type DiscoveredServer = z.infer<typeof discoveredServerSchema>;
export interface ISPProvider {
  id: string;
  provider_name: string;
  provider_slug: string;
  provider_category: "major_network" | "regional_or_independent";
  logo_url: string | null;
  website_url: string | null;
  is_active: boolean;
}
export interface DirectoryServer extends Omit<
  DiscoveredServer,
  "provider_name"
> {
  id: string;
  provider_id: string;
  server_name: string;
  protocol: "ookla";
  verification_status: "unverified" | "verified" | "retired";
  administrative_status: "active" | "maintenance" | "retired";
  test_enabled: boolean;
  verification_expires_at: string | null;
  last_checked_at: string | null;
  last_seen_at: string;
  source_date: string;
  location_source: string | null;
}
export interface DirectorySnapshot {
  schema_version: 1;
  source: {
    url: string;
    kind: "third_party_directory" | "licensed_feed";
    snapshot_date: string;
    retrieved_at: string;
    complete: boolean;
    pages: { url: string; sha256: string }[];
  };
  counts: { servers: number; cities: number; providers: number };
  providers: ISPProvider[];
  servers: DirectoryServer[];
}
export interface Availability {
  server_id: string;
  is_available: boolean;
  latency_ms: number | null;
  check_method: string;
  error_message: string | null;
  checked_at: string;
  measurement_source: string;
}
export type ExplorerServer = DirectoryServer & {
  provider: ISPProvider;
  availability: Availability | null;
};
export interface DirectoryResponse {
  servers: ExplorerServer[];
  source: DirectorySnapshot["source"];
  counts: DirectorySnapshot["counts"];
  storage: "database" | "bundled_snapshot";
  warning: string | null;
}
export const comparisonSchema = z.object({
  id: z.uuid(),
  selected_server_id: z.uuid(),
  ookla_server_id: z.number().int().positive(),
  source_network: z.string().max(150).nullable(),
  measurement_source: z.string().min(1).max(150),
  provider_name: z.string().max(200),
  city: z.string().max(150),
  download_mbps: z.number().finite().min(0).max(100000),
  upload_mbps: z.number().finite().min(0).max(100000),
  ping_ms: z.number().finite().min(0).max(60000),
  jitter_ms: z.number().finite().min(0).max(60000),
  consistency_score: z.number().int().min(0).max(100),
  tested_at: z.iso.datetime(),
  engine: z.literal("ookla-cli"),
});
export type ISPComparison = z.infer<typeof comparisonSchema>;
