import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { ownsShop } from "@/lib/owner";
import { sanitize, withDefaults, type RecConfig } from "@/lib/receptionist";
import { refreshPrompt, pauseToShop } from "@/lib/provision";
import { setNumberAgent } from "@/lib/retell";
import { sendText } from "@/lib/sms";
import { ADDONS, isAddon } from "@/lib/addons";
import { adminAlert } from "@/lib/alerts";
import { getOrder } from "@/lib/orders";
import { getBusiness } from "@/lib/data";

// Owner app actions: update an order's status, or change order and payment settings.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const s = typeof b?.s === "string" ? b.s : "";
  if (!(await ownsShop(s))) return NextResponse.json({ error: "Not signed in to this business." }, { status: 401 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  if (b?.action === "order_status") {
    const id = String(b.id || ""), status = String(b.status || "");
    if (!/^[0-9a-f-]{36}$/.test(id) || !["accepted", "ready", "done", "cancelled"].includes(status)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
    const { data: o } = await db.from("phone_orders").update({ status }).eq("id", id).eq("session_id", s).select("phone,customer_name,status").maybeSingle();
    if (!o) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    let texted = false;
    if (status === "ready" && o.phone) {
      const { data: rec } = await db.from("receptionists").select("config").eq("session_id", s).maybeSingle();
      texted = await sendText(o.phone, `Hi ${(o.customer_name || "").split(" ")[0] || "there"}, your order from ${(rec?.config as RecConfig | null)?.shopName || "us"} is ready for pickup.`);
    }
    return NextResponse.json({ ok: true, texted });
  }

  // Owner tapped Unlock on a locked tab: save it and tell you. Nothing is charged here.
  if (b?.action === "unlock") {
    const id = String(b.addon || ""); if (!isAddon(id)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
    const a = ADDONS[id];
    await db.from("addons").upsert({ session_id: s, addon: id, status: "requested" }, { onConflict: "session_id,addon", ignoreDuplicates: true });
    const { data: ord } = await db.from("orders").select("slug,email").eq("session_id", s).maybeSingle();
    const o = ord || (await getOrder(s));
    const name = (o?.slug && (await getBusiness(o.slug))?.name) || o?.slug || "A shop";
    await adminAlert("addon_request", `${name} (${o?.email || "no email"}) wants ${a.name}, ${a.price}. ${a.soon ? "Waiting list only: it isn't ready yet." : "Email them to confirm the price, then turn it on in Admin → Add-ons."}`, s);
    return NextResponse.json({ ok: true });
  }

  if (b?.action === "pause" || b?.action === "resume") {
    const { data: r } = await db.from("receptionists").select("phone_number,retell_agent_id,status").eq("session_id", s).maybeSingle();
    if (!r?.phone_number || !r.retell_agent_id) return NextResponse.json({ error: "Your receptionist isn't live yet." }, { status: 400 });
    if (b.action === "pause") { await pauseToShop(s); return NextResponse.json({ ok: true }); }
    await setNumberAgent(r.phone_number, r.retell_agent_id);
    await db.from("receptionists").update({ status: "live" }).eq("session_id", s);
    return NextResponse.json({ ok: true });
  }

  if (b?.action === "settings") {
    const { data: rec } = await db.from("receptionists").select("config").eq("session_id", s).maybeSingle();
    if (!rec?.config) return NextResponse.json({ error: "Finish your receptionist setup first." }, { status: 400 });
    const pick: Partial<RecConfig> = {};
    for (const k of ["takeOrders", "catering", "cateringNotice", "cardOnFile"] as const) if (typeof b[k] === "string") pick[k] = b[k] as string;
    const next = sanitize(pick, withDefaults(rec.config as RecConfig));
    if (!["yes", "no"].includes(next.takeOrders)) next.takeOrders = "no";
    if (!["yes", "no"].includes(next.catering)) next.catering = "no";
    if (!["ifAsked", "always"].includes(next.cardOnFile)) next.cardOnFile = "ifAsked";
    await db.from("receptionists").update({ config: next, updated_at: new Date().toISOString() }).eq("session_id", s);
    await refreshPrompt(s).catch((e) => console.error("refresh after app settings", e));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
