import { z } from "zod";
import {
  apiError,
  ApiError,
  json,
  parseBody,
  requireAccount,
  requireSameOrigin,
} from "@/lib/api-server";
import { getAccount } from "@/lib/supabase/server";
import {
  agentConfigured,
  agentHealth,
  measureServer,
  probeCandidates,
  AgentError,
  AGENT_TEST_TIMEOUT_MS,
} from "@/lib/directory/agent";
import {
  loadDirectory,
  allowlisted,
  requireDirectoryDatabase,
} from "@/lib/directory/server";
import {
  canTest,
  nearbyCandidates,
  rankCandidates,
} from "@/lib/directory/catalog";
import { latencyConsistency } from "@/lib/directory/measurements";
export const runtime = "nodejs";
export const maxDuration = 300;
const permitted = (id: string) =>
  allowlisted(id) || allowlisted(id, process.env.OOKLA_TEST_USER_IDS);
export async function GET() {
  try {
    const { user } = await getAccount();
    let source: string | null = null,
      ready = false;
    if (agentConfigured())
      try {
        const health = await agentHealth();
        source = health.measurement_source;
        ready = !health.busy;
      } catch {
        /* An unreachable agent cannot enable testing. */
      }
    return json({
      configured: agentConfigured(),
      ready,
      measurement_source: source,
      allowed: !!user && permitted(user.id),
    });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request) {
  // Allow time to save the result and respond before the hosting deadline.
  const latestTestStart =
    performance.now() + maxDuration * 1000 - AGENT_TEST_TIMEOUT_MS - 15_000;
  try {
    const { user } = await requireAccount();
    if (!permitted(user.id))
      throw new ApiError(
        "Your account is not authorized to use this test agent.",
        403,
      );
    const input = await parseBody(
      request,
      z.object({
        mode: z.enum(["manual", "auto"]),
        server_id: z.uuid().optional(),
        fallback: z.boolean().default(false),
        source_network: z.string().trim().max(150).nullable().default(null),
        location: z
          .object({
            city: z.string().max(150).optional(),
            region: z.string().max(150).optional(),
          })
          .default({}),
      }),
    );
    if (!agentConfigured())
      throw new ApiError(
        "Configure an authorized Ookla test agent first.",
        503,
      );
    const directory = await loadDirectory();
    if (directory.storage !== "database")
      throw new ApiError(
        "Tests require an imported and verified database catalog.",
        409,
      );
    let candidates = nearbyCandidates(directory.servers, input.location);
    if (input.mode === "manual") {
      const selected = directory.servers.find((s) => s.id === input.server_id);
      if (!selected || !canTest(selected))
        throw new ApiError(
          "This endpoint has not passed current authorized protocol verification.",
          409,
        );
      candidates = [
        selected,
        ...(input.fallback
          ? candidates.filter((s) => s.id !== selected.id)
          : []),
      ];
    }
    if (!candidates.length)
      throw new ApiError(
        "No currently verified compatible servers are available.",
        409,
      );
    const db = requireDirectoryDatabase();
    const reservation = await db.rpc("reserve_isp_test", {
      target_user: user.id,
    });
    if (reservation.error)
      throw new ApiError(
        "Wait 30 seconds between tests. The daily agent limit is 50 test requests.",
        429,
      );
    let screening: unknown = null;
    if (input.mode === "auto") {
      const ranked = rankCandidates(await probeCandidates(candidates));
      candidates = ranked.flatMap(
        (c) => candidates.find((s) => s.id === c.server_id) ?? [],
      );
      screening = {
        method:
          "TCP handshake screening; protocol compatibility was verified separately",
        candidates: ranked,
      };
      if (!candidates.length)
        throw new ApiError(
          "None of the verified candidates passed latency screening from this agent.",
          502,
        );
    }
    let lastError: unknown;
    const attempted: string[] = [];
    // At most one fallback, and only for explicit server-connectivity failures.
    for (const server of candidates.slice(0, input.fallback ? 2 : 1)) {
      if (performance.now() > latestTestStart)
        throw new ApiError(
          attempted.length
            ? "The destination was unavailable and there was too little time for a fallback. Try another verified server."
            : "Server selection took too long. Try again with a specific destination.",
          504,
        );
      attempted.push(server.id);
      try {
        const measured = await measureServer(
          server,
          user.id,
          input.source_network,
        );
        return json({
          result: {
            id: measured.id,
            selected_server_id: server.id,
            ...measured.result,
            source_network: input.source_network,
            measurement_source: measured.measurement_source,
            provider_name: server.provider.provider_name,
            city: server.city,
            consistency_score: latencyConsistency(
              measured.result.ping_ms,
              measured.result.jitter_ms,
            ),
            engine: "ookla-cli",
          },
          attempted,
          screening,
        });
      } catch (error) {
        lastError = error;
        if (!(
          error instanceof AgentError && error.kind === "server_unavailable"
        ))
          throw error;
      }
    }
    throw lastError;
  } catch (e) {
    return apiError(e);
  }
}
export async function DELETE(request: Request) {
  try {
    requireSameOrigin(request);
    const { user } = await requireAccount();
    const id = z.uuid().parse(new URL(request.url).searchParams.get("id"));
    const { error } = await requireDirectoryDatabase()
      .from("server_test_comparisons")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw new ApiError("Could not delete the comparison.", 409);
    return json({ deleted: true });
  } catch (e) {
    return apiError(e);
  }
}
