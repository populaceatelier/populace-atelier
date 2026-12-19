import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { supabase } from "@/lib/data";
import { normEmail, validEmail, codeHash } from "@/lib/auth";
import { sendEmail } from "@/lib/email";

const hits = new Map<string, number[]>();
// Emails a 6-digit sign-in code. Limited per email and per device to stop abuse.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const email = normEmail(b?.email);
  if (!validEmail(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 600_000); list.push(now); hits.set(ip, list);
  if (list.length > 8) return NextResponse.json({ error: "Too many tries. Please wait 10 minutes." }, { status: 429 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Sign-in isn't available yet." }, { status: 503 });
  const { count } = await db.from("login_codes").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", new Date(now - 3600_000).toISOString());
  if ((count || 0) >= 5) return NextResponse.json({ error: "Too many codes. Please wait an hour or use Google." }, { status: 429 });
  const code = String(randomInt(100000, 1000000));
  const { error } = await db.from("login_codes").insert({ email, code_hash: codeHash(email, code), expires_at: new Date(now + 15 * 60_000).toISOString() });
  if (error) { console.error("login_codes insert", error.message); return NextResponse.json({ error: "Couldn't send a code. Please try again." }, { status: 500 }); }
  const sent = await sendEmail(email, `Your Populace Atelier code: ${code}`, [`Your sign-in code is ${code}`, "It works for 15 minutes. If you didn't ask for it, ignore this email."]);
  if (!sent) return NextResponse.json({ error: "Email isn't working right now. Please use Sign in with Google." }, { status: 503 });
  return NextResponse.json({ ok: true });
}
