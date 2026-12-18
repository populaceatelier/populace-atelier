import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { readStaffToken } from "@/lib/staffInvite";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import { refreshPrompt } from "@/lib/provision";

async function load(t: string) {
  const x = readStaffToken(t); if (!x) return null;
  const db = supabase(); if (!db) return null;
  const { data } = await db.from("receptionists").select("config").eq("session_id", x.session).maybeSingle();
  if (!data?.config) return null;
  const c = withDefaults(data.config as RecConfig);
  const i = c.staff.findIndex((s) => s.name === x.name);
  return i < 0 ? null : { db, x, c, i };
}

export async function GET(req: Request) {
  const z = await load(new URL(req.url).searchParams.get("t") || "");
  if (!z) return NextResponse.json({ error: "This link expired or was removed. Ask the owner for a new one." }, { status: 404 });
  const s = z.c.staff[z.i];
  return NextResponse.json({ shop: z.c.shopName, name: s.name, sched: s.sched || { days: z.c.openDays, start: z.c.openTime, end: z.c.closeTime }, openDays: z.c.openDays, openTime: z.c.openTime, closeTime: z.c.closeTime });
}

// A staff member saves their own days and hours (only their own row).
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const z = typeof b?.t === "string" ? await load(b.t) : null;
  if (!z) return NextResponse.json({ error: "This link expired. Ask the owner for a new one." }, { status: 404 });
  const hhmm = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
  const days = Array.isArray(b.days) ? Array.from(new Set(b.days.map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n <= 6))) as number[] : null;
  const start = hhmm(b.start), end = hhmm(b.end);
  if (!days || !start || !end || end <= start) return NextResponse.json({ error: "Pick your days, and a finish time after your start time." }, { status: 400 });
  const staff = z.c.staff.map((s, j) => (j === z.i ? { ...s, sched: { days: days.sort(), start, end } } : s));
  const { error } = await z.db.from("receptionists").update({ config: { ...z.c, staff }, updated_at: new Date().toISOString() }).eq("session_id", z.x.session);
  if (error) return NextResponse.json({ error: "Couldn't save. Please try again." }, { status: 500 });
  await refreshPrompt(z.x.session).catch(() => {});
  return NextResponse.json({ ok: true });
}
