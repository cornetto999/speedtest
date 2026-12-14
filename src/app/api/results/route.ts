import {
  requireAccount,
  parseBody,
  json,
  apiError,
  databaseError,
  requireSameOrigin,
  ApiError,
} from "@/lib/api-server";
import { resultSchema } from "@/lib/validation";
import { z } from "zod";
export async function GET(request: Request) {
  try {
    const { client, user } = await requireAccount();
    const params = new URL(request.url).searchParams;
    const page = Math.max(
      1,
      Math.min(10000, Math.floor(Number(params.get("page"))) || 1),
    );
    let query = client
      .from("speed_test_results")
      .select("*", { count: "exact" })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    const id = params.get("id");
    if (id) {
      if (!z.uuid().safeParse(id).success)
        throw new ApiError("Invalid result ID.", 400);
      query = query.eq("id", id);
    }
    const date = params.get("date");
    if (date) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date))
      )
        throw new ApiError("Invalid date.", 400);
      query = query
        .gte("created_at", `${date}T00:00:00Z`)
        .lt("created_at", new Date(Date.parse(date) + 86400000).toISOString());
    }
    const ranges: Record<string, [number, number]> = {
      Excellent: [85, 100],
      Good: [65, 84],
      Fair: [40, 64],
      Poor: [0, 39],
    };
    const quality = params.get("quality");
    if (quality && ranges[quality])
      query = query
        .gte("network_health_score", ranges[quality][0])
        .lte("network_health_score", ranges[quality][1]);
    const { data, error, count } = await query.range(
      (page - 1) * 20,
      page * 20 - 1,
    );
    if (error) databaseError(error);
    return json({ results: data, count, page });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request) {
  try {
    const payload = await parseBody(request, resultSchema);
    const { client, user } = await requireAccount();
    const { data: settings, error: settingError } = await client
      .from("user_settings")
      .select("save_history")
      .eq("user_id", user.id)
      .single();
    if (settingError) databaseError(settingError);
    if (!settings?.save_history) return json({ saved: false });
    const { data, error } = await client.rpc("save_speed_result", { payload });
    if (error) databaseError(error);
    return json({ saved: true, id: data }, 201);
  } catch (e) {
    return apiError(e);
  }
}
export async function DELETE(request: Request) {
  try {
    requireSameOrigin(request);
    const id = new URL(request.url).searchParams.get("id");
    if (!z.uuid().safeParse(id).success)
      throw new ApiError("A valid result ID is required.", 400);
    const { client, user } = await requireAccount();
    const { error } = await client
      .from("speed_test_results")
      .delete()
      .eq("id", id!)
      .eq("user_id", user.id);
    if (error) databaseError(error);
    return json({ deleted: true });
  } catch (e) {
    return apiError(e);
  }
}
