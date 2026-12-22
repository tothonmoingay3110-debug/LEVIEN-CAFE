// Temporary private startup maintenance; no HTTP handler or fixture API.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.DATABASE_PROVIDER !== 'postgres' || !process.env.DATABASE_URL) return;
  const { cleanupEmailCheck } = await import('./lib/postgres/cleanup-email-check');
  await cleanupEmailCheck();
}
