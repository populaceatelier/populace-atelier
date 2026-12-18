import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getBusiness } from "@/lib/data";
import { TEMPLATES } from "@/lib/templates";

// Creates a Stripe Checkout session from the buyer's choices.
// Monthly: setup $199 (one-off) + $49/mo.  One-time: $449 (one-off) + $15/mo hosting.
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Checkout isn't set up yet." }, { status: 503 });
  const stripe = new Stripe(key);

  const body = await req.json().catch(() => ({}));
  const { slug, design, plan, receptionist, staff } = body as {
    slug?: string; design?: string; plan?: string; receptionist?: boolean; staff?: number;
  };
  const biz = slug ? await getBusiness(slug) : null;
  if (!biz) return NextResponse.json({ error: "We couldn't find that business." }, { status: 404 });
  if (!design || !TEMPLATES.some((t) => t.id === design)) return NextResponse.json({ error: "Pick a design first." }, { status: 400 });
  if (plan !== "monthly" && plan !== "onetime") return NextResponse.json({ error: "Pick a plan." }, { status: 400 });

  let P: Record<string, string | undefined>;
  try { P = await prices(stripe); } catch (e) {
    return NextResponse.json({ error: "Stripe error: " + (e instanceof Error ? e.message : String(e)) }, { status: 500 });
  }
  const missing = Object.entries(P).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return NextResponse.json({ error: "Checkout isn't set up yet (missing prices: " + missing.join(", ") + ")." }, { status: 503 });
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] =
    plan === "monthly"
      ? [{ price: P.setup!, quantity: 1 }, { price: P.monthly!, quantity: 1 }]
      : [{ price: P.onetime!, quantity: 1 }, { price: P.hosting!, quantity: 1 }];
  const staffCount = Math.min(20, Math.max(1, Math.floor(Number(staff) || 3)));
  if (receptionist) {
    items.push({ price: P.receptionist!, quantity: 1 });
    if (staffCount > 3) items.push({ price: P.extraStaff!, quantity: staffCount - 3 });
  }

  const site = process.env.SITE_URL || new URL(req.url).origin;
  try {
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: items,
    allow_promotion_codes: true,
    custom_text: { submit: { message: "By paying you agree to our terms: " + (process.env.SITE_URL || "https://populaceatelier.com") + "/terms" } },
    metadata: { slug: biz.slug, design, plan, receptionist: receptionist ? "yes" : "no", staff: String(staffCount) },
    subscription_data: { metadata: { slug: biz.slug, design, plan } },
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

// Finds the Stripe prices by amount, so no price IDs need copying.
// Any STRIPE_PRICE_* environment variable that is set wins over the lookup.
let cache: { at: number; v: Record<string, string | undefined> } | null = null;
async function prices(stripe: Stripe) {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const all: Stripe.Price[] = [];
  for await (const pr of stripe.prices.list({ active: true, limit: 100 })) all.push(pr);
  const find = (cents: number, monthly: boolean) =>
    all.find((pr) => pr.currency === "usd" && pr.unit_amount === cents &&
      (monthly ? pr.recurring?.interval === "month" : !pr.recurring))?.id;
  const E = process.env;
  const v = {
    setup: E.STRIPE_PRICE_SETUP || find(19900, false),
    monthly: E.STRIPE_PRICE_MONTHLY || find(4900, true),
    onetime: E.STRIPE_PRICE_ONETIME || find(44900, false),
    hosting: E.STRIPE_PRICE_HOSTING || find(1500, true),
    receptionist: E.STRIPE_PRICE_RECEPTIONIST || find(7900, true),
    extraStaff: E.STRIPE_PRICE_EXTRA_STAFF || find(1000, true),
  };
  cache = { at: Date.now(), v };
  return v;
}
