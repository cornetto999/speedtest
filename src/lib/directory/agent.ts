import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api-server";
import { measuredSchema, type MeasurementTarget } from "./measurements";
import { requireDirectoryDatabase } from "./server";
export const AGENT_TEST_TIMEOUT_MS = 185_000;

export class AgentError extends ApiError {
  constructor(
    message: string,
    public kind: string,
    public source: string,
  ) {
    super(message, 502);
  }
}
export function agentConfigured() {
  return !!process.env.OOKLA_AGENT_URL && !!process.env.OOKLA_AGENT_TOKEN;
}
async function agentRequest(path: string, body?: unknown) {
  if (!agentConfigured())
    throw new ApiError(
      "An authorized Ookla test agent has not been configured.",
      503,
    );
  const base = new URL(process.env.OOKLA_AGENT_URL!);
  if (
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/" ||
    !(
      base.protocol === "https:" ||
      (base.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))
    )
  )
    throw new ApiError(
      "The agent must use HTTPS, or HTTP on loopback, with an origin-only URL.",
      503,
    );
  const response = await fetch(new URL(path, base), {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.OOKLA_AGENT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(
      path === "/test"
        ? AGENT_TEST_TIMEOUT_MS
        : path === "/probe"
          ? 40000
          : 5000,
    ),
  });
  const raw = await response.json();
  if (!response.ok)
    throw new AgentError(
      typeof raw.error === "string" ? raw.error : "The test agent failed.",
      typeof raw.kind === "string" ? raw.kind : "measurement_failed",
      typeof raw.measurement_source === "string"
        ? raw.measurement_source
        : "Configured agent",
    );
  return raw;
}
export async function agentHealth() {
  return z
    .object({
      authorized: z.literal(true),
      engine: z.literal("ookla-cli"),
      measurement_source: z.string().min(1).max(150),
      authorization_ref: z.string().min(8).max(300),
      busy: z.boolean(),
    })
    .parse(await agentRequest("/health"));
}
export async function probeCandidates(targets: MeasurementTarget[]) {
  const response = z
    .object({
      candidates: z
        .array(
          z.object({
            server_id: z.uuid(),
            samples: z.array(z.number().min(0).max(10000)).max(3),
          }),
        )
        .max(6),
      method: z.literal("tcp_handshake_screening"),
    })
    .parse(await agentRequest("/probe", { targets }));
  if (
    response.candidates.some((c) => !targets.some((t) => t.id === c.server_id))
  )
    throw new ApiError("Agent returned an unexpected candidate.", 502);
  return response.candidates;
}
export async function measureServer(
  target: MeasurementTarget,
  userId: string | null,
  sourceNetwork: string | null,
) {
  const db = requireDirectoryDatabase();
  try {
    const response = z
      .object({
        result: measuredSchema,
        measurement_source: z.string().min(1).max(150),
        authorization_ref: z.string().min(8).max(300),
      })
      .parse(await agentRequest("/test", { target }));
    if (
      response.result.ookla_server_id !== target.ookla_server_id ||
      Math.abs(Date.now() - Date.parse(response.result.tested_at)) > 600000
    )
      throw new ApiError(
        "Agent returned a stale measurement or a different server.",
        502,
      );
    const { data, error } = await db.rpc("record_isp_measurement", {
      target_server: target.id,
      expected_host: target.host,
      expected_port: target.port,
      result: response.result,
      measurement_source: response.measurement_source,
      authorization_ref: response.authorization_ref,
      target_user: userId,
      source_network: sourceNetwork,
    });
    if (error)
      throw new ApiError(
        "Measurement completed but could not be recorded. The directory may have changed; refresh before retrying.",
        409,
      );
    return { ...response, id: data as string };
  } catch (error) {
    if (error instanceof AgentError && error.kind === "server_unavailable")
      await db.rpc("record_isp_failure", {
        target_server: target.id,
        expected_host: target.host,
        expected_port: target.port,
        measurement_source: error.source,
      });
    throw error;
  }
}
