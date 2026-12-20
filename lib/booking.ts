import { supabase } from "@/lib/data";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import { zonedToDate, localParts, weekdayOf, toMin, fromMin, addDays, say } from "@/lib/tz";
import * as google from "@/lib/google";
import { guessMinutes, seatMinutes } from "@/lib/lengths";

// The booking engine: works out open times from the shop's hours, staff schedules,
// time off, existing bookings and (for single-calendar shops) Google busy times.
export type Ctx = { sessionId: string; c: RecConfig; google: boolean };
type Booking = { id: string; staff: string | null; start_at: string; end_at: string; party_size: number | null; customer_name: string; phone: string; google_event_id: string | null; service: string | null };
type Slot = { date: string; time: string; staff: string | null };

const STEP = 30;
const digits = (p: string) => (p || "").replace(/\D/g, "").slice(-10);
const byPerson = (c: RecConfig) => c.bookingType === "appointments" && c.bookByPerson !== "no" && c.staff.length > 0;

export function serviceMinutes(c: RecConfig, service?: string): number {
  if (c.bookingType === "reservations") return parseInt(c.seatMinutes, 10) || seatMinutes(c.trade);
  // "Tailored fade + Beard grooming" (a service plus add-ons) = the times added up, unless that's one service's own name.
  const parts = (service || "").split(" + ").map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1 && !c.services.some((x) => x.name.toLowerCase() === (service || "").toLowerCase().trim())) return Math.min(parts.reduce((n, p) => n + oneServiceMinutes(c, p), 0), 480);
  return oneServiceMinutes(c, service);
}
function oneServiceMinutes(c: RecConfig, service?: string) {
  const s = (service || "").toLowerCase();
  const hit = c.services.find((x) => s && (x.name.toLowerCase().includes(s) || s.includes(x.name.toLowerCase())));
  const m = parseInt(hit?.minutes || "", 10);
  return Number.isFinite(m) && m > 0 ? Math.min(m, 480) : hit ? guessMinutes(hit.name, c.trade) : service ? guessMinutes(service, c.trade) : 30;
}

function staffWindow(c: RecConfig, name: string, weekday: number): [number, number] | null {
  const s = c.staff.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!s) return null;
  const open = toMin(c.openTime), close = toMin(c.closeTime);
  if (!s.sched) return c.openDays.includes(weekday) ? [open, close] : null;
  if (!s.sched.days.includes(weekday)) return null;
  return [Math.max(open, toMin(s.sched.start)), Math.min(close, toMin(s.sched.end))];
}

export function matchStaff(c: RecConfig, name?: string) {
  const n = (name || "").toLowerCase().trim();
  if (!n || /any|whoever|no pref|first avail|anyone/.test(n)) return null;
  return c.staff.find((s) => s.name.toLowerCase() === n || s.name.toLowerCase().split(" ")[0] === n.split(" ")[0])?.name ?? "__unknown__";
}

async function dayData(ctx: Ctx, date: string) {
  if (ctx.sessionId === "demo") return { bookings: [] as Booking[], off: [] as { staff: string | null }[], gbusy: [] as { start: number; end: number }[], cap: Math.max(1, parseInt(ctx.c.capacity, 10) || 1) };
  const db = supabase(); if (!db) throw new Error("no db");
  const from = zonedToDate(date, "00:00", ctx.c.timezone), to = zonedToDate(addDays(date, 1), "00:00", ctx.c.timezone);
  const [{ data: bookings }, { data: off }] = await Promise.all([
    db.from("bookings").select("*").eq("session_id", ctx.sessionId).eq("status", "booked").lt("start_at", to.toISOString()).gt("end_at", from.toISOString()),
    db.from("time_off").select("staff,start_date,end_date").eq("session_id", ctx.sessionId).lte("start_date", date).gte("end_date", date),
  ]);
  let gbusy: { start: number; end: number }[] = [];
  const cap = Math.max(1, parseInt(ctx.c.capacity, 10) || 1);
  if (ctx.google && !byPerson(ctx.c) && cap === 1) gbusy = await google.busy(ctx.sessionId, from, to).catch(() => []);
  return { bookings: (bookings || []) as Booking[], off: (off || []) as { staff: string | null }[], gbusy, cap };
}

