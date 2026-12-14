import { LocalResultDetail } from "@/components/local-result-detail";
import { getAccount } from "@/lib/supabase/server";
import { AuthRequired, PageHeading, Notice } from "@/components/ui/shared";
import { ResultReport } from "@/components/result-report";
import { notFound } from "next/navigation";
import { z } from "zod";
export default async function Report({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  if ((await searchParams).source !== "cloud")
    return <LocalResultDetail id={id} />;
  const { client, user } = await getAccount();
  if (!client || !user) return <AuthRequired configured={Boolean(client)} />;
  const { data, error } = await client
    .from("speed_test_results")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error)
    return (
      <Notice error>
        Unable to load this report. Check the database connection and try again.
      </Notice>
    );
  if (!data) notFound();
  return (
    <>
      <PageHeading
        title="Your connection report"
        description={`Measured ${new Date(data.created_at).toUTCString()}`}
      />
      <ResultReport result={data} />
    </>
  );
}
