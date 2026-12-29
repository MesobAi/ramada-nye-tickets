// Bootstraps (or resets) the initial owner admin account.
// Usage: npm run seed:admin  (reads .env.local if present, otherwise process.env)
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
const fullName = (process.env.SEED_ADMIN_NAME ?? "Owner").trim() || "Owner";

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!url || !serviceRoleKey) {
  fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
}
if (!email || !password) {
  fail("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required.");
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail("SEED_ADMIN_EMAIL must be a valid email address.");
}
if (password.length < 12) {
  fail("SEED_ADMIN_PASSWORD must be at least 12 characters long.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserByEmail(targetEmail) {
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) fail(`Could not list auth users: ${error.message}`);
    const match = data.users.find(
      (user) => (user.email ?? "").toLowerCase() === targetEmail,
    );
    if (match) return match;
    if (data.users.length < 200) break;
  }
  return null;
}

const LEGACY_ADMIN_EMAIL = "owner@ramada.local";
const legacy = await findUserByEmail(LEGACY_ADMIN_EMAIL);
if (legacy && legacy.email?.toLowerCase() !== email) {
  await supabase.from("admin_users").delete().eq("id", legacy.id);
  const { error: delErr } = await supabase.auth.admin.deleteUser(legacy.id);
  if (delErr) {
    fail(`Could not remove legacy admin user ${LEGACY_ADMIN_EMAIL}: ${delErr.message}`);
  }
  console.log(`• Removed legacy admin user ${LEGACY_ADMIN_EMAIL}`);
}

const existing = await findUserByEmail(email);
let userId;

if (existing) {
  const { data, error } = await supabase.auth.admin.updateUserById(
    existing.id,
    {
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    },
  );
  if (error) fail(`Could not update auth user: ${error.message}`);
  userId = data.user.id;
  console.log(`• Updated existing auth user ${email}`);
} else {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) fail(`Could not create auth user: ${error.message}`);
  userId = data.user.id;
  console.log(`• Created auth user ${email}`);
}

const { error: upsertError } = await supabase.from("admin_users").upsert(
  {
    id: userId,
    email,
    full_name: fullName,
    role: "owner",
    is_active: true,
  },
  { onConflict: "id" },
);
if (upsertError) fail(`Could not upsert admin_users row: ${upsertError.message}`);

console.log(`✓ Admin owner ready: ${email} (${userId})`);
