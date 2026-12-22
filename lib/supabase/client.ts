import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { getSupabaseEnvironment } from "./env";
import { browserAuth } from '@/lib/postgres/browser-auth';

export function createClient() {
  if (process.env.NEXT_PUBLIC_DATABASE_PROVIDER === 'postgres') {
    return { auth: browserAuth() } as unknown as ReturnType<typeof createBrowserClient<Database>>;
  }
  const { url, publishableKey } = getSupabaseEnvironment();
  return createBrowserClient<Database>(url, publishableKey);
}
