"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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

// Best-effort per-instance brute-force throttle. Supabase Auth also applies
// its own rate limits; this simply blunts repeated guesses in one instance.
type Attempt = { count: number; firstAt: number };
const THROTTLE_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 8;

const globalForThrottle = globalThis as typeof globalThis & {
  __ramadaLoginAttempts?: Map<string, Attempt>;
};
const loginAttempts =
  globalForThrottle.__ramadaLoginAttempts ??
  (globalForThrottle.__ramadaLoginAttempts = new Map<string, Attempt>());

function isThrottled(key: string): boolean {
  const now = Date.now();
  const attempt = loginAttempts.get(key);
  if (!attempt) return false;
  if (now - attempt.firstAt > THROTTLE_WINDOW_MS) {
    loginAttempts.delete(key);
    return false;
  }
  return attempt.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailure(key: string) {
  const now = Date.now();
  const attempt = loginAttempts.get(key);
  if (!attempt || now - attempt.firstAt > THROTTLE_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAt: now });
  } else {
    attempt.count += 1;
  }
}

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

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: INVALID_CREDENTIALS };
  }
  const { email, password } = parsed.data;

  const throttleKey = email;
  if (isThrottled(throttleKey)) {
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
      recordFailure(throttleKey);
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
    .select("id, is_active")
    .eq("id", signedInUserId)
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
    recordFailure(throttleKey);
    return {
      error: "This account does not have access to the admin dashboard.",
    };
  }

  loginAttempts.delete(throttleKey);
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
