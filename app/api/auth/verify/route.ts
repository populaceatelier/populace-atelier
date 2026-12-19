import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { normEmail, codeHash, sameHash, userCookie, hashPassword, passwordProblem } from "@/lib/auth";

const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const email = normEmail(b?.email), code = String(b?.code || "").replace(/\D/g, "");
  if (!email || code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 600_000); list.push(now); hits.set(ip, list);
  if (list.length > 15) return NextResponse.json({ error: "Too many tries. Please wait 10 minutes." }, { status: 429 });
  // Create account / reset password: the new password is only saved once the email code proves the email is theirs.
  const newPw = typeof b?.password === "string" && b.password ? b.password : null;
  if (newPw) { const p = passwordProblem(newPw); if (p) return NextResponse.json({ error: p }, { status: 400 }); }
  const db = supabase(); if (!db) return NextResponse.json({ error: "Sign-in isn't available yet." }, { status: 503 });
  const { data: row } = await db.from("login_codes").select("id,code_hash,tries").eq("email", email).eq("used", false)
    .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row || row.tries >= 5) return NextResponse.json({ error: "That code expired. Send a new one." }, { status: 400 });
  // Count this try atomically: only succeeds if nobody else counted a try in between (stops parallel guessing).
  const { data: counted } = await db.from("login_codes").update({ tries: row.tries + 1 }).eq("id", row.id).eq("tries", row.tries).eq("used", false).select("id");
  if (!counted?.length) return NextResponse.json({ error: "Please try again." }, { status: 429 });
  if (!sameHash(row.code_hash, codeHash(email, code))) return NextResponse.json({ error: "That code isn't right." }, { status: 400 });
  const { data: claimed } = await db.from("login_codes").update({ used: true }).eq("id", row.id).eq("used", false).select("id");
  if (!claimed?.length) return NextResponse.json({ error: "That code was already used. Send a new one." }, { status: 400 });
  await db.from("accounts").upsert({ email, last_login: new Date().toISOString(), ...(newPw ? { password_hash: hashPassword(newPw), failed_logins: 0, locked_until: null } : {}) }, { onConflict: "email" });
  const res = NextResponse.json({ ok: true });
  const c = userCookie(email); res.cookies.set(c.name, c.value, c.options);
  return res;
}
