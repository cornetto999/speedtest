import { createPublicClient } from "@/lib/supabase/public";
import { apiError, databaseError, json } from "@/lib/api-server";
export async function GET() {
  try {
    const client = createPublicClient();
    if (!client) return json({ groups: [], configured: false });
    const { data, error } = await client.rpc("community_statistics", {});
    if (error) databaseError(error);
    return Response.json(
      { groups: data, configured: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (e) {
    return apiError(e);
  }
}
