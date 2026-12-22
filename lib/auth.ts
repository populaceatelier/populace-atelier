import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "crypto";
import { sign, verify } from "@/lib/secret";

// Customer sign-in: a signed cookie holding their email. No passwords stored anywhere.
const COOKIE = "pa_user", DAYS = 60;
export const normEmail = (e: unknown) => (typeof e === "string" ? e.trim().toLowerCase().slice(0, 200) : "");
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export function userCookie(email: string) {
  const exp = Date.now() + DAYS * 86400_000;
  const v = `${Buffer.from(email).toString("base64url")}.${exp}`;
  return { name: COOKIE, value: `${v}.${sign("user:" + v)}`, options: { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: DAYS * 86400 } };
}
export async function getUser(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value || "";
  const [e, exp, sig] = raw.split(".");
  if (!e || !exp || !sig || Number(exp) < Date.now() || !verify("user:" + `${e}.${exp}`, sig)) return null;
  try { return Buffer.from(e, "base64url").toString(); } catch { return null; }
}
export const clearUser = { name: COOKIE, value: "", options: { path: "/", maxAge: 0 } };

export const codeHash = (email: string, code: string) => createHash("sha256").update(`${email}:${code}:${process.env.TOKEN_KEY || process.env.RETELL_WEBHOOK_TOKEN || ""}`).digest("hex");
export const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
// Only allow redirects back into our own site.
export const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?!\/)[\w\-./?=&%#]*$/.test(n) ? n : "/");
// After signing in or up: home page, unless they were in the middle of something (saving designs, setup, their receptionist).
export const afterLogin = (n: unknown) => { const x = safeNext(n); return /^\/(p|welcome|my-receptionist|staff|app)(\/|\?|$)/.test(x) ? x : "/"; };

// Passwords: scrypt with a random salt per account. Only the hash is stored.
import { scryptSync, randomBytes } from "crypto";
export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${scryptSync(pw, salt, 64).toString("base64")}`;
}
export function checkPassword(pw: string, stored: string | null | undefined) {
  const [kind, salt, hash] = (stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const a = scryptSync(pw, Buffer.from(salt, "base64"), 64), b = Buffer.from(hash, "base64");
  return a.length === b.length && timingSafeEqual(a, b);
}
export const passwordProblem = (pw: unknown) =>
  typeof pw !== "string" || pw.length < 8 ? "Use at least 8 characters." : pw.length > 200 ? "That's too long." : /^(.)\1+$/.test(pw) || /^(password|12345678|qwerty)/i.test(pw) ? "Pick a harder password." : "";
