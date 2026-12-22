import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { getSupabaseEnvironment } from "./env";
import { createPostgresDataClient } from "@/lib/postgres/data";
import { localAdminAuth } from "@/lib/postgres/auth-client";

export function createAdminClient() {
  if (process.env.DATABASE_PROVIDER === 'postgres') {
    return { ...createPostgresDataClient(), auth: { admin: localAdminAuth() } } as unknown as ReturnType<typeof createClient<Database>>;
  }
  const { url } = getSupabaseEnvironment();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY in the server environment.");
  }
  if (serviceRoleKey === process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY must not use the public Supabase key.");
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
