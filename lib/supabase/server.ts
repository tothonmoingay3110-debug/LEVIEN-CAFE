import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { localServerAuth } from "@/lib/postgres/auth-client";

export async function createClient() {
  return { auth: localServerAuth() } as unknown as SupabaseClient<Database>;
}
