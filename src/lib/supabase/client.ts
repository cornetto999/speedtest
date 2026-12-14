"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { supabaseUrl, supabaseKey } from "./config";
export function createClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
