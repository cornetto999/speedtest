import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseUrl, supabaseKey } from "./config";
import type { Database } from "@/types/database";
export async function createClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) =>
            store.set(name, value, options),
          );
        } catch {
          /* Server Components refresh through proxy. */
        }
      },
    },
  });
}
export async function getAccount() {
  const client = await createClient();
  if (!client) return { client: null, user: null };
  const {
    data: { user },
  } = await client.auth.getUser();
  return { client, user };
}
