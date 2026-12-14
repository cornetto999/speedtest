import {
  requireAccount,
  parseBody,
  json,
  apiError,
  databaseError,
} from "@/lib/api-server";
import { stabilitySchema } from "@/lib/validation";
export async function POST(request: Request) {
  try {
    const payload = await parseBody(request, stabilitySchema);
    const { client } = await requireAccount();
    const { data, error } = await client.rpc("save_stability_result", {
      payload,
    });
    if (error) databaseError(error);
    return json({ saved: true, id: data }, 201);
  } catch (e) {
    return apiError(e);
  }
}
export async function GET() {
  try {
    const { client, user } = await requireAccount();
    const { data, error } = await client
      .from("network_stability_results")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) databaseError(error);
    return json({ results: data });
  } catch (e) {
    return apiError(e);
  }
}
export async function DELETE(request: Request) {
  try {
    const { requireSameOrigin, ApiError } = await import("@/lib/api-server");
    const { z } = await import("zod");
    requireSameOrigin(request);
    const id = new URL(request.url).searchParams.get("id");
    if (!z.uuid().safeParse(id).success)
      throw new ApiError("A valid report ID is required.", 400);
    const { client, user } = await requireAccount();
    const { error } = await client
      .from("network_stability_results")
      .delete()
      .eq("id", id!)
      .eq("user_id", user.id);
    if (error) databaseError(error);
    return json({ deleted: true });
  } catch (e) {
    return apiError(e);
  }
}
