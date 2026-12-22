import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { browserAuth } from '@/lib/postgres/browser-auth';

export function createClient() {
  return { auth: browserAuth() } as unknown as SupabaseClient<Database>;
}
