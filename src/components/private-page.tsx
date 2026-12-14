import { getAccount } from "@/lib/supabase/server";
import { AuthRequired } from "./ui/shared";
export async function PrivatePage({ children }: { children: React.ReactNode }) {
  const { user, client } = await getAccount();
  return user ? children : <AuthRequired configured={Boolean(client)} />;
}
