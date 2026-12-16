import { StructuredData } from "@/components/seo/structured-data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/stability");

export default function StabilityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StructuredData path="/stability" />
      {children}
    </>
  );
}
