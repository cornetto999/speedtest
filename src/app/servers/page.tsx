import { ServerExplorer } from "@/components/directory/server-explorer";
import { loadDirectory } from "@/lib/directory/server";
export const dynamic = "force-dynamic";
export default async function Servers() {
  return <ServerExplorer initial={await loadDirectory()} />;
}
