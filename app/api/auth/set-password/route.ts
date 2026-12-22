import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { getUser, hashPassword, passwordProblem } from "@/lib/auth";

// Signed-in customers set or change a password (they proved the email with a code or Google first).
export async function POST(req: Request) {
  const email = (await getUser()); if (!email) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const b = await req.json().catch(() => null);
  const problem = passwordProblem(b?.password); if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Not available" }, { status: 503 });
  const { error } = await db.from("accounts").upsert({ email, password_hash: hashPassword(b.password), failed_logins: 0, locked_until: null }, { onConflict: "email" });
  if (error) return NextResponse.json({ error: "Couldn't save. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
