/** Public Supabase environment helpers. Server-only secrets live in server-config.ts. */

export function getSupabaseEnv() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  };
}

export const RECEIPTS_BUCKET = "receipts";
