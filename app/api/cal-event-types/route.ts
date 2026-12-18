import { NextResponse } from "next/server";
import { paidReceptionist } from "@/lib/receptionist";

// Lists the owner's Cal.com booking links (id, title, length) from their API key, so nobody has to find a numeric ID.
type ET = { id: number; title: string; slug?: string; length?: number; lengthInMinutes?: number };

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.session !== "string" || typeof b.apiKey !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!(await paidReceptionist(b.session))) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  const key = b.apiKey.trim();
  if (!/^cal_(live|test)_[A-Za-z0-9]{10,}$/.test(key)) return NextResponse.json({ error: "That doesn't look like a Cal.com API key. It starts with cal_live_." }, { status: 400 });

  const pick = (list: ET[]) => list.filter((e) => e && typeof e.id === "number").map((e) => ({ id: e.id, title: e.title || e.slug || "Booking link", minutes: e.lengthInMinutes ?? e.length ?? null }));
  try {
    const r = await fetch("https://api.cal.com/v2/event-types", { headers: { Authorization: `Bearer ${key}`, "cal-api-version": "2024-06-14" }, cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      const data = Array.isArray(j?.data) ? j.data : Array.isArray(j?.data?.eventTypeGroups) ? j.data.eventTypeGroups.flatMap((g: { eventTypes?: ET[] }) => g.eventTypes || []) : [];
      const list = pick(data);
      if (list.length) return NextResponse.json({ types: list });
    }
    const r1 = await fetch(`https://api.cal.com/v1/event-types?apiKey=${encodeURIComponent(key)}`, { cache: "no-store" });
    if (r1.ok) {
      const j1 = await r1.json();
      const list = pick(Array.isArray(j1?.event_types) ? j1.event_types : []);
      if (list.length) return NextResponse.json({ types: list });
    }
    if (r.status === 401 || r.status === 403) return NextResponse.json({ error: "Cal.com didn't accept that key. Make a new one under Settings → Developer → API keys." }, { status: 400 });
    return NextResponse.json({ error: "No booking links found. Create one under Links → + New, then try again." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Couldn't reach Cal.com. Please try again." }, { status: 502 });
  }
}
