"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="panel empty-state">
      <h2>Something interrupted this page.</h2>
      <p>
        Your measurements have not been replaced. Try loading the page again.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
