import { mkdir, writeFile, rename } from "node:fs/promises";
import { discoverDirectory } from "../src/lib/directory/importer";

async function main() {
  const snapshot = await discoverDirectory();
  await mkdir("src/data", { recursive: true });
  const destination = "src/data/philippine-servers.json";
  await writeFile(
    `${destination}.tmp`,
    JSON.stringify(snapshot, null, 2) + "\n",
  );
  await rename(`${destination}.tmp`, destination);
  console.log(
    JSON.stringify({
      snapshot: snapshot.source.snapshot_date,
      ...snapshot.counts,
      pages: snapshot.source.pages.length,
      output: destination,
    }),
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Import failed");
  process.exitCode = 1;
});
