import "server-only";
import { cookies } from "next/headers";
import { database } from "./data";
import { AUTH_COOKIE, SESSION_SECONDS, issueToken, tokenHash, validToken, verifyPassword, hashPassword } from "./auth-security";

type AuthRow = { id: string; email: string; email_confirmed_at: string | null; encrypted_password: string; raw_user_meta_data: Record<string, unknown>; banned_until: string | null; deleted_at: string | null };
export type LocalUser = { id: string; email: string; email_confirmed_at: string | null; user_metadata: Record<string, unknown> };
function userView(row: AuthRow): LocalUser { return { id: row.id, email: row.email, email_confirmed_at: row.email_confirmed_at, user_metadata: row.raw_user_meta_data || {} }; }
let ready: Promise<unknown> | undefined;
async function ensureTables() {
  if (!ready) ready = database().begin(async tx => {
    await tx`create table if not exists auth.web_sessions (
      token_hash text primary key, user_id uuid not null references auth.users(id) on delete cascade,
      expires_at timestamptz not null, created_at timestamptz not null default now(), recovery boolean not null default false)`;
    await tx`create index if not exists web_sessions_user_id_idx on auth.web_sessions(user_id)`;
    await tx`create table if not exists auth.web_tokens (
      token_hash text primary key, user_id uuid not null references auth.users(id) on delete cascade,
      purpose text not null check(purpose in ('signup','recovery','invite')), expires_at timestamptz not null,
      consumed_at timestamptz, created_at timestamptz not null default now())`;
    await tx`revoke all on auth.web_sessions, auth.web_tokens from public`;
  }).catch(error => { ready = undefined; throw error; });
  await ready;
}
function available(row: AuthRow) { return !row.deleted_at && (!row.banned_until || Date.parse(row.banned_until) <= Date.now()); }
async function startSession(userId: string, recovery = false) {
  await ensureTables(); const token = issueToken();
  await database()`insert into auth.web_sessions(token_hash,user_id,expires_at,recovery) values (${tokenHash(token)},${userId},now()+${SESSION_SECONDS}*interval '1 second',${recovery})`;
  const jar = await cookies();
  jar.set(AUTH_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_SECONDS });
}
export async function localSession() {
  const jar = await cookies(); const token = jar.get(AUTH_COOKIE)?.value;
  if (!token || !validToken(token)) return null;
  await ensureTables();
  const rows = await database()<AuthRow[]>`select u.* from auth.users u join auth.web_sessions s on s.user_id=u.id where s.token_hash=${tokenHash(token)} and s.expires_at>now() limit 1`;
  return rows[0] && available(rows[0]) ? userView(rows[0]) : null;
}
export async function localSignIn(email: string, password: string) {
  // A dummy comparison keeps the expensive password operation on unknown-user requests.
  const rows = await database()<AuthRow[]>`select * from auth.users where lower(email)=${email.trim().toLowerCase()} limit 1`;
  const row = rows[0];
  const match = await verifyPassword(password, row?.encrypted_password || '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxvKUVmLWoJQqWHfnCvDSqHQ3e.');
  if (!row || !match || !available(row) || !row.email_confirmed_at) throw new Error("Incorrect email or password, or email not confirmed.");
  await startSession(row.id); return userView(row);
}
export async function localSignOut() {
  const jar = await cookies(); const token = jar.get(AUTH_COOKIE)?.value;
  if (token && validToken(token)) { await ensureTables(); await database()`delete from auth.web_sessions where token_hash=${tokenHash(token)}`; }
  jar.set(AUTH_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
}
export async function localUpdatePassword(password: string, currentPassword?: string) {
  const user = await localSession(); if (!user) throw new Error("Unauthorized");
  const jar = await cookies(); const token = jar.get(AUTH_COOKIE)!.value;
  const [row] = await database()<AuthRow[]>`select * from auth.users where id=${user.id}`;
  const [session] = await database()`select recovery from auth.web_sessions where token_hash=${tokenHash(token)}`;
  if (!session?.recovery && (!currentPassword || !await verifyPassword(currentPassword, row.encrypted_password))) throw new Error("Current password is required.");
  const hash = await hashPassword(password);
  await database().begin(async tx => {
    await tx`update auth.users set encrypted_password=${hash}, updated_at=now() where id=${user.id}`;
    await tx`delete from auth.web_sessions where user_id=${user.id}`;
  });
  await startSession(user.id); return user;
}
