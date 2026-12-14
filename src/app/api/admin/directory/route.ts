import { z } from "zod";
import { json, apiError, parseBody, ApiError } from "@/lib/api-server";
import {
  requireDirectoryAdmin,
  requireDirectoryDatabase,
  loadDirectory,
} from "@/lib/directory/server";
import {
  agentConfigured,
  agentHealth,
  measureServer,
} from "@/lib/directory/agent";
import { discoverDirectory } from "@/lib/directory/importer";
export const runtime = "nodejs";
export const maxDuration = 240;
export async function GET(request: Request) {
  try {
    await requireDirectoryAdmin(request);
    const directory = await loadDirectory();
    let agent = null;
    try {
      if (agentConfigured()) agent = await agentHealth();
    } catch {
      /* Report unavailable without leaking credentials. */
    }
    return json({
      directory,
      agent: agent
        ? {
            ready: true,
            measurement_source: agent.measurement_source,
            busy: agent.busy,
          }
        : null,
      database: directory.storage === "database",
    });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request) {
  try {
    await requireDirectoryAdmin(request, true);
    const action = await parseBody(
      request,
      z.discriminatedUnion("action", [
        z.object({
          action: z.literal("sync"),
          allow_large_retirement: z.boolean().default(false),
        }),
        z.object({ action: z.literal("verify"), server_id: z.uuid() }),
        z.object({
          action: z.literal("maintenance"),
          server_id: z.uuid(),
          maintenance: z.boolean(),
        }),
      ]),
    );
    const db = requireDirectoryDatabase();
    if (action.action === "sync") {
      const snapshot = await discoverDirectory();
      const { data, error } = await db.rpc("sync_isp_directory", {
        payload: snapshot,
        allow_large_retirement: action.allow_large_retirement,
      });
      if (error)
        throw new ApiError(
          error.message.includes("large_retirement")
            ? "More than 20% of active servers would retire. Review the source before explicitly allowing a large retirement."
            : "Catalog import rejected. Check the migration and snapshot integrity.",
          409,
        );
      return json({ synced: true, counts: snapshot.counts, result: data });
    }
    const directory = await loadDirectory();
    if (directory.storage !== "database")
      throw new ApiError("Import the directory into the database first.", 409);
    const server = directory.servers.find((s) => s.id === action.server_id);
    if (!server) throw new ApiError("Server not found.", 404);
    if (action.action === "verify") {
      if (server.administrative_status !== "active")
        throw new ApiError(
          "Restore the server from maintenance before verifying it.",
          409,
        );
      return json({
        verified: true,
        ...(await measureServer(server, null, null)),
      });
    }
    const { error } = await db
      .from("ookla_servers")
      .update({
        administrative_status: action.maintenance ? "maintenance" : "active",
        test_enabled: false,
        verification_status: "unverified",
        verification_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", server.id);
    if (error) throw new ApiError("Could not update the server.", 409);
    return json({ updated: true });
  } catch (e) {
    return apiError(e);
  }
}
