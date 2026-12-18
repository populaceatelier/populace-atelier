import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { getOrder } from "@/lib/orders";

// Saves a customer's setup answers (booking alerts, domain choice, etc.)
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.slug !== "string" || typeof b.session !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  // Only real paid orders can save setup answers (stops junk in the database).
  const order = await getOrder(b.session);
  if (!order || order.slug !== b.slug) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  const clean = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : null);
  const row = {
    session_id: b.session.slice(0, 200),
    slug: b.slug.slice(0, 120),
    design: clean(b.design),
    alert_method: clean(b.alertMethod),
    alert_contact: clean(b.alertContact),
    domain_choice: clean(b.domainChoice),
    domain_name: clean(b.domainName),
    steps_done: Array.isArray(b.done) ? b.done.slice(0, 12).map((x: unknown) => String(x).slice(0, 20)) : [],
    updated_at: new Date().toISOString(),
  };
  const db = supabase();
  if (!db) return NextResponse.json({ ok: true, saved: false });
  const { error } = await db.from("onboarding").upsert(row, { onConflict: "session_id" });
  if (error) { console.error("db error:", error); return NextResponse.json({ error: "Couldn't save (database: " + error.message + ")" }, { status: 500 }); }
  return NextResponse.json({ ok: true, saved: true });
}

// Progress saved on the server, so the setup page picks up where they left off on any device.
export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") || "";
  const order = await getOrder(session);
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 403 });
  const db = supabase(); if (!db) return NextResponse.json({});
  const { data } = await db.from("onboarding").select("steps_done,alert_method,alert_contact,domain_choice,domain_name").eq("session_id", session).maybeSingle();
  return NextResponse.json(data ? { done: data.steps_done || [], alertMethod: data.alert_method, alertContact: data.alert_contact, domainChoice: data.domain_choice, domainName: data.domain_name } : {});
}
