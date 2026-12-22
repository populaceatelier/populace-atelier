import { createHash, timingSafeEqual } from "crypto";
const sameToken = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
import { NextResponse } from "next/server";
import { notifyOwner } from "@/lib/alerts";
import { EXTRA_MINUTE } from "@/lib/plans";
import { supabase } from "@/lib/data";

// Retell calls this when a call ends. It logs minutes per shop and flags shops at 80% of their plan.
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!process.env.RETELL_WEBHOOK_TOKEN || !sameToken(token || "", process.env.RETELL_WEBHOOK_TOKEN)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const call = b?.call;
  if (!call?.call_id || !["call_started", "call_ended", "call_analyzed"].includes(b.event)) return NextResponse.json({ ok: true });
  const db = supabase();
  if (!db) return NextResponse.json({ ok: true });

  const start = Number(call.start_timestamp) || 0, end = Number(call.end_timestamp) || 0;
  const seconds = Math.max(0, Math.round((Number(call.duration_ms) || (end && start ? end - start : 0)) / 1000));
  const aid = String(call.agent_id || "").replace(/[^\w-]/g, "");
  const { data: rec } = aid ? await db.from("receptionists").select("session_id,minutes_included,warned_80_at,warned_100_at").or(`retell_agent_id.eq.${aid},pause_agent_id.eq.${aid}`).limit(1).maybeSingle() : { data: null };
  // Call just started: log it right away (the setup page's forwarding check looks for it).
  if (b.event === "call_started") {
    await db.from("calls").upsert({ call_id: String(call.call_id).slice(0, 100), agent_id: String(call.agent_id || "").slice(0, 100), session_id: rec?.session_id ?? null,
      started_at: new Date(Number(call.start_timestamp) || Date.now()).toISOString(), seconds: 0,
      ...(typeof call.from_number === "string" ? { from_number: call.from_number.replace(/[^\d+]/g, "").slice(0, 20) } : {}) }, { onConflict: "call_id", ignoreDuplicates: true });
    return NextResponse.json({ ok: true });
  }
  await db.from("calls").upsert({
    call_id: String(call.call_id).slice(0, 100), agent_id: String(call.agent_id || "").slice(0, 100), session_id: rec?.session_id ?? null,
    started_at: start ? new Date(start).toISOString() : null, seconds,
    cost_cents: typeof call.call_cost?.combined_cost === "number" ? call.call_cost.combined_cost : null,
    summary: typeof call.call_analysis?.call_summary === "string" ? call.call_analysis.call_summary.slice(0, 2000) : null,
    // For the owner app: who called, how it ended, how they felt, and the recording (only set when Retell sends them).
    ...(typeof call.from_number === "string" ? { from_number: call.from_number.replace(/[^\d+]/g, "").slice(0, 20) } : {}),
    ...(typeof call.disconnection_reason === "string" ? { ended_reason: call.disconnection_reason.slice(0, 60) } : {}),
    ...(typeof call.call_analysis?.user_sentiment === "string" ? { sentiment: call.call_analysis.user_sentiment.slice(0, 20) } : {}),
    ...(typeof call.recording_url === "string" && /^https:\/\//.test(call.recording_url) ? { recording_url: call.recording_url.slice(0, 1000) } : {}),
  }, { onConflict: "call_id" });

  if (rec?.session_id && rec.minutes_included) {
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const { data: rows } = await db.from("calls").select("seconds").eq("session_id", rec.session_id).gte("started_at", monthStart.toISOString());
    const minutes = (rows || []).reduce((s, r) => s + (r.seconds || 0), 0) / 60;
    const fullThisMonth = rec.warned_100_at && new Date(rec.warned_100_at) >= monthStart;
    if (minutes >= rec.minutes_included && !fullThisMonth) {
      await db.from("receptionists").update({ warned_100_at: new Date().toISOString() }).eq("session_id", rec.session_id);
      await notifyOwner(rec.session_id, "You've used all your receptionist minutes this month", [
        `Your receptionist has used all ${rec.minutes_included} minutes in your plan this month. It keeps answering, so you won't miss calls.`,
        `Extra minutes are $${EXTRA_MINUTE.toFixed(2)} each and are billed at the start of next month. If this happens often, the next plan up usually costs less. Just reply to this email.`,
      ]).catch(() => {});
    }
    const warnedThisMonth = rec.warned_80_at && new Date(rec.warned_80_at) >= monthStart;
    if (minutes >= rec.minutes_included * 0.8 && !warnedThisMonth) {
      await db.from("receptionists").update({ warned_80_at: new Date().toISOString() }).eq("session_id", rec.session_id);
      await db.from("help_tickets").insert({ contact: "system", message: `[80% minutes] ${rec.session_id}: ${Math.round(minutes)} of ${rec.minutes_included} minutes used this month. Contact the owner about upgrading.`, page: "retell-webhook" });
    }
  }
  return NextResponse.json({ ok: true });
}
