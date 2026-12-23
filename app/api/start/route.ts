import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { adminAlert } from "@/lib/alerts";
import { screen } from "@/lib/moderation";
import { buildFromGoogle, placesReady } from "@/lib/places";
import { siteUrl } from "@/lib/email";

// "Choose plan" from the home page: a business asks for its free designs. Saved as a help ticket and an admin alert.
const hits = new Map<string, number[]>();
const PLANS: Record<string, string> = { website: "Website ($49/mo)", both: "AI receptionist + free website ($599 once, then from $99/mo)", receptionist: "AI receptionist, keeps own website ($599 once, then from $99/mo)", own: "Own your website ($449 once)" };
const clean = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");

export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "x";
  const now = Date.now();
  for (const [k, v] of hits) { const keep = v.filter((t) => now - t < 3600_000); if (keep.length) hits.set(k, keep); else hits.delete(k); }
  const list = hits.get(ip) || []; list.push(now); hits.set(ip, list);
  const all = Array.from(hits.values()).reduce((n, v) => n + v.length, 0);
  if (list.length > 5 || all > 60) return NextResponse.json({ error: "Too many requests. Please email success@populaceatelier.com." }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b || b.website) return NextResponse.json({ ok: true }); // "website" is a hidden trap field bots fill in
  const f = { business: clean(b.business, 120), city: clean(b.city, 80), name: clean(b.name, 80), phone: clean(b.phone, 30), email: clean(b.email, 120), plan: PLANS[clean(b.plan, 20)] || "Not sure yet", note: clean(b.note, 600) };
  if (f.business.length < 2 || f.city.length < 2) return NextResponse.json({ error: "Add your business name and city." }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email) && f.phone.replace(/\D/g, "").length < 10) return NextResponse.json({ error: "Add an email or a phone number so we can send your designs." }, { status: 400 });
  for (const v of [f.business, f.name, f.note]) if (v && !screen(v).ok) return NextResponse.json({ error: "Please remove anything offensive and try again." }, { status: 400 });
  // Build their designs right now from Google, if the Places key is set.
  const built = placesReady() ? await buildFromGoogle(f.business, f.city, f.email).catch(() => null) : null;
  const msg = `${built ? "Designs built automatically for" : "New request for designs:"} ${f.business} (${f.city}). Plan: ${f.plan}. Contact: ${[f.name, f.phone, f.email].filter(Boolean).join(" · ")}${f.note ? `. Note: ${f.note}` : ""}${built ? `. Their designs: ${siteUrl()}/p/${built.slug}` : ""}`;
  const db = supabase();
  if (db) await db.from("help_tickets").insert({ contact: [f.email, f.phone].filter(Boolean).join(" · "), message: msg, page: "/start" });
  await adminAlert("new_lead", msg).catch(() => {});
  return NextResponse.json({ ok: true, ...(built ? { url: `/p/${built.slug}`, name: built.name } : {}) });
}
