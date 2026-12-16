import { AccountForm } from "@/components/account-form";
import { AnalyticsSettings } from "@/components/seo/analytics";
import { analyticsId } from "@/lib/seo";
export const metadata = { title: "Privacy and settings" };
export default function Settings() {
  return (
    <>
      <AccountForm />
      {analyticsId && <AnalyticsSettings />}
    </>
  );
}
