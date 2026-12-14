import { z } from "zod";
import { loadDirectory } from "@/lib/directory/server";
import { NetworkComparison } from "@/components/directory/network-comparison";
export const dynamic = "force-dynamic";
export default async function Compare({
  searchParams,
}: {
  searchParams: Promise<{ servers?: string }>;
}) {
  const query = await searchParams;
  const ids =
    typeof query.servers === "string"
      ? [
          ...new Set(
            query.servers
              .split(",")
              .filter((s) => z.uuid().safeParse(s).success),
          ),
        ].slice(0, 4)
      : [];
  return (
    <NetworkComparison directory={await loadDirectory()} initialIds={ids} />
  );
}
