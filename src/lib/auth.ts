import "server-only";
import { redirect } from "next/navigation";
import { getAdminSupabase } from "./supabase/admin";
import { isSupabaseConfigured } from "./supabase/server-config";
import { createSupabaseServerClient } from "./supabase/server";

export type AdminSession = {
  id: string;
  email: string;
  fullName: string;
  role: "owner" | "admin";
};

/**
 * Verifies the signed-in Supabase user cookie against `admin_users.is_active`.
 * Never trusts client state and never auto-creates admin rows.
 */
export async function getCurrentAdmin(): Promise<AdminSession | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) return null;

    const { data: admin, error: adminError } = await getAdminSupabase()
      .from("admin_users")
      .select("id, email, full_name, role, is_active")
      .eq("id", user.id)
      .in("role", ["owner", "admin"])
      .maybeSingle();

    if (
      adminError ||
      !admin ||
      !admin.is_active ||
      (admin.role !== "owner" && admin.role !== "admin")
    ) {
      return null;
    }

    return {
      id: admin.id,
      email: admin.email,
      fullName: admin.full_name || admin.email.split("@")[0] || "Admin",
      role: admin.role === "owner" ? "owner" : "admin",
    };
  } catch (error) {
    console.error("getCurrentAdmin:", error);
    return null;
  }
}

export async function isAdmin(): Promise<boolean> {
  return Boolean(await getCurrentAdmin());
}

export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new Error("UNAUTHORIZED");
  }
  return admin;
}

export async function requireAdminPage(): Promise<AdminSession> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }
  return admin;
}