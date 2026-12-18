import { NextResponse } from "next/server";
import { ctxForSlug, openSlots, book, matchStaff, serviceMinutes, type Ctx } from "@/lib/booking";
import { getBusiness } from "@/lib/data";
import { emptyConfig, fromBusiness } from "@/lib/receptionist";
import { localParts, addDays, say } from "@/lib/tz";

// Public online booking for a shop's website. GET ?slug=…  → settings, GET ?slug&date → open times, POST → book.
const hits = new Map<string, number[]>();
function limited(ip: string, max: number) {
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now); hits.set(ip, list); return list.length > max;
}

async function load(slug: string): Promise<{ ctx: Ctx; demo: boolean } | null> {
  if (slug === "sample") {
    const biz = await getBusiness("sample"); if (!biz) return null;
    const c = { ...emptyConfig(), ...fromBusiness(biz), timezone: "America/Chicago",
      staff: [{ name: "Marcus", days: "", sched: { days: [2, 3, 4, 5, 6], start: "09:00", end: "19:00" } }, { name: "Dre", days: "", sched: { days: [2, 3, 4, 5], start: "10:00", end: "18:00" } }, { name: "Tony", days: "", sched: { days: [4, 5, 6], start: "09:00", end: "17:00" } }],
      services: biz.services.map((s) => ({ ...s, minutes: /beard trim/i.test(s.name) ? "15" : /\+|and/i.test(s.name) ? "60" : "30" })) };
    return { ctx: { sessionId: "demo", c, google: false }, demo: true };
  }
  const ctx = await ctxForSlug(slug); return ctx ? { ctx, demo: false } : null;
}

export async function GET(req: Request) {
  const u = new URL(req.url); const slug = u.searchParams.get("slug") || "";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  if (limited(ip, 60)) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  const x = await load(slug);
  if (!x) return NextResponse.json({ enabled: false });
  const c = x.ctx.c;
  const date = u.searchParams.get("date");
  if (!date) {
    const today = localParts(new Date(), c.timezone).date;
    const days = Array.from({ length: 21 }, (_, i) => addDays(today, i)).filter((d) => c.openDays.includes(new Date(d + "T12:00:00Z").getUTCDay())).slice(0, 14);
    return NextResponse.json({ enabled: true, demo: x.demo, type: c.bookingType, byPerson: c.bookingType === "appointments" && c.bookByPerson !== "no" && c.staff.length > 0,
      staff: c.staff.map((s) => s.name), staffDays: Object.fromEntries(c.staff.map((s) => [s.name, s.sched?.days ?? c.openDays])), services: c.services.filter((s) => s.name).map((s) => ({ name: s.name, price: s.price, minutes: parseInt(s.minutes, 10) || null })), days: days.map((d) => ({ date: d, weekday: new Date(d + "T12:00:00Z").getUTCDay(), label: say(d, "12:00").split(" at ")[0] })) });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Bad date" }, { status: 400 });
  const staff = matchStaff(c, u.searchParams.get("staff") || "");
  if (staff === "__unknown__") return NextResponse.json({ slots: [] });
  const slots = await openSlots(x.ctx, date, { staff, minutes: serviceMinutes(c, u.searchParams.get("service") || ""), party: parseInt(u.searchParams.get("party") || "", 10) || undefined }).catch(() => []);
  // One entry per time; when anyone works, show who's free first.
  const seen = new Map<string, string | null>();
  for (const s of slots) if (!seen.has(s.time)) seen.set(s.time, s.staff);
  return NextResponse.json({ slots: Array.from(seen, ([time, staff]) => ({ time, staff, label: say(date, time).split(" at ")[1] })) });
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  if (limited(ip, 8)) return NextResponse.json({ error: "Too many tries. Please wait a minute." }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.slug !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const x = await load(b.slug); if (!x) return NextResponse.json({ error: "Online booking isn't available." }, { status: 404 });
  const name = String(b.name || "").trim().slice(0, 80), phone = String(b.phone || "").replace(/\D/g, "");
  if (name.length < 2 || !name.includes(" ")) return NextResponse.json({ error: "Please enter your first and last name." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) || !/^\d{2}:\d{2}$/.test(String(b.time))) return NextResponse.json({ error: "Pick a day and time." }, { status: 400 });
  if (x.demo) return NextResponse.json({ ok: true, demo: true, when: say(b.date, b.time), staff: b.staff || null });
  const staff = matchStaff(x.ctx.c, String(b.staff || ""));
  if (staff === "__unknown__") return NextResponse.json({ error: "Pick a staff member." }, { status: 400 });
  try {
    const r = await book(x.ctx, { date: b.date, time: b.time, staff, service: String(b.service || "").slice(0, 60), party: parseInt(String(b.party || ""), 10) || undefined, name, phone, source: "web" });
    if (!r.ok) return NextResponse.json({ error: "That time was just taken. Please pick another." }, { status: 409 });
    return NextResponse.json({ ok: true, when: r.when, staff: r.staff });
  } catch (e) {
    console.error("web booking", e);
    return NextResponse.json({ error: "Booking failed. Please call us instead." }, { status: 500 });
  }
}
