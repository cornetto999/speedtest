export const dynamic = "force-dynamic";
import { AccountForm } from "@/components/account-form";
import { PrivatePage } from "@/components/private-page";
export default function Profile() {
  return (
    <PrivatePage>
      <AccountForm profileOnly />
    </PrivatePage>
  );
}