export async function openSlots(ctx: Ctx, date: string, opts: { staff?: string | null; minutes: number; party?: number }): Promise<Slot[]> {
  const c = ctx.c; const wd = weekdayOf(date);
  if (!c.openDays.includes(wd)) return [];
  const { bookings, off, gbusy, cap } = await dayData(ctx, date);
  if (off.some((o) => !o.staff)) return []; // whole shop closed
  const offStaff = new Set(off.map((o) => (o.staff || "").toLowerCase()));
  const now = Date.now() + 30 * 60000;
  const out: Slot[] = [];
  const overlaps = (s: number, e: number, b: { start: number; end: number }) => s < b.end && e > b.start;
  const bk = bookings.map((b) => ({ ...b, start: Date.parse(b.start_at), end: Date.parse(b.end_at) }));

  const tryWindow = (win: [number, number], staff: string | null) => {
    const fit = c.bookingType === "reservations" ? 60 : opts.minutes; // last table seats an hour before close
    for (let m = Math.ceil(win[0] / STEP) * STEP; m + fit <= win[1]; m += STEP) {
      const t = fromMin(m); const s = zonedToDate(date, t, c.timezone).getTime(); const e = s + opts.minutes * 60000;
      if (s < now) continue;
      if (staff) { if (bk.some((b) => b.staff?.toLowerCase() === staff.toLowerCase() && overlaps(s, e, b))) continue; }
      else {
        const used = c.bookingType === "reservations" ? bk.filter((b) => b.start === s).length : bk.filter((b) => overlaps(s, e, b)).length;
        if (used >= cap) continue;
        if (gbusy.some((b) => overlaps(s, e, b))) continue;
      }
      out.push({ date, time: t, staff });
    }
  };

  if (byPerson(c)) {
    const names = opts.staff ? [opts.staff] : c.staff.map((s) => s.name);
    for (const n of names) {
      if (offStaff.has(n.toLowerCase())) continue;
      const w = staffWindow(c, n, wd); if (w) tryWindow(w, n);
    }
  } else tryWindow([toMin(c.openTime), toMin(c.closeTime)], null);
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

// Up to 4 options closest to the requested time (or the earliest), looking ahead up to 7 days if the day is full.
export async function suggest(ctx: Ctx, date: string, time: string | null, opts: { staff?: string | null; minutes: number; party?: number }) {
  for (let i = 0; i < 7; i++) {
    const d = addDays(date, i);
    const slots = await openSlots(ctx, d, opts);
    if (!slots.length) continue;
    const target = time && i === 0 ? toMin(time) : 0;
    const picked = [...slots].sort((a, b) => Math.abs(toMin(a.time) - target) - Math.abs(toMin(b.time) - target)).slice(0, 4).sort((a, b) => a.time.localeCompare(b.time));
    return { date: d, slots: picked, exact: !!time && i === 0 && slots.some((s) => s.time === time) };
  }
  return { date, slots: [] as Slot[], exact: false };
}

export async function book(ctx: Ctx, a: { date: string; time: string; staff?: string | null; service?: string; party?: number; name: string; phone: string; source?: "phone" | "web" }) {
  const minutes = serviceMinutes(ctx.c, a.service);
  const slots = await openSlots(ctx, a.date, { staff: a.staff, minutes, party: a.party });
  const slot = slots.find((s) => s.time === a.time);
  if (!slot) return { ok: false as const };
  const start = zonedToDate(a.date, a.time, ctx.c.timezone); const end = new Date(start.getTime() + minutes * 60000);
  const db = supabase(); if (!db) throw new Error("no db");
  const { data, error } = await db.from("bookings").insert({
    session_id: ctx.sessionId, staff: slot.staff, service: a.service || null, party_size: a.party || null,
    customer_name: a.name.slice(0, 80), phone: digits(a.phone), start_at: start.toISOString(), end_at: end.toISOString(), status: "booked", source: a.source || "phone",
  }).select("id").single();
  if (error) throw new Error(error.message);
  // Double-booking guard: if someone else grabbed this slot at the same moment, the earlier booking wins.
  {
    const { data: same } = await db.from("bookings").select("id,staff,start_at,end_at,created_at").eq("session_id", ctx.sessionId).eq("status", "booked")
      .lt("start_at", end.toISOString()).gt("end_at", start.toISOString()).order("created_at", { ascending: true }).order("id", { ascending: true });
    const rivals = (same || []).filter((b) => slot.staff ? (b.staff || "").toLowerCase() === slot.staff.toLowerCase()
      : ctx.c.bookingType === "reservations" ? Date.parse(b.start_at) === start.getTime() : true);
    const limit = slot.staff ? 1 : Math.max(1, parseInt(ctx.c.capacity, 10) || 1);
    if (rivals.findIndex((b) => b.id === data.id) >= limit) {
      await db.from("bookings").delete().eq("id", data.id);
      return { ok: false as const };
    }
  }
  if (ctx.google) {
    const what = ctx.c.bookingType === "reservations" ? `Reservation for ${a.party || 2}` : a.service || "Appointment";
    try {
      const id = await google.addEvent(ctx.sessionId, { summary: `${what}: ${a.name}${slot.staff ? ` (${slot.staff})` : ""}`, description: `${a.source === "web" ? "Booked online on your website." : "Booked by your phone receptionist."}\nPhone: ${a.phone}${a.service ? `\nService: ${a.service}` : ""}`, start, end, location: ctx.c.address });
      await db.from("bookings").update({ google_event_id: id }).eq("id", data.id);
    } catch (e) { console.error("calendar add failed", e); await google.reportBroken(ctx.sessionId, e).catch(() => {}); }
  }
  return { ok: true as const, staff: slot.staff, when: say(a.date, a.time) };
}

export async function upcomingFor(ctx: Ctx, phone: string) {
  const db = supabase(); if (!db) return [];
  const { data } = await db.from("bookings").select("*").eq("session_id", ctx.sessionId).eq("status", "booked").eq("phone", digits(phone)).gte("start_at", new Date().toISOString()).order("start_at").limit(5);
  return (data || []) as Booking[];
}

export async function cancelBooking(ctx: Ctx, b: Booking) {
  const db = supabase(); if (!db) return;
  await db.from("bookings").update({ status: "cancelled" }).eq("id", b.id);
  if (ctx.google && b.google_event_id) await google.removeEvent(ctx.sessionId, b.google_event_id).catch(() => {});
}

export const describe = (ctx: Ctx, b: { start_at: string; staff: string | null }) => { const p = localParts(new Date(b.start_at), ctx.c.timezone); return `${say(p.date, p.time)}${b.staff ? ` with ${b.staff}` : ""}`; };

// The booking settings behind a website (most recently updated setup for that slug).
export async function ctxForSlug(slug: string): Promise<Ctx | null> {
  const db = supabase(); if (!db) return null;
  const { data } = await db.from("receptionists").select("session_id,config,google_refresh,updated_at").eq("slug", slug).not("config", "is", null).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (!data?.config) return null;
  const c = withDefaults(data.config as RecConfig);
  if (c.onlineBooking === "no" || (c.bookingType !== "appointments" && c.bookingType !== "reservations")) return null;
  return { sessionId: data.session_id, c, google: !!data.google_refresh };
}
