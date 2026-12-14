import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl, supabaseKey } from "./config";
import type { Database } from "@/types/database";
/** Public aggregate reads must never attach a user's cookies to a cacheable response. */
export function createPublicClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  return createClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
