import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";
import { getSupabaseEnvironment } from "./env";
import { localServerAuth } from "@/lib/postgres/auth-client";

export async function createClient() {
  if (process.env.DATABASE_PROVIDER === 'postgres') {
    return { auth: localServerAuth() } as unknown as ReturnType<typeof createServerClient<Database>>;
  }
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnvironment();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot always write cookies.
          // Authentication refresh will be handled by a proxy in a later sprint.
        }
      },
    },
  });
}
