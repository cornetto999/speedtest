import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error(
      "Configure the Supabase URL and server-side service role key first.",
    );
  const payload = JSON.parse(
    await readFile("src/data/philippine-servers.json", "utf8"),
  );
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.rpc("sync_isp_directory", {
    payload,
    allow_large_retirement: process.argv.includes("--allow-large-retirement"),
  });
  if (error) throw new Error(`Import rejected: ${error.message}`);
  console.log(
    JSON.stringify({ imported: true, counts: payload.counts, result: data }),
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Import failed");
  process.exitCode = 1;
});
