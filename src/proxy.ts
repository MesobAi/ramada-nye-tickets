import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/config";

/**
 * Refreshes the Supabase auth session for admin routes so Server Components
 * and Server Actions always see a valid JWT. Authorization itself (the
 * admin_users check) happens in the admin layout and every server action.
 */
export async function proxy(request: NextRequest) {
  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Do not run code between createServerClient and getUser(); it refreshes
  // the session and writes rotated cookies onto the response.
  try {
    await supabase.auth.getUser();
  } catch (error) {
    console.error("proxy auth refresh:", error);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
