import { isSameOriginRequest } from '@/lib/request-security';
import { allowRequest } from '@/lib/rate-limit';
import { localSignIn, localSignOut, localSignUp, localRecovery, localUpdatePassword } from '@/lib/postgres/auth';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export async function POST(request: Request) {
  if (process.env.DATABASE_PROVIDER !== 'postgres') return new Response(null, { status: 404, headers });
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403, headers });
  if (!allowRequest(request, 'local-auth', 15, 60000)) return Response.json({ error: { message: 'Too many attempts. Please wait.' } }, { status: 429, headers });
  let body: Record<string, unknown>;
  try {
    const reader = request.body?.getReader(); if (!reader) throw new Error();
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > 8192) { await reader.cancel(); return new Response(null, { status: 413, headers }); } chunks.push(value); }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
  } catch { return new Response(null, { status: 400, headers }); }
  const email = typeof body.email === 'string' ? body.email.slice(0, 255) : '';
  const password = typeof body.password === 'string' ? body.password : '';
  try {
    if (body.action === 'sign-in') {
      const user = await localSignIn(email, password);
      return Response.json({ data: { user }, error: null }, { headers });
    }
    if (body.action === 'sign-out') { await localSignOut(); return Response.json({ error: null }, { headers }); }
    if (body.action === 'sign-up') {
      const raw = body.metadata && typeof body.metadata === 'object' ? body.metadata as Record<string, unknown> : {};
      const text = (key: string, max: number) => typeof raw[key] === 'string' ? raw[key].trim().slice(0, max) : '';
      if (!text('first_name', 100) || !text('last_name', 100)) throw new Error('First and last name are required.');
      await localSignUp({ email, password, metadata: { first_name: text('first_name',100), last_name: text('last_name',100), phone: text('phone',30), marketing_opt_in: raw.marketing_opt_in === true } });
      return Response.json({ data: { user: null, session: null }, error: null }, { headers });
    }
    if (body.action === 'forgot') { await localRecovery(email); return Response.json({ error: null }, { headers }); }
    if (body.action === 'update') {
      const user = await localUpdatePassword(password, typeof body.current_password === 'string' ? body.current_password : undefined);
      return Response.json({ data: { user }, error: null }, { headers });
    }
    return new Response(null, { status: 400, headers });
  } catch (error) {
    const message = body.action === 'sign-in' ? 'Incorrect email or password, or email not confirmed.' : error instanceof Error ? error.message : 'Unable to complete account request.';
    return Response.json({ data: { user: null, session: null }, error: { message } }, { status: body.action === 'sign-in' ? 401 : 400, headers });
  }
}
