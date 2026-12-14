import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <div className="panel empty-state">
      <h1>We couldn’t find that page.</h1>
      <p>Get back to understanding your connection.</p>
      <Button asChild>
        <Link href="/">Go to speed test</Link>
      </Button>
    </div>
  );
}
