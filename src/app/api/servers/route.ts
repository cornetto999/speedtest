import { createPublicClient } from "@/lib/supabase/public";
import { CLOUDFLARE_SERVER } from "@/lib/speed-test/servers";
import { json, apiError, databaseError } from "@/lib/api-server";
export async function GET() {
  try {
    const client = createPublicClient();
    if (!client) return json({ servers: [CLOUDFLARE_SERVER] });
    const { data, error } = await client
      .from("test_servers")
      .select("*")
      .eq("is_active", true)
      .order("name");
    if (error) databaseError(error);
    return json({ servers: data });
  } catch (e) {
    return apiError(e);
  }
}
