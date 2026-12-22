import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { createPostgresDataClient } from "@/lib/postgres/data";
import { localAdminAuth } from "@/lib/postgres/auth-client";

export function createAdminClient() {
  return { ...createPostgresDataClient(), auth: { admin: localAdminAuth() } } as unknown as SupabaseClient<Database>;
}
