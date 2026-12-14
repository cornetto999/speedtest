"use client";
import Link from "next/link";
import { useLocalHistory } from "@/hooks/use-local-history";
import { PageHeading, EmptyState, Notice } from "./ui/shared";
import { Button } from "./ui/button";
import { ResultReport } from "./result-report";
export function LocalResultDetail({ id }: { id: string }) {
  const { history, ready, error } = useLocalHistory();
  if (!ready) return <div className="skeleton" />;
  if (error) return <Notice error>{error}</Notice>;
  const result = history.results.find((r) => r.id === id);
  if (!result)
    return (
      <section className="panel">
        <EmptyState
          title="This result isn’t saved in this browser."
          description="Local reports are available on the browser and site address where you ran the test."
          action={
            <Button asChild>
              <Link href="/history">Back to history</Link>
            </Button>
          }
        />
      </section>
    );
  return (
    <>
      <PageHeading
        title="Your connection report"
        description={`Saved in this browser · ${new Date(result.created_at).toLocaleString()}`}
      />
      <ResultReport result={result} />
    </>
  );
}
