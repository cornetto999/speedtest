import "server-only";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import bundled from "@/data/philippine-servers.json";
import { getAccount } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api-server";
import type {
  Availability,
  DirectoryResponse,
  DirectorySnapshot,
  DirectoryServer,
  ISPProvider,
} from "./schema";

export function directoryClient(service = false) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = service
    ? process.env.SUPABASE_SERVICE_ROLE_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
export function requireDirectoryDatabase() {
  const db = directoryClient(true);
  if (!db)
    throw new ApiError(
      "Configure Supabase and its server-side service role key, then apply the directory migration.",
      503,
    );
  return db;
}
export function bundledDirectory(
  warning: string | null = null,
): DirectoryResponse {
  const snapshot = bundled as DirectorySnapshot,
    providers = new Map(snapshot.providers.map((p) => [p.id, p]));
  return {
    servers: snapshot.servers.map((s) => ({
      ...s,
      provider: providers.get(s.provider_id)!,
      availability: null,
    })),
    source: snapshot.source,
    counts: snapshot.counts,
    storage: "bundled_snapshot",
    warning,
  };
}
export async function loadDirectory(): Promise<DirectoryResponse> {
  const db = directoryClient();
  if (!db) return bundledDirectory();
  const readAll = async (table: string, columns = "*") => {
    const rows: unknown[] = [];
    for (let offset = 0; offset <= 10000; offset += 1000) {
      const response = await db
        .from(table)
        .select(columns)
        .order("id")
        .range(offset, offset + 999);
      if (response.error) throw new Error("Directory query failed");
      rows.push(...(response.data ?? []));
      if (rows.length > 10000)
        throw new Error("Directory exceeds configured size limit");
      if ((response.data?.length ?? 0) < 1000) return rows;
    }
    throw new Error("Directory pagination incomplete");
  };
  try {
    const [providers, servers, checks, sync] = await Promise.all([
      readAll("isp_providers"),
      readAll(
        "ookla_servers",
        "id,ookla_server_id,provider_id,server_name,host,port,city,province,region,country,latitude,longitude,protocol,verification_status,administrative_status,test_enabled,verification_expires_at,last_checked_at,source_url,source_date,location_source,last_seen_at,created_at,updated_at",
      ),
      readAll("latest_server_availability"),
      db
        .from("directory_sync_runs")
        .select("source_manifest,counts")
        .order("completed_at", { ascending: false })
        .limit(1),
    ]);
    if (sync.error) throw new Error("Directory unavailable");
    if (!sync.data?.length)
      return bundledDirectory(
        "No catalog has been imported into the database yet. Showing the bundled snapshot.",
      );
    const providerMap = new Map(
        (providers as ISPProvider[]).map((p) => [p.id, p]),
      ),
      availabilityMap = new Map(
        (checks as Availability[]).map((c) => [c.server_id, c]),
      );
    return {
      servers: (servers as DirectoryServer[]).map((s) => ({
        ...s,
        provider: providerMap.get(s.provider_id)!,
        availability: availabilityMap.get(s.id) ?? null,
      })),
      source: sync.data[0].source_manifest,
      counts: sync.data[0].counts,
      storage: "database",
      warning: null,
    };
  } catch {
    return bundledDirectory(
      "The live catalog could not be loaded. Showing the bundled snapshot; live verification is unavailable.",
    );
  }
}
export const allowlisted = (
  id: string,
  list = process.env.DIRECTORY_ADMIN_USER_IDS,
) =>
  list
    ?.split(",")
    .map((s) => s.trim())
    .includes(id) ?? false;
export async function requireDirectoryAdmin(
  request: Request,
  allowJob = false,
) {
  if (allowJob) {
    const secret = process.env.DIRECTORY_JOB_SECRET;
    const actual = Buffer.from(request.headers.get("authorization") ?? ""),
      expected = Buffer.from(`Bearer ${secret ?? ""}`);
    if (
      secret &&
      secret.length >= 32 &&
      actual.length === expected.length &&
      timingSafeEqual(actual, expected)
    )
      return;
  }
  const { user } = await getAccount();
  if (!user)
    throw new ApiError(
      "Sign in with an authorized directory administrator account.",
      401,
    );
  if (!allowlisted(user.id))
    throw new ApiError("This account is not a directory administrator.", 403);
}
