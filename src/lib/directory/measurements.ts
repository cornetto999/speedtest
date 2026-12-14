import { z } from "zod";
import { discoveredServerSchema } from "./schema";

export const targetSchema = discoveredServerSchema
  .pick({ ookla_server_id: true, host: true, port: true })
  .extend({ id: z.uuid() });
export type MeasurementTarget = z.infer<typeof targetSchema>;
export const measuredSchema = z.object({
  ookla_server_id: z.number().int().positive(),
  download_mbps: z.number().min(0).max(100000),
  upload_mbps: z.number().min(0).max(100000),
  ping_ms: z.number().min(0).max(60000),
  jitter_ms: z.number().min(0).max(60000),
  tested_at: z.iso.datetime(),
});
export type MeasuredResult = z.infer<typeof measuredSchema>;
const transfer = z.object({
  bandwidth: z.number().finite().min(0).max(12500000000),
  bytes: z.number().int().positive(),
  elapsed: z.number().positive().max(600000),
});
const rawResult = z.object({
  type: z.literal("result"),
  timestamp: z.iso.datetime(),
  server: z.object({
    id: z.number().int().positive(),
    host: z.string(),
    port: z.number().int(),
    country: z.literal("Philippines"),
  }),
  ping: z.object({
    latency: z.number().min(0).max(60000),
    jitter: z.number().min(0).max(60000),
  }),
  download: transfer,
  upload: transfer,
});
export function parseCLIResult(
  raw: unknown,
  target: MeasurementTarget,
  now = Date.now(),
): MeasuredResult {
  const result = rawResult.parse(raw);
  if (
    result.server.id !== target.ookla_server_id ||
    result.server.host.toLowerCase().replace(/\.$/, "") !==
      target.host.toLowerCase().replace(/\.$/, "") ||
    result.server.port !== target.port
  )
    throw new Error(
      "The CLI server identity differs from the catalog. Refresh and review metadata before enabling tests.",
    );
  if (Math.abs(now - Date.parse(result.timestamp)) > 10 * 60 * 1000)
    throw new Error("Measurement timestamp is stale or invalid.");
  // Ookla machine-readable bandwidth is bytes per second, not bits per second.
  return measuredSchema.parse({
    ookla_server_id: result.server.id,
    download_mbps: (result.download.bandwidth * 8) / 1e6,
    upload_mbps: (result.upload.bandwidth * 8) / 1e6,
    ping_ms: result.ping.latency,
    jitter_ms: result.ping.jitter,
    tested_at: result.timestamp,
  });
}
export function latencyConsistency(ping: number, jitter: number) {
  return Math.round(100 * Math.max(0, 1 - jitter / Math.max(ping, 1)));
}
