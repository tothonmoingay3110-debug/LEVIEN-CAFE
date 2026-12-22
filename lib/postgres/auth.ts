import "server-only";
import { cookies } from "next/headers";
import { database } from "./data";
import { AUTH_COOKIE, SESSION_SECONDS, issueToken, tokenHash, validToken, verifyPassword, hashPassword } from "./auth-security";
import { authEmailSettings, sendAccountLink } from "./auth-email";
import { randomUUID } from "node:crypto";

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
function available(row: AuthRow) {
  const fixture = row.raw_user_meta_data?.migration_fixture === true;
  const fixtureExpiry = Date.parse(String(row.raw_user_meta_data?.migration_fixture_expires_at || ''));
  return (!fixture || (Number.isFinite(fixtureExpiry) && fixtureExpiry > Date.now())) && !row.deleted_at && (!row.banned_until || Date.parse(row.banned_until) <= Date.now());
}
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

function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email address.');
  return email;
}
export async function localCreateUser(input: { email: string; password: string; email_confirm?: boolean; user_metadata?: Record<string, unknown> }) {
  const email = normalizeEmail(input.email), hash = await hashPassword(input.password), id = randomUUID();
  const rows = await database()<AuthRow[]>`insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    values (${id},'authenticated','authenticated',${email},${hash},${input.email_confirm ? new Date().toISOString() : null},'{"provider":"email","providers":["email"]}'::jsonb,${database().json(JSON.parse(JSON.stringify(input.user_metadata || {})))},now(),now()) returning *`;
  return userView(rows[0]);
}
async function emailToken(userId: string, email: string, purpose: 'signup' | 'recovery' | 'invite') {
  authEmailSettings(); await ensureTables(); const token = issueToken(), hash = tokenHash(token);
  await database().begin(async tx => {
    await tx`update auth.web_tokens set consumed_at=now() where user_id=${userId} and purpose=${purpose} and consumed_at is null`;
    await tx`insert into auth.web_tokens(token_hash,user_id,purpose,expires_at) values (${hash},${userId},${purpose},now()+interval '1 hour')`;
  });
  try { await sendAccountLink(email, token, purpose); }
  catch (error) { await database()`delete from auth.web_tokens where token_hash=${hash}`; throw error; }
}
export async function localSignUp(input: { email: string; password: string; metadata: Record<string, unknown> }) {
  authEmailSettings(); const email = normalizeEmail(input.email);
  const [existing] = await database()<AuthRow[]>`select * from auth.users where lower(email)=${email} limit 1`;
  if (existing) { if (!existing.email_confirmed_at && available(existing)) await emailToken(existing.id, email, 'signup'); return null; }
  const user = await localCreateUser({ email, password: input.password, user_metadata: { ...input.metadata, account_type: 'customer' } });
  await emailToken(user.id, email, 'signup'); return null;
}
export async function localRecovery(emailInput: string) {
  authEmailSettings(); const email = normalizeEmail(emailInput);
  const [row] = await database()<AuthRow[]>`select * from auth.users where lower(email)=${email} limit 1`;
  if (row && available(row)) await emailToken(row.id, email, 'recovery');
}
export async function localVerifyToken(token: string, purpose: string) {
  if (!validToken(token) || !['signup', 'recovery', 'invite'].includes(purpose)) throw new Error('Invalid or expired confirmation link.');
  await ensureTables();
  const user = await database().begin(async tx => {
    const [link] = await tx`select * from auth.web_tokens where token_hash=${tokenHash(token)} and purpose=${purpose} and consumed_at is null and expires_at>now() for update`;
    if (!link) throw new Error('Invalid or expired confirmation link.');
    const [row] = await tx<AuthRow[]>`select * from auth.users where id=${link.user_id} for update`;
    if (!row || !available(row)) throw new Error('Account unavailable.');
    await tx`update auth.web_tokens set consumed_at=now() where token_hash=${tokenHash(token)}`;
    await tx`update auth.users set email_confirmed_at=coalesce(email_confirmed_at,now()),updated_at=now() where id=${row.id}`;
    await tx`update public.customer_profiles set email_verified_at=coalesce(email_verified_at,now()) where auth_user_id=${row.id}`;
    return row.id;
  });
  await startSession(user, purpose !== 'signup'); return localSession();
}
export async function localAdminUpdateUser(userId: string, input: { password?: string; user_metadata?: Record<string, unknown> }) {
  const hash = input.password ? await hashPassword(input.password) : null;
  await database().begin(async tx => {
    if (hash) { await tx`update auth.users set encrypted_password=${hash},updated_at=now() where id=${userId}`; await tx`delete from auth.web_sessions where user_id=${userId}`; }
    if (input.user_metadata) await tx`update auth.users set raw_user_meta_data=coalesce(raw_user_meta_data,'{}'::jsonb)||${tx.json(JSON.parse(JSON.stringify(input.user_metadata)))},updated_at=now() where id=${userId}`;
  });
  const [row] = await database()<AuthRow[]>`select * from auth.users where id=${userId}`;
  if (!row) throw new Error('User not found.'); return userView(row);
}
export async function localAdminDeleteUser(id: string) { await database()`delete from auth.users where id=${id}`; }
export async function localInvite(emailInput: string, metadata: Record<string, unknown>) {
  authEmailSettings(); const email = normalizeEmail(emailInput);
  const [existing] = await database()<AuthRow[]>`select * from auth.users where lower(email)=${email} limit 1`;
  const user = existing ? userView(existing) : await localCreateUser({ email, password: issueToken()+'aA1!', user_metadata: metadata });
  if (existing && !available(existing)) throw new Error('Account unavailable.');
  await emailToken(user.id, email, 'invite'); return user;
}
