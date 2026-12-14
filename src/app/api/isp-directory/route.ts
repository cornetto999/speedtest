import { json } from "@/lib/api-server";
import { loadDirectory } from "@/lib/directory/server";
export const dynamic = "force-dynamic";
export async function GET() {
  return json(await loadDirectory());
}
