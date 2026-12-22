import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabase } from "@/lib/data";
import { normEmail, userCookie, afterLogin } from "@/lib/auth";

export async function GET(req: Request) {
  const u = new URL(req.url); const site = process.env.SITE_URL || u.origin;
  const [nonce, next] = ((await cookies()).get("pa_oauth")?.value || "").split("|");
  const fail = () => NextResponse.redirect(new URL("/login?error=google", req.url));
  if (!nonce || u.searchParams.get("state") !== nonce || !u.searchParams.get("code")) return fail();
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: u.searchParams.get("code")!, client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", redirect_uri: `${site}/api/auth/google/callback`, grant_type: "authorization_code" }) }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  let claims: { email?: string; email_verified?: boolean } = {};
  try { claims = JSON.parse(Buffer.from(String(j.id_token).split(".")[1], "base64url").toString()); } catch { return fail(); }
  const email = normEmail(claims.email);
  if (!r?.ok || !email || claims.email_verified === false) return fail();
  const db = supabase(); if (db) await db.from("accounts").upsert({ email, last_login: new Date().toISOString() }, { onConflict: "email" });
  const res = NextResponse.redirect(new URL(afterLogin(next), req.url));
  const c = userCookie(email); res.cookies.set(c.name, c.value, c.options);
  res.cookies.set("pa_oauth", "", { path: "/", maxAge: 0 });
  return res;
}
