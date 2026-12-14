import { z } from "zod";
const metric = (max: number) => z.number().finite().min(0).max(max);
export const metricsSchema = z.object({
  download_mbps: metric(100000),
  upload_mbps: metric(100000),
  ping_ms: metric(60000),
  jitter_ms: metric(60000),
  loaded_latency_ms: metric(60000).nullable(),
  packet_loss_percent: z.null(),
});
export const resultSchema = metricsSchema.extend({
  id: z.uuid(),
  test_duration_ms: z.number().int().min(500).max(125000),
  connection_type: z.string().max(30).nullable(),
  browser_name: z.string().max(50).nullable(),
  server_id: z.uuid(),
  sample_count: z.number().int().min(2).max(1000),
});
export const stabilitySchema = z
  .object({
    duration_seconds: z.union([z.literal(60), z.literal(180), z.literal(300)]),
    measurements: z
      .array(
        z.object({
          seconds: metric(305),
          latency: metric(10000).nullable(),
          offline: z.boolean(),
        }),
      )
      .min(2)
      .max(310),
  })
  .superRefine((value, ctx) => {
    if (
      value.measurements.some(
        (s, i) =>
          s.seconds > value.duration_seconds + 1 ||
          (i > 0 && s.seconds <= value.measurements[i - 1].seconds),
      ) ||
      value.measurements.at(-1)!.seconds < value.duration_seconds - 6
    )
      ctx.addIssue({
        code: "custom",
        message: "Incomplete or unordered stability measurements.",
      });
  });
const label = z
  .string()
  .trim()
  .max(60)
  .regex(/^[\p{L}\p{N} .,'()&/-]*$/u)
  .nullable();
export const settingsSchema = z
  .object({
    preferred_theme: z.enum(["dark", "light", "system"]),
    save_history: z.boolean(),
    share_anonymous_results: z.boolean(),
    default_test_server: z.uuid().nullable(),
    isp_label: label,
    region_label: label,
    city_label: label,
    connection_label: z
      .enum(["Wi-Fi", "Ethernet", "Cellular", "Other"])
      .nullable(),
  })
  .superRefine((v, ctx) => {
    if (
      v.share_anonymous_results &&
      (!v.isp_label || !v.region_label || !v.city_label || !v.connection_label)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Add your provider, region, city, and connection type before opting in.",
      });
  });
export const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(60),
});
