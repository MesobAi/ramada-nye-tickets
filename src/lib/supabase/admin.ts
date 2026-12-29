import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./config";
import { getSupabaseServiceRoleKey } from "./server-config";

let cached: SupabaseClient | null = null;

/**
 * Service-role Supabase client. Bypasses RLS, so it must only be used in
 * server actions / route handlers after validating and authorizing the caller.
 * Never import this module from a Client Component.
 */
export function getAdminSupabase(): SupabaseClient {
  if (cached) return cached;
  const { url } = getSupabaseEnv();
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase admin credentials are not configured.");
  }
  cached = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
