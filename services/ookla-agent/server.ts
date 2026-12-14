import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import {
  parseCLIResult,
  targetSchema,
  type MeasurementTarget,
} from "../../src/lib/directory/measurements";
import { screenLatency } from "./network";
import type { DirectorySnapshot } from "../../src/lib/directory/schema";

const token = process.env.OOKLA_AGENT_TOKEN ?? "";
const cli = process.env.OOKLA_CLI_PATH ?? "";
const source = process.env.OOKLA_MEASUREMENT_SOURCE ?? "";
const authorization = process.env.OOKLA_AUTHORIZATION_REF ?? "";
const licensed = process.env.OOKLA_LICENSE_CONFIRMED === "1";
if (
  token.length < 32 ||
  !source ||
  source.length > 150 ||
  authorization.length < 8 ||
  !licensed ||
  !isAbsolute(cli) ||
  !existsSync(cli)
)
  throw new Error(
    "Agent disabled. Configure a strong token, measurement source, authorization reference, explicit license confirmation, and an installed official CLI path. See docs/ISP_DIRECTORY.md.",
  );
const catalog = JSON.parse(
  readFileSync(
    resolve(
      process.env.OOKLA_AGENT_CATALOG ?? "src/data/philippine-servers.json",
    ),
    "utf8",
  ),
) as DirectorySnapshot;
const permitted = process.env.OOKLA_ALLOWED_SERVER_IDS ?? "";
const allowed = new Set(
  permitted === "all-catalog"
    ? catalog.servers.map((s) => s.ookla_server_id)
    : permitted.split(",").map(Number),
);
const known = new Map(catalog.servers.map((s) => [s.ookla_server_id, s]));
function authorizeTarget(raw: unknown): MeasurementTarget {
  const target = targetSchema.parse(raw),
    entry = known.get(target.ookla_server_id);
  if (
    !allowed.has(target.ookla_server_id) ||
    !entry ||
    entry.id !== target.id ||
    entry.host !== target.host ||
    entry.port !== target.port
  )
    throw new Error("Server not in the agent's approved catalog.");
  return target;
}
let busy = false;
const run = promisify(execFile);
const server = createServer(async (req, res) => {
  const send = (status: number, value: unknown) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  };
  const expected = Buffer.from(`Bearer ${token}`),
    actual = Buffer.from(req.headers.authorization ?? "");
  if (
    req.headers.origin ||
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual)
  )
    return send(401, { error: "Unauthorized" });
  if (req.method === "GET" && req.url === "/health")
    return send(200, {
      authorized: true,
      engine: "ookla-cli",
      measurement_source: source,
      authorization_ref: authorization,
      busy,
    });
  if (req.method !== "POST" || !["/test", "/probe"].includes(req.url ?? ""))
    return send(404, { error: "Not found" });
  if (busy)
    return send(409, {
      error: "A measurement is already running on this agent.",
    });
  busy = true;
  try {
    let body = "";
    for await (const chunk of req) {
      body += chunk.toString();
      if (body.length > 12000) throw new Error("Request too large");
    }
    const raw = JSON.parse(body);
    if (req.url === "/probe") {
      const targets = z
        .array(targetSchema)
        .min(1)
        .max(6)
        .parse(raw.targets)
        .map(authorizeTarget);
      const candidates = [];
      for (const target of targets) {
        try {
          candidates.push({
            server_id: target.id,
            samples: await screenLatency(target.host, target.port),
          });
        } catch {
          candidates.push({ server_id: target.id, samples: [] });
        }
      }
      return send(200, {
        candidates,
        method: "tcp_handshake_screening",
        measurement_source: source,
      });
    }
    const target = authorizeTarget(raw.target);
    const controller = new AbortController();
    const disconnect = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.once("close", disconnect);
    try {
      // License/privacy terms must be accepted by the operator; never auto-accept them.
      const { stdout } = await run(
        cli,
        [
          "--format=json",
          "--progress=no",
          `--server-id=${target.ookla_server_id}`,
        ],
        {
          timeout: 180000,
          maxBuffer: 1024 * 1024,
          signal: controller.signal,
          env: { ...process.env, LC_ALL: "C" },
        },
      );
      const result = parseCLIResult(JSON.parse(stdout), target);
      send(200, {
        result,
        measurement_source: source,
        authorization_ref: authorization,
      });
    } finally {
      res.off("close", disconnect);
    }
  } catch (error) {
    const stderr =
      error instanceof Error && "stderr" in error ? String(error.stderr) : "";
    const kind =
      /Failed to connect|Cannot open socket|Cannot read from socket/i.test(
        stderr,
      )
        ? "server_unavailable"
        : "measurement_failed";
    const text =
      error instanceof z.ZodError
        ? "Invalid request or measurement."
        : error instanceof Error && !("stdout" in error)
          ? error.message
          : "The official CLI did not complete. Check license acceptance, server availability, and the agent's CLI installation.";
    send(422, { error: text.slice(0, 500), kind, measurement_source: source });
  } finally {
    busy = false;
  }
});
server.requestTimeout = 200000;
server.listen(Number(process.env.OOKLA_AGENT_PORT ?? 8787), "127.0.0.1", () =>
  console.log("SignalPulse authorized Ookla agent listening on loopback."),
);
