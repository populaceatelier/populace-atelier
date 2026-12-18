import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { normEmail, codeHash, sameHash, userCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const email = normEmail(b?.email), code = String(b?.code || "").replace(/\D/g, "");
  if (!email || code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Sign-in isn't available yet." }, { status: 503 });
  const { data: row } = await db.from("login_codes").select("id,code_hash,tries").eq("email", email).eq("used", false)
    .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row || row.tries >= 5) return NextResponse.json({ error: "That code expired. Send a new one." }, { status: 400 });
  await db.from("login_codes").update({ tries: row.tries + 1 }).eq("id", row.id);
  if (!sameHash(row.code_hash, codeHash(email, code))) return NextResponse.json({ error: "That code isn't right." }, { status: 400 });
  await db.from("login_codes").update({ used: true }).eq("id", row.id);
  await db.from("accounts").upsert({ email, last_login: new Date().toISOString() }, { onConflict: "email" });
  const res = NextResponse.json({ ok: true });
  const c = userCookie(email); res.cookies.set(c.name, c.value, c.options);
  return res;
}
