import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";

// Retell calls this when a call ends. It logs minutes per shop and flags shops at 80% of their plan.
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!process.env.RETELL_WEBHOOK_TOKEN || token !== process.env.RETELL_WEBHOOK_TOKEN) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const call = b?.call;
  if (!call?.call_id || !["call_started", "call_ended", "call_analyzed"].includes(b.event)) return NextResponse.json({ ok: true });
  const db = supabase();
  if (!db) return NextResponse.json({ ok: true });

  const start = Number(call.start_timestamp) || 0, end = Number(call.end_timestamp) || 0;
  const seconds = Math.max(0, Math.round((Number(call.duration_ms) || (end && start ? end - start : 0)) / 1000));
  const aid = String(call.agent_id || "").replace(/[^\w-]/g, "");
  const { data: rec } = aid ? await db.from("receptionists").select("session_id,minutes_included,warned_80_at").or(`retell_agent_id.eq.${aid},pause_agent_id.eq.${aid}`).limit(1).maybeSingle() : { data: null };
  // Call just started: log it right away (the setup page's forwarding check looks for it).
  if (b.event === "call_started") {
    await db.from("calls").upsert({ call_id: String(call.call_id).slice(0, 100), agent_id: String(call.agent_id || "").slice(0, 100), session_id: rec?.session_id ?? null,
      started_at: new Date(Number(call.start_timestamp) || Date.now()).toISOString(), seconds: 0 }, { onConflict: "call_id", ignoreDuplicates: true });
    return NextResponse.json({ ok: true });
  }
  await db.from("calls").upsert({
    call_id: String(call.call_id).slice(0, 100), agent_id: String(call.agent_id || "").slice(0, 100), session_id: rec?.session_id ?? null,
    started_at: start ? new Date(start).toISOString() : null, seconds,
    cost_cents: typeof call.call_cost?.combined_cost === "number" ? call.call_cost.combined_cost : null,
    summary: typeof call.call_analysis?.call_summary === "string" ? call.call_analysis.call_summary.slice(0, 2000) : null,
  }, { onConflict: "call_id" });

  if (rec?.session_id && rec.minutes_included) {
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const { data: rows } = await db.from("calls").select("seconds").eq("session_id", rec.session_id).gte("started_at", monthStart.toISOString());
    const minutes = (rows || []).reduce((s, r) => s + (r.seconds || 0), 0) / 60;
    const warnedThisMonth = rec.warned_80_at && new Date(rec.warned_80_at) >= monthStart;
    if (minutes >= rec.minutes_included * 0.8 && !warnedThisMonth) {
      await db.from("receptionists").update({ warned_80_at: new Date().toISOString() }).eq("session_id", rec.session_id);
      await db.from("help_tickets").insert({ contact: "system", message: `[80% minutes] ${rec.session_id}: ${Math.round(minutes)} of ${rec.minutes_included} minutes used this month. Contact the owner about upgrading.`, page: "retell-webhook" });
    }
  }
  return NextResponse.json({ ok: true });
}
