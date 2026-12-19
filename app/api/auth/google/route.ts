import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { afterLogin } from "@/lib/auth";

// "Sign in with Google" for customer accounts (email only, no calendar access).
export async function GET(req: Request) {
  const site = process.env.SITE_URL || new URL(req.url).origin;
  if (!process.env.GOOGLE_CLIENT_ID) return NextResponse.redirect(new URL("/login?error=google", req.url));
  const nonce = randomBytes(16).toString("base64url");
  const next = afterLogin(new URL(req.url).searchParams.get("next"));
  const p = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: `${site}/api/auth/google/callback`, response_type: "code", scope: "openid email", prompt: "select_account", state: nonce });
  const res = NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + p.toString());
  res.cookies.set("pa_oauth", `${nonce}|${next}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
