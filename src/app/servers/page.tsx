import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/seo/structured-data";
import { ServerExplorer } from "@/components/directory/server-explorer";
import { loadDirectory } from "@/lib/directory/server";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata("/servers");
export default async function Servers() {
  return (
    <>
      <StructuredData path="/servers" />
      <ServerExplorer initial={await loadDirectory()} />
    </>
  );
}
