import { NextResponse } from "next/server";
import Stripe from "stripe";
import { isAdmin } from "@/lib/admin";
import { REC_PLANS, REC_SETUP, EXTRA_STAFF } from "@/lib/plans";
import { findPrice } from "@/lib/prices";

// Admin only: creates any missing Stripe products/prices the website needs (in whichever mode the keys are: test or live).
// Safe to press twice: it only adds prices that don't exist yet.
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const go = (m: string) => NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(m), req.url), 303);
  const key = process.env.STRIPE_SECRET_KEY; if (!key) return go("Error: STRIPE_SECRET_KEY isn't set.");
  const st = new Stripe(key);
  const want: { product: string; cents: number; kind: false | true | "year" }[] = [
    { product: "Website setup", cents: 19900, kind: false },
    { product: "Website monthly", cents: 4900, kind: true },
    { product: "Website one-time", cents: 44900, kind: false },
    { product: "Hosting", cents: 1500, kind: true },
    { product: "AI receptionist setup", cents: REC_SETUP * 100, kind: false },
    ...Object.values(REC_PLANS).flatMap((p) => [
      { product: `AI receptionist: ${p.name}`, cents: p.monthly * 100, kind: true as const },
      ...(p.yearly ? [{ product: `AI receptionist: ${p.name}`, cents: p.yearly * 100, kind: "year" as const }] : []),
    ]),
    { product: "Extra staff", cents: EXTRA_STAFF.monthly * 100, kind: true },
    { product: "Extra staff", cents: EXTRA_STAFF.yearly * 100, kind: "year" },
  ];
  try {
    const all: Stripe.Price[] = []; for await (const pr of st.prices.list({ active: true, limit: 100 })) all.push(pr);
    const products = new Map<string, string>();
    for await (const p of st.products.list({ active: true, limit: 100 })) products.set(p.name, p.id);
    let made = 0;
    for (const w of want) {
      if (findPrice(all, w.cents, w.kind)) continue;
      let pid = products.get(w.product);
      if (!pid) { pid = (await st.products.create({ name: w.product })).id; products.set(w.product, pid); }
      all.push(await st.prices.create({ product: pid, currency: "usd", unit_amount: w.cents, ...(w.kind ? { recurring: { interval: w.kind === "year" ? "year" : "month" } } : {}) }));
      made++;
    }
    const mode = key.startsWith("sk_live") ? "LIVE" : "test";
    return go(made ? `Created ${made} missing Stripe prices (${mode} mode). All ${want.length} are ready.` : `All ${want.length} Stripe prices already exist (${mode} mode). Nothing to do.`);
  } catch (e) { return go("Error: " + (e instanceof Error ? e.message : String(e)).slice(0, 300)); }
}
