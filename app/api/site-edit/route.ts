import Stripe from "stripe";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";

// A paying customer fixes their own info. The checkout session proves they bought this site.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.session !== "string" || typeof b.slug !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const key = process.env.STRIPE_SECRET_KEY;
  const db = supabase();
  if (!key || !db) return NextResponse.json({ error: "Editing isn't available yet. Please message us." }, { status: 503 });

  const s = await new Stripe(key).checkout.sessions.retrieve(b.session).catch(() => null);
  if (!s || s.payment_status === "unpaid" || s.metadata?.slug !== b.slug) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });

  const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const services = (Array.isArray(b.services) ? b.services : []).slice(0, 30)
    .map((x: { name?: unknown; price?: unknown }) => {
      const price = str(x?.price, 20);
      return { name: str(x?.name, 60), price: /^\d+(\.\d{1,2})?$/.test(price) ? "$" + price : price };
    })
    .filter((x: { name: string }) => x.name);
  const row = { slug: b.slug, services, hours: str(b.hours, 120), phone: str(b.phone, 30), address: str(b.address, 160), updated_at: new Date().toISOString() };
  const { error } = await db.from("site_edits").upsert(row, { onConflict: "slug" });
  if (error) { console.error("db error:", error); return NextResponse.json({ error: "Couldn't save (database: " + error.message + ")" }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
