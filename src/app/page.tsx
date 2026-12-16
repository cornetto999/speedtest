import { TestHome } from "@/components/speed-test/test-home";
import { GuideLinks } from "@/components/seo/guide-links";
import { StructuredData } from "@/components/seo/structured-data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/");
export default function Home() {
  return (
    <>
      <StructuredData path="/" />
      <TestHome />
      <GuideLinks />
    </>
  );
}
