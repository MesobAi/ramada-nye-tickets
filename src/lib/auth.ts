import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getAdminSupabase } from "./supabase/admin";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";

export type AdminRole = "owner" | "admin";

export type AdminSession = {
  userId: string;
  email: string;
  fullName: string | null;
  role: AdminRole;
};

/**
 * Resolves the signed-in Supabase user and confirms they are an active row in
 * public.admin_users. The auth user alone is not enough: every admin page and
 * server action must go through this check.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) return null;

    const { data: admin, error: adminError } = await getAdminSupabase()
      .from("admin_users")
      .select("email, full_name, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("getAdminSession admin lookup:", adminError.message);
      return null;
    }
    if (!admin || !admin.is_active) return null;

    return {
      userId: user.id,
      email: admin.email,
      fullName: admin.full_name ?? null,
      role: admin.role as AdminRole,
    };
  } catch (error) {
    console.error("getAdminSession failed:", error);
    return null;
  }
});

/** Page guard: redirects to the login screen when not an active admin. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** Server Action guard: throws a safe error message when not an active admin. */
export async function assertAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
