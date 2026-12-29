"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server-config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

const INVALID_CREDENTIALS = "Invalid email or password.";
const THROTTLED =
  "Too many sign-in attempts. Please wait a few minutes and try again.";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(254)
    .pipe(z.email()),
  password: z.string().min(1).max(200),
});

export async function loginAdmin(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Admin sign-in is not configured yet. Add the Supabase environment variables first.",
    };
  }

  const ip = await getClientIp();
  const ipRate = checkRateLimit("login-ip", ip, 15, 10 * 60 * 1000);
  if (!ipRate.ok) {
    return { error: THROTTLED };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: INVALID_CREDENTIALS };
  }
  const { email, password } = parsed.data;

  const emailRate = checkRateLimit("login-email", email, 8, 10 * 60 * 1000);
  if (!emailRate.ok) {
    return { error: THROTTLED };
  }

  let signedInUserId: string | null = null;
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      return { error: INVALID_CREDENTIALS };
    }
    signedInUserId = data.user.id;
  } catch (error) {
    console.error("loginAdmin sign-in:", error);
    return {
      error: "Sign-in is temporarily unavailable. Please try again shortly.",
    };
  }

  // The Supabase user must also be an active dashboard admin.
  const { data: admin, error: adminError } = await getAdminSupabase()
    .from("admin_users")
    .select("id, role, is_active")
    .eq("id", signedInUserId)
    .in("role", ["owner", "admin"])
    .maybeSingle();

  if (adminError) {
    console.error("loginAdmin admin lookup:", adminError.message);
  }

  if (adminError || !admin || !admin.is_active) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out cleanup failures; the account has no admin rights.
    }
    return {
      error: "This account does not have access to the admin dashboard.",
    };
  }

  redirect("/admin");
}

export async function logoutAdmin(): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch (error) {
      console.error("logoutAdmin:", error);
    }
  }
  redirect("/admin/login");
}
