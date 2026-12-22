import { supabase } from "@/lib/data";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import { localParts, toMin } from "@/lib/tz";
import { REC_PLANS, type RecTier } from "@/lib/plans";

// Everything the owner app shows, worked out from the shop's real calls, bookings, orders and payments.
export type Outcome = "booked" | "answered" | "desk" | "hungup";
export type CallRow = { call_id: string; started_at: string | null; seconds: number | null; summary: string | null; from_number: string | null; ended_reason: string | null; sentiment: string | null; recording_url: string | null; agent_id: string | null };
export type BookingRow = { service: string | null; source: string | null; status: string | null; customer_name: string | null; phone: string | null; staff: string | null; start_at: string; created_at: string };
export type OrderRow = { id: string; kind: string; customer_name: string; phone: string; items: { name: string; qty: number; notes?: string; price: number | null }[]; total_cents: number | null; pickup: string; details: string; pay_method: string; pay_status: string; status: string; created_at: string };
export type LinkRow = { purpose: string; amount_cents: number | null; customer_name: string; status: string; created_at: string };
export type Range = "month" | "30d" | "last";
export const RANGES: Record<Range, string> = { month: "This month", "30d": "Last 30 days", last: "Last month" };

const DESK = /transfer/i, GONE = /voicemail|inactivity|no_answer|dial_|user_hangup_before|machine/i;

