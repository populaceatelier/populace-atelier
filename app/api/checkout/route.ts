import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getBusiness } from "@/lib/data";
import { TEMPLATES } from "@/lib/templates";
import { REC_PLANS, EXTRA_STAFF, type RecTier } from "@/lib/plans";

// Creates a Stripe Checkout session from the buyer's choices.
// Website: Monthly = $199 setup + $49/mo. One-time = $449 + $15/mo hosting.
// Receptionist: monthly plan price per month, or yearly = 12 months paid upfront (one-off charge).
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Checkout isn't set up yet." }, { status: 503 });
  const stripe = new Stripe(key);

  const body = await req.json().catch(() => ({}));
  const { slug, design, plan, receptionist, staff, tier, billing } = body as {
    slug?: string; design?: string; plan?: string; receptionist?: boolean; staff?: number; tier?: string; billing?: string;
  };
  const biz = slug ? await getBusiness(slug) : null;
  if (!biz) return NextResponse.json({ error: "We couldn't find that business." }, { status: 404 });
  if (!design || !TEMPLATES.some((t) => t.id === design)) return NextResponse.json({ error: "Pick a design first." }, { status: 400 });
  if (plan !== "monthly" && plan !== "onetime") return NextResponse.json({ error: "Pick a plan." }, { status: 400 });
  const recTier = (receptionist && tier && tier in REC_PLANS ? tier : null) as RecTier | null;
  if (receptionist && !recTier) return NextResponse.json({ error: "Pick a receptionist plan." }, { status: 400 });
  const yearly = billing === "yearly";
  const staffCount = Math.min(20, Math.max(1, Math.floor(Number(staff) || 3)));

  // What this order needs: [label, amount in cents, recurring monthly?, quantity]
  const need: [string, number, boolean, number][] =
    plan === "monthly" ? [["Website setup $199", 19900, false, 1], ["Website monthly $49/mo", 4900, true, 1]]
                       : [["Website one-time $449", 44900, false, 1], ["Hosting $15/mo", 1500, true, 1]];
  if (recTier) {
    const p = REC_PLANS[recTier];
    need.push(yearly ? [`${p.name} yearly $${p.yearly}`, p.yearly * 100, false, 1] : [`${p.name} $${p.monthly}/mo`, p.monthly * 100, true, 1]);
    if (staffCount > 3) need.push(yearly ? [`Extra staff yearly $${EXTRA_STAFF.yearly}`, EXTRA_STAFF.yearly * 100, false, staffCount - 3]
                                         : [`Extra staff $${EXTRA_STAFF.monthly}/mo`, EXTRA_STAFF.monthly * 100, true, staffCount - 3]);
  }

  let all: Stripe.Price[];
  try { all = await listPrices(stripe); } catch (e) {
    return NextResponse.json({ error: "Stripe error: " + (e instanceof Error ? e.message : String(e)) }, { status: 500 });
  }
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const missing: string[] = [];
  for (const [label, cents, monthly, qty] of need) {
    const pr = all.find((x) => x.currency === "usd" && x.unit_amount === cents && (monthly ? x.recurring?.interval === "month" : !x.recurring));
    if (pr) items.push({ price: pr.id, quantity: qty }); else missing.push(label);
  }
  if (missing.length) return NextResponse.json({ error: "Checkout isn't set up yet (missing in Stripe: " + missing.join(", ") + ")." }, { status: 503 });

  const site = process.env.SITE_URL || new URL(req.url).origin;
  const meta = { slug: biz.slug, design, plan, receptionist: recTier ? "yes" : "no", tier: recTier ?? "", billing: recTier ? (yearly ? "yearly" : "monthly") : "", staff: String(staffCount) };
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: items,
      allow_promotion_codes: true,
      custom_text: { submit: { message: "By paying you agree to our terms: " + site + "/terms" } },
      metadata: meta,
      subscription_data: { metadata: meta },
      success_url: `${site}/welcome?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/p/${biz.slug}#plans`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("checkout failed:", msg);
    return NextResponse.json({ error: "Checkout error: " + msg }, { status: 500 });
  }
}

// Prices are found by amount, so no price IDs need copying. Cached for 10 minutes.
let cache: { at: number; v: Stripe.Price[] } | null = null;
async function listPrices(stripe: Stripe) {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const v: Stripe.Price[] = [];
  for await (const pr of stripe.prices.list({ active: true, limit: 100 })) v.push(pr);
  cache = { at: Date.now(), v };
  return v;
}
