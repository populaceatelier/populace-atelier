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

  const P = process.env;
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] =
    plan === "monthly"
      ? [{ price: P.STRIPE_PRICE_SETUP!, quantity: 1 }, { price: P.STRIPE_PRICE_MONTHLY!, quantity: 1 }]
      : [{ price: P.STRIPE_PRICE_ONETIME!, quantity: 1 }, { price: P.STRIPE_PRICE_HOSTING!, quantity: 1 }];
  const staffCount = Math.min(20, Math.max(1, Math.floor(Number(staff) || 3)));
  if (receptionist) {
    items.push({ price: P.STRIPE_PRICE_RECEPTIONIST!, quantity: 1 });
    if (staffCount > 3) items.push({ price: P.STRIPE_PRICE_EXTRA_STAFF!, quantity: staffCount - 3 });
  }

  const site = process.env.SITE_URL || new URL(req.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: items,
    allow_promotion_codes: true,
    consent_collection: { terms_of_service: "required" },
    metadata: { slug: biz.slug, design, plan, receptionist: receptionist ? "yes" : "no", staff: String(staffCount) },
    subscription_data: { metadata: { slug: biz.slug, design, plan } },
    success_url: `${site}/welcome?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/p/${biz.slug}#plans`,
  });
  return NextResponse.json({ url: session.url });
}
