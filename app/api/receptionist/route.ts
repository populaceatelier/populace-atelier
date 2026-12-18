import { NextResponse } from "next/server";
import { supabase, getBusiness } from "@/lib/data";
import { emptyConfig, sanitize, paidReceptionist, fromBusiness, type RecConfig } from "@/lib/receptionist";
import { provision, refreshPrompt } from "@/lib/provision";

// GET ?session=… → saved setup. POST {session, config} → save (and update the live receptionist).
export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") || "";
  const order = await paidReceptionist(session);
  if (!order) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  const db = supabase();
  const { data } = db ? await db.from("receptionists").select("config,status,phone_number,minutes_included,cal_api_key,cal_event_type_id").eq("session_id", session).maybeSingle() : { data: null };
  const biz = await getBusiness(order.slug);
  const autofill = biz ? fromBusiness(biz) : null;
  const config = (data?.config as RecConfig) || { ...emptyConfig(biz?.name, biz?.address, biz?.trade), ...(autofill || {}) };
  return NextResponse.json({ config, autofill, calConnected: !!(data?.cal_api_key && data?.cal_event_type_id), calEventTypeId: data?.cal_event_type_id ?? null, status: data?.status || "new", phone: data?.phone_number || "", tier: order.tier, minutes: order.minutes });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.session !== "string" || typeof b.config !== "object") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const order = await paidReceptionist(b.session);
  if (!order) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  const db = supabase();
  if (!db) return NextResponse.json({ error: "Setup isn't available yet. Please tap Help." }, { status: 503 });

  const { data: existing } = await db.from("receptionists").select("config,retell_llm_id").eq("session_id", b.session).maybeSingle();
  const biz = await getBusiness(order.slug);
  const base = (existing?.config as RecConfig) || emptyConfig(biz?.name, biz?.address, biz?.trade);
  const config = sanitize(b.config, base);
  if (!config.shopName) return NextResponse.json({ error: "Add your shop name." }, { status: 400 });

  const { error } = await db.from("receptionists").upsert({
    session_id: b.session, slug: order.slug, tier: order.tier, billing: order.billing, minutes_included: order.minutes,
    config, updated_at: new Date().toISOString(),
    ...calFields(b.cal),
  }, { onConflict: "session_id" });
  if (error) return NextResponse.json({ error: "Couldn't save (database: " + error.message + ")" }, { status: 500 });

  let note = "";
  try {
    if (existing?.retell_llm_id) { await refreshPrompt(b.session); note = "Your receptionist is updated."; }
    else if (process.env.AUTO_PROVISION === "1") { await provision(b.session, { buyNumber: true }); note = "Your receptionist is being set up now."; }
  } catch (e) { console.error("receptionist update failed:", e); note = "Saved. We'll finish the update shortly."; }
  return NextResponse.json({ ok: true, note });
}

// Optional calendar connection from step 6: { apiKey, eventTypeId }. Blank apiKey keeps the saved one.
function calFields(cal: unknown) {
  if (!cal || typeof cal !== "object") return {};
  const c = cal as { apiKey?: unknown; eventTypeId?: unknown; disconnect?: unknown };
  if (c.disconnect === true) return { cal_api_key: null, cal_event_type_id: null };
  const out: Record<string, unknown> = {};
  if (typeof c.apiKey === "string" && /^cal_(live|test)_[A-Za-z0-9]{10,}$/.test(c.apiKey.trim())) out.cal_api_key = c.apiKey.trim();
  const id = parseInt(String(c.eventTypeId ?? ""), 10);
  if (Number.isFinite(id) && id > 0) out.cal_event_type_id = id;
  return out;
}
