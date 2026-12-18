import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";

// Saves a customer's setup answers (booking alerts, domain choice, etc.)
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.slug !== "string" || typeof b.session !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const clean = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : null);
  const row = {
    session_id: b.session.slice(0, 200),
    slug: b.slug.slice(0, 120),
    design: clean(b.design),
    alert_method: clean(b.alertMethod),
    alert_contact: clean(b.alertContact),
    domain_choice: clean(b.domainChoice),
    domain_name: clean(b.domainName),
    steps_done: Array.isArray(b.done) ? b.done.slice(0, 10).map(String) : [],
    updated_at: new Date().toISOString(),
  };
  const db = supabase();
  if (!db) return NextResponse.json({ ok: true, saved: false });
  const { error } = await db.from("onboarding").upsert(row, { onConflict: "session_id" });
  if (error) { console.error("db error:", error); return NextResponse.json({ error: "Couldn't save (database: " + error.message + ")" }, { status: 500 }); }
  return NextResponse.json({ ok: true, saved: true });
}
