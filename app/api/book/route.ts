import { NextResponse } from "next/server";
import { withPrices } from "@/lib/servicePrices";
import { ctxForSlug, openSlots, book, matchStaff, serviceMinutes, type Ctx } from "@/lib/booking";
import { getBusiness, supabase } from "@/lib/data";
import { SAMPLES, isSample } from "@/lib/samples";
import { emptyConfig, fromBusiness } from "@/lib/receptionist";
import { localParts, addDays, say } from "@/lib/tz";

// Public online booking for a shop's website. GET ?slug=…  → settings, GET ?slug&date → open times, POST → book.
const hits = new Map<string, number[]>();
function limited(ip: string, max: number) {
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now); hits.set(ip, list); return list.length > max;
}

// Example businesses and prospects who haven't bought yet get a demo: the widget works, nothing is booked.
async function load(slug: string): Promise<{ ctx: Ctx; demo: boolean } | null> {
  if (isSample(slug)) {
    const s = SAMPLES[slug]; const biz = await getBusiness(slug); if (!biz) return null;
    const c = { ...emptyConfig(), ...fromBusiness(biz), timezone: "America/Chicago",
      staff: s.demoStaff.map((p) => ({ name: p.name, days: "", sched: { days: p.days, start: p.start, end: p.end }, photo: p.photo, title: p.title })),
      services: biz.services.map((x) => ({ ...x, minutes: String(s.minutes[x.name] || 30) })) };
    if (s.demoStaff.length) { c.openDays = Array.from(new Set(s.demoStaff.flatMap((p) => p.days))).sort(); c.openTime = s.demoStaff.map((p) => p.start).sort()[0]; c.closeTime = s.demoStaff.map((p) => p.end).sort().reverse()[0]; }
    else { c.openDays = [0, 2, 3, 4, 5, 6]; c.openTime = "17:00"; c.closeTime = "22:00"; c.capacity = "8"; }
    return { ctx: { sessionId: "demo", c, google: false }, demo: true };
  }
  const ctx = await ctxForSlug(slug); if (ctx) return { ctx, demo: false };
  // A prospect's proposal: show the demo only if nobody has bought for this business yet.
  const db = supabase(); const biz = await getBusiness(slug);
  if (!db || !biz) return null;
  const [{ data: o, error: oe }, { data: r, error: re }] = await Promise.all([
    db.from("orders").select("session_id").eq("slug", slug).limit(1),
    db.from("receptionists").select("session_id").eq("slug", slug).limit(1),
  ]);
  if (oe || re || !o || !r || o.length || r.length) return null; // any doubt: no demo
  const c = { ...emptyConfig(), ...fromBusiness({ ...biz, services: withPrices(biz.services) }), staff: [] };
  return { ctx: { sessionId: "demo", c, google: false }, demo: true };
}

export async function GET(req: Request) {
  const u = new URL(req.url); const slug = u.searchParams.get("slug") || "";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  if (limited(ip, 120)) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  const x = await load(slug);
  if (!x) return NextResponse.json({ enabled: false });
  const c = x.ctx.c;
  const date = u.searchParams.get("date");
  if (!date) {
    const today = localParts(new Date(), c.timezone).date;
    const days = Array.from({ length: 21 }, (_, i) => addDays(today, i)).filter((d) => c.openDays.includes(new Date(d + "T12:00:00Z").getUTCDay())).slice(0, 14);
    return NextResponse.json({ enabled: true, demo: x.demo, type: c.bookingType, byPerson: c.bookingType === "appointments" && c.bookByPerson !== "no" && c.staff.length > 0,
      staff: c.staff.map((s) => s.name), people: c.staff.filter((s) => s.name).map((s) => ({ name: s.name, title: (s.title || "").slice(0, 60), photo: /^https:\/\/[^\s"'<>]+$/.test(s.photo || "") ? s.photo : "" })), staffDays: Object.fromEntries(c.staff.map((s) => [s.name, s.sched?.days ?? c.openDays])), services: c.services.filter((s) => s.name).map((s) => ({ name: s.name, price: s.price, minutes: parseInt(s.minutes, 10) || serviceMinutes(c, s.name) || null, desc: (s.desc || "").slice(0, 160) })), days: days.map((d) => ({ date: d, weekday: new Date(d + "T12:00:00Z").getUTCDay(), label: say(d, "12:00").split(" at ")[0] })) });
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
  // Spam guard: a hidden "website" field people never see, and a form filled in under 3 seconds, both mean a bot.
  if (b.website || (typeof b.t === "number" && b.t < 3000)) return NextResponse.json({ ok: true, demo: true, when: "", staff: null });
  const x = await load(b.slug); if (!x) return NextResponse.json({ error: "Online booking isn't available." }, { status: 404 });
  const name = String(b.name || "").trim().slice(0, 80), phone = String(b.phone || "").replace(/\D/g, "");
  if (name.length < 2 || !name.includes(" ")) return NextResponse.json({ error: "Please enter your first and last name." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) || !/^\d{2}:\d{2}$/.test(String(b.time))) return NextResponse.json({ error: "Pick a day and time." }, { status: 400 });
  if (x.demo) return NextResponse.json({ ok: true, demo: true, when: say(b.date, b.time), staff: b.staff || null });
  const staff = matchStaff(x.ctx.c, String(b.staff || ""));
  if (staff === "__unknown__") return NextResponse.json({ error: "Pick a staff member." }, { status: 400 });
  try {
    const r = await book(x.ctx, { date: b.date, time: b.time, staff, service: String(b.service || "").slice(0, 120), party: parseInt(String(b.party || ""), 10) || undefined, name, phone, source: "web" });
    if (!r.ok) return NextResponse.json({ error: "That time was just taken. Please pick another." }, { status: 409 });
    return NextResponse.json({ ok: true, when: r.when, staff: r.staff });
  } catch (e) {
    console.error("web booking", e);
    return NextResponse.json({ error: "Booking failed. Please call us instead." }, { status: 500 });
  }
}