export async function ownerData(session: string, range: Range, tier: string | null) {
  const db = supabase()!;
  const { data: rec } = await db.from("receptionists").select("config,minutes_included,phone_number,status,stripe_account,stripe_ready,pause_agent_id").eq("session_id", session).maybeSingle();
  const c = withDefaults((rec?.config || {}) as RecConfig);
  const tz = c.timezone || "America/Chicago";
  const now = new Date();

  // Date windows: the chosen range, and the same stretch of time just before it (for the ↑/↓ comparisons).
  // Midnight on the 1st of a month, in the shop's own time zone.
  const offset = Date.parse(now.toLocaleString("en-US", { timeZone: tz })) - Date.parse(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const [ly, lm] = localParts(now, tz).date.split("-").map(Number);
  const first = (back: number) => new Date(Date.UTC(ly, lm - 1 - back, 1) - offset);
  const monthStart = first(0);
  let from: Date, to: Date = now, prevFrom: Date, prevTo: Date;
  if (range === "30d") { from = new Date(+now - 30 * 864e5); prevFrom = new Date(+from - 30 * 864e5); prevTo = from; }
  else if (range === "last") { from = first(1); to = monthStart; prevFrom = first(2); prevTo = from; }
  else { from = monthStart; prevFrom = first(1); prevTo = new Date(+prevFrom + (+now - +monthStart)); }
  const iso = (d: Date) => d.toISOString();

  const callCols = "call_id,started_at,seconds,summary,from_number,ended_reason,sentiment,recording_url,agent_id";
  const bookCols = "service,source,status,customer_name,phone,staff,start_at,created_at";
  const [calls, prevCalls, books, prevBooks, upcoming, orders, links, monthCalls, live] = await Promise.all([
    db.from("calls").select(callCols).eq("session_id", session).gte("started_at", iso(from)).lt("started_at", iso(to)).order("started_at", { ascending: false }).limit(5000),
    db.from("calls").select("started_at,seconds,ended_reason").eq("session_id", session).gte("started_at", iso(prevFrom)).lt("started_at", iso(prevTo)).limit(5000),
    db.from("bookings").select(bookCols).eq("session_id", session).gte("created_at", iso(from)).lt("created_at", iso(to)).neq("status", "cancelled").order("created_at", { ascending: false }).limit(5000),
    db.from("bookings").select("service,source,created_at").eq("session_id", session).gte("created_at", iso(prevFrom)).lt("created_at", iso(prevTo)).neq("status", "cancelled").limit(5000),
    db.from("bookings").select(bookCols).eq("session_id", session).gte("start_at", iso(now)).eq("status", "booked").order("start_at").limit(30),
    db.from("phone_orders").select("*").eq("session_id", session).order("created_at", { ascending: false }).limit(50),
    db.from("pay_links").select("purpose,amount_cents,customer_name,status,created_at").eq("session_id", session).order("created_at", { ascending: false }).limit(20),
    db.from("calls").select("seconds,agent_id").eq("session_id", session).gte("started_at", iso(monthStart)).limit(50000),
    db.from("calls").select("started_at").eq("session_id", session).eq("seconds", 0).gte("started_at", iso(new Date(+now - 15 * 60e3))).order("started_at", { ascending: false }).limit(1),
  ]);
  const cl = ((calls.data || []) as CallRow[]).filter((x) => x.started_at);
  const bk = (books.data || []) as BookingRow[];
  const od = (orders.data || []) as OrderRow[];

  // Which calls turned into a booking or order: one made during the call (or within 2 minutes after).
  const made = [...bk.filter((b) => b.source !== "web").map((b) => ({ at: +new Date(b.created_at), name: b.customer_name, phone: (b.phone || "").replace(/\D/g, "").slice(-10), what: b.service })),
    ...od.map((o) => ({ at: +new Date(o.created_at), name: o.customer_name, phone: (o.phone || "").replace(/\D/g, "").slice(-10), what: "order" }))];
  const names = new Map<string, string>(); // phone → name, from any booking or order
  for (const m of made) if (m.phone && m.name) names.set(m.phone, m.name);
  const outcome = (x: CallRow): Outcome => {
    const s = +new Date(x.started_at!), e = s + (x.seconds || 0) * 1000 + 120_000;
    if (made.some((m) => m.at >= s && m.at <= e)) return "booked";
    if (x.ended_reason && DESK.test(x.ended_reason)) return "desk";
    if ((x.seconds || 0) < 15 || (x.ended_reason && GONE.test(x.ended_reason))) return "hungup";
    return "answered";
  };
  const done = cl.filter((x) => (x.seconds || 0) > 0 || +now - +new Date(x.started_at!) > 15 * 60e3);
  const rows = done.map((x) => ({ ...x, outcome: outcome(x), name: names.get((x.from_number || "").replace(/\D/g, "").slice(-10)) || null }));

  const afterHours = (iso: string) => { const p = localParts(new Date(iso), tz), m = toMin(p.time); return !c.openDays.includes(p.weekday) || m < toMin(c.openTime) || m >= toMin(c.closeTime); };
  const price = (svc: string | null) => { if (!svc) return 0; const s = svc.toLowerCase(); const hit = c.services.find((x) => x.name.toLowerCase() === s) || c.services.find((x) => s.includes(x.name.toLowerCase())); const n = parseFloat((hit?.price || "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0; };
  const ordersIn = od.filter((o) => +new Date(o.created_at) >= +from && +new Date(o.created_at) < +to && o.status !== "cancelled");
  const money = Math.round(bk.reduce((n, b) => n + price(b.service), 0) + ordersIn.reduce((n, o) => n + (o.total_cents || 0), 0) / 100);
  const prevMoney = Math.round(((prevBooks.data || []) as { service: string | null }[]).reduce((n, b) => n + price(b.service), 0));

  const pc = (prevCalls.data || []) as { started_at: string; seconds: number | null; ended_reason: string | null }[];
  const kpi = {
    calls: { now: rows.length, prev: pc.length },
    bookings: { now: bk.length + ordersIn.length, prev: (prevBooks.data || []).length },
    after: { now: rows.filter((x) => afterHours(x.started_at!)).length, prev: pc.filter((x) => afterHours(x.started_at)).length },
    desk: { now: rows.filter((x) => x.outcome === "desk").length, prev: pc.filter((x) => x.ended_reason && DESK.test(x.ended_reason)).length },
    money: { now: money, prev: prevMoney },
  };
  const ended = { booked: 0, answered: 0, desk: 0, hungup: 0 } as Record<Outcome, number>;
  for (const r of rows) ended[r.outcome]++;
  const moods = rows.map((r) => (r.sentiment || "").toLowerCase()).filter((m) => ["positive", "neutral", "negative"].includes(m));
  const happy = moods.length >= 3 ? Math.round((moods.filter((m) => m !== "negative").length / moods.length) * 100) : null;

  // Calls by hour: today, and the last 7 days.
  const today = localParts(now, tz).date;
  const hoursToday = Array(24).fill(0) as number[], hoursWeek = Array(24).fill(0) as number[];
  const week = +now - 7 * 864e5;
  for (const x of done) {
    const p = localParts(new Date(x.started_at!), tz), h = parseInt(p.time.slice(0, 2), 10);
    if (p.date === today) hoursToday[h]++;
    if (+new Date(x.started_at!) >= week) hoursWeek[h]++;
  }
  const days = Array(7).fill(0) as number[]; // calls by weekday (0 = Sunday)
  for (const x of rows) days[localParts(new Date(x.started_at!), tz).weekday]++;
  const svcCount = new Map<string, number>();
  for (const b of bk) if (b.service) svcCount.set(b.service, (svcCount.get(b.service) || 0) + 1);
  const topServices = Array.from(svcCount.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const minutesUsed = Math.round(((monthCalls.data || []) as { seconds: number | null; agent_id: string | null }[]).filter((x) => !rec?.pause_agent_id || x.agent_id !== rec.pause_agent_id).reduce((n, x) => n + (x.seconds || 0), 0) / 60);
  const planPrice = tier && REC_PLANS[tier as RecTier] ? REC_PLANS[tier as RecTier].monthly : 0;
  const liveAt = (live.data || [])[0]?.started_at as string | undefined;
  const last = done[0]?.started_at || null;
  const avgSec = rows.length ? Math.round(rows.reduce((n, x) => n + (x.seconds || 0), 0) / rows.length) : 0;

  return { c, tz, rec, from, to, kpi, ended, happy, moodCount: moods.length, rows, upcoming: (upcoming.data || []) as BookingRow[], bookings: bk, orders: od,
    links: (links.data || []) as LinkRow[], hoursToday, hoursWeek, days, topServices, minutesUsed, planPrice, liveAt, last, avgSec, afterHours };
}
export type OwnerData = Awaited<ReturnType<typeof ownerData>>;
