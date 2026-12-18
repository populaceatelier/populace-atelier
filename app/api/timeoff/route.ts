import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { paidOrder, type RecConfig, withDefaults } from "@/lib/receptionist";
import { describe } from "@/lib/booking";
import { zonedToDate, addDays } from "@/lib/tz";

// Owner's "Who's off / Close the shop" and upcoming bookings.
async function ctxFor(session: string) {
  if (!(await paidOrder(session))) return null;
  const db = supabase(); if (!db) return null;
  const { data } = await db.from("receptionists").select("config,google_refresh").eq("session_id", session).maybeSingle();
  if (!data?.config) return null;
  return { db, ctx: { sessionId: session, c: withDefaults(data.config as RecConfig), google: !!data.google_refresh } };
}

export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") || "";
  const x = await ctxFor(session); if (!x) return NextResponse.json({ error: "Not found" }, { status: 403 });
  const [{ data: off }, { data: upcoming }] = await Promise.all([
    x.db.from("time_off").select("id,staff,start_date,end_date,note").eq("session_id", session).gte("end_date", new Date().toISOString().slice(0, 10)).order("start_date"),
    x.db.from("bookings").select("id,staff,start_at,customer_name,phone,service,party_size,status").eq("session_id", session).in("status", ["booked", "affected", "clash"]).gte("start_at", new Date().toISOString()).order("start_at").limit(50),
  ]);
  return NextResponse.json({ off: off || [], bookings: (upcoming || []).map((b) => ({ ...b, when: describe(x.ctx, b) })) });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const x = b && typeof b.session === "string" ? await ctxFor(b.session) : null;
  if (!x) return NextResponse.json({ error: "Not found" }, { status: 403 });
  const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const start = date(b.start), end = date(b.end) || start;
  if (!start || !end || end < start) return NextResponse.json({ error: "Pick the dates." }, { status: 400 });
  const staff = typeof b.staff === "string" && b.staff ? x.ctx.c.staff.find((s) => s.name === b.staff)?.name ?? null : null;
  if (b.staff && !staff) return NextResponse.json({ error: "Unknown staff member." }, { status: 400 });
  await x.db.from("time_off").insert({ session_id: b.session, staff, start_date: start, end_date: end, note: typeof b.note === "string" ? b.note.slice(0, 200) : null });

  // Bookings that now need a new time
  const from = zonedToDate(start, "00:00", x.ctx.c.timezone).toISOString(), to = zonedToDate(addDays(end, 1), "00:00", x.ctx.c.timezone).toISOString();
  let q = x.db.from("bookings").select("id,staff,start_at,customer_name,phone").eq("session_id", b.session).eq("status", "booked").gte("start_at", from).lt("start_at", to);
  if (staff) q = q.eq("staff", staff);
  const { data: hit } = await q;
  if (hit?.length) await x.db.from("bookings").update({ status: "affected" }).in("id", hit.map((h) => h.id));
  return NextResponse.json({ ok: true, affected: (hit || []).map((h) => ({ name: h.customer_name, phone: h.phone, when: describe(x.ctx, h) })) });
}

export async function DELETE(req: Request) {
  const b = await req.json().catch(() => null);
  const x = b && typeof b.session === "string" ? await ctxFor(b.session) : null;
  if (!x || typeof b.id !== "number") return NextResponse.json({ error: "Not found" }, { status: 403 });
  await x.db.from("time_off").delete().eq("id", b.id).eq("session_id", b.session);
  return NextResponse.json({ ok: true });
}
