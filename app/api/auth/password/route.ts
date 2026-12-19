import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { normEmail, checkPassword, userCookie } from "@/lib/auth";

const hits = new Map<string, number[]>();
// Sign in with email + password. Locks an account for 15 minutes after 8 wrong tries.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const email = normEmail(b?.email), pw = typeof b?.password === "string" ? b.password : "";
  if (!email || !pw) return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 600_000); list.push(now); hits.set(ip, list);
  if (list.length > 20) return NextResponse.json({ error: "Too many tries. Please wait 10 minutes." }, { status: 429 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Sign-in isn't available yet." }, { status: 503 });
  const { data: acct } = await db.from("accounts").select("email,password_hash,failed_logins,locked_until").eq("email", email).maybeSingle();
  if (acct?.locked_until && Date.parse(acct.locked_until) > now) return NextResponse.json({ error: "Too many wrong tries. Wait 15 minutes or use an email code." }, { status: 429 });
  const ok = !!acct?.password_hash && checkPassword(pw, acct.password_hash);
  if (!ok) {
    if (acct) {
      const fails = (acct.failed_logins || 0) + 1;
      await db.from("accounts").update({ failed_logins: fails >= 8 ? 0 : fails, locked_until: fails >= 8 ? new Date(now + 15 * 60_000).toISOString() : null }).eq("email", email);
    }
    return NextResponse.json({ error: acct && !acct.password_hash ? "No password set yet. Use an email code or Google, then set one on My account." : "Wrong email or password." }, { status: 400 });
  }
  await db.from("accounts").update({ failed_logins: 0, locked_until: null, last_login: new Date().toISOString() }).eq("email", email);
  const res = NextResponse.json({ ok: true });
  const c = userCookie(email); res.cookies.set(c.name, c.value, c.options);
  return res;
}
