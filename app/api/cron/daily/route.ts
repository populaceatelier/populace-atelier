import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import * as google from "@/lib/google";
import { suggest, serviceMinutes, describe, type Ctx } from "@/lib/booking";
import { localParts, say } from "@/lib/tz";
import { adminAlert, notifyOwner } from "@/lib/alerts";
import { sendText, textingReady } from "@/lib/sms";
import { billLastMonth } from "@/lib/overage";
import { endDuePlans } from "@/lib/ending";
import { beat } from "@/lib/manager";

export const maxDuration = 60;
// Runs once a day (Vercel Cron, see vercel.json):
// 1) checks every shop's Google Calendar link still works, 2) finds booking clashes, 3) cleans old sign-in codes.
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = supabase(); if (!db) return NextResponse.json({ ok: false });
  const report = { checked: 0, broken: 0, clashes: 0, texted: 0 };

  const { data: shops } = await db.from("receptionists").select("session_id,config,google_refresh,status").neq("status", "paused").limit(1000);
  const now = new Date(), until = new Date(Date.now() + 14 * 86400_000);
  // Old sign-in codes first, so it always runs.
  await db.from("login_codes").delete().lt("created_at", new Date(Date.now() - 86400_000).toISOString());
  type Row = { session_id: string; config: RecConfig | null; google_refresh: string | null; status: string };
  const checkShop = async (row: Row) => {
    if (!row.config) return;
    const c = withDefaults(row.config as RecConfig);
    const ctx: Ctx = { sessionId: row.session_id, c, google: !!row.google_refresh };
    const { data: upcoming } = await db.from("bookings").select("*").eq("session_id", row.session_id).eq("status", "booked").gte("start_at", now.toISOString()).lt("start_at", until.toISOString()).order("created_at");
    const list = upcoming || [];
    const clash = new Set<string>();

    // Two bookings for the same person at the same time (shouldn't happen, but we check).
    const byPerson = c.bookingType === "appointments" && c.bookByPerson !== "no" && c.staff.length > 0;
    const cap = Math.max(1, parseInt(c.capacity, 10) || 1);
    for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
      const a = list[i], b = list[j];
      const overlap = Date.parse(a.start_at) < Date.parse(b.end_at) && Date.parse(a.end_at) > Date.parse(b.start_at);
      if (overlap && byPerson && a.staff && (a.staff || "").toLowerCase() === (b.staff || "").toLowerCase()) clash.add(a.id);
    }
    if (!byPerson && cap === 1 && c.bookingType !== "reservations") for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
      const a = list[i], b = list[j];
      if (Date.parse(a.start_at) < Date.parse(b.end_at) && Date.parse(a.end_at) > Date.parse(b.start_at)) clash.add(a.id);
    }
    // Restaurants: the limit is tables per start time (same rule as the booking engine).
    if (c.bookingType === "reservations") {
      const seen = new Map<number, number>();
      for (const b of list) { const k = Date.parse(b.start_at); const n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n > cap) clash.add(b.id); }
    }

    // Google: is the link alive, and did the owner put something over a booking? (single-calendar shops)
    if (row.google_refresh) {
      report.checked++;
      try {
        const ev = await google.events(row.session_id, now, until);
        if (!byPerson && cap === 1 && c.bookingType !== "reservations") {
          const ours = new Set(list.map((b) => b.google_event_id).filter(Boolean));
          for (const b of list) {
            const s = Date.parse(b.start_at), e = Date.parse(b.end_at);
            if (ev.some((x) => x.busy && !ours.has(x.id) && x.start < e && x.end > s)) clash.add(b.id);
          }
        }
      } catch (e) { report.broken++; await google.reportBroken(row.session_id, e).catch(() => {}); }
    }

    // Tell the owner (and the customer by text, once texting is approved) with the next open time.
    for (const id of clash) {
      const b = list.find((x) => x.id === id)!;
      await db.from("bookings").update({ status: "clash", notified_at: new Date().toISOString() }).eq("id", id);
      report.clashes++;
      const p = localParts(new Date(b.start_at), c.timezone);
      const next = await suggest(ctx, p.date, p.time, { staff: b.staff, minutes: serviceMinutes(c, b.service || ""), party: b.party_size || undefined }).catch(() => null);
      const nextText = next?.slots?.length ? say(next.date, next.slots[0].time) + (next.slots[0].staff ? ` with ${next.slots[0].staff}` : "") : "";
      const when = describe(ctx, b);
      const first = (b.customer_name || "").split(" ")[0] || "there";
      let texted = false;
      if (textingReady()) {
        texted = await sendText(b.phone, `Hi ${first}, this is ${c.shopName}. We need to move your appointment on ${when}, sorry about that.${nextText ? ` The next open time is ${nextText}.` : ""} Please call us to confirm a new time.`);
        if (texted) report.texted++;
      }
      await notifyOwner(row.session_id, `Booking clash: ${b.customer_name}, ${when}`, [
        `${b.customer_name} (${b.phone}) is booked ${when}${b.staff ? ` with ${b.staff}` : ""}, but something else is now on your calendar at that time${byPerson ? " for the same person" : ""}.`,
        texted ? `We texted them to let them know${nextText ? ` and offered ${nextText}` : ""}.` : `Please call or text them to pick a new time${nextText ? ` (next open: ${nextText})` : ""}.`,
        "You can see it on your My receptionist page.",
      ]);
      await adminAlert("booking_clash", `${c.shopName}: ${b.customer_name} on ${when} clashes with another booking or calendar event. Owner emailed${texted ? ", customer texted" : ""}.`, row.session_id);
    }
  };
  // A few shops at a time, so hundreds of shops still finish inside the time limit.
  const rows = (shops || []) as Row[];
  for (let i = 0; i < rows.length; i += 8) {
    await Promise.all(rows.slice(i, i + 8).map((r) => checkShop(r).catch((e) => console.error("cron shop", r.session_id, e))));
  }
  // Plans cancelled early end once their paid days run out.
  const ended = await endDuePlans().catch((e) => { console.error("end plans", e); return 0; });
  // Last month's extra minutes (each shop at most once per month).
  const overage = await billLastMonth().catch((e) => { console.error("overage", e); return { charged: 0, review: 0 }; });
  await beat("daily", true, `Checked ${report.checked} shops · ${report.clashes} clashes · ${report.broken} calendar problems`);
  return NextResponse.json({ ok: true, ...report, overage, ended });
}
