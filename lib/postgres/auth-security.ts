import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

export const AUTH_COOKIE = "levien-session";
export const SESSION_SECONDS = 8 * 60 * 60;
export function issueToken() { return randomBytes(32).toString("base64url"); }
export function tokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function validToken(token: string) { return /^[A-Za-z0-9_-]{43}$/.test(token); }
export function strongPassword(value: string) {
  return value.length >= 8 && Buffer.byteLength(value, "utf8") <= 72 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}
export async function hashPassword(value: string) {
  if (!strongPassword(value)) throw new Error("Use an 8+ character password with uppercase, lowercase, number and symbol (maximum 72 UTF-8 bytes).");
  return bcrypt.hash(value, 12);
}
export async function verifyPassword(value: string, hash: string) {
  if (!value || Buffer.byteLength(value, "utf8") > 72 || !/^\$2[aby]\$\d{2}\$/.test(hash)) return false;
  return bcrypt.compare(value, hash);
}
