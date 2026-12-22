import { NextResponse } from "next/server";
import { supabase, getBusiness } from "@/lib/data";
import { getUser } from "@/lib/auth";

// Saves a proposal to the signed-in customer's account so they can come back and buy later.
export async function POST(req: Request) {
  const email = (await getUser()); if (!email) return NextResponse.json({ error: "login" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const slug = typeof b?.slug === "string" ? b.slug.slice(0, 120) : "";
  if (!slug || !(await getBusiness(slug))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Not available" }, { status: 503 });
  await db.from("saved_proposals").upsert({ email, slug }, { onConflict: "email,slug" });
  return NextResponse.json({ ok: true });
}
