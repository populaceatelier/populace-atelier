import Stripe from "stripe";
import { parseDesign } from "@/lib/palettes";
import { isSample } from "@/lib/samples";
import { NextResponse } from "next/server";
import { getBusiness, supabase } from "@/lib/data";
import { isDesignId } from "@/lib/templates";
import { REC_PLANS, TIERS, EXTRA_STAFF, SETUP_CALL_PRICE, type RecTier } from "@/lib/plans";
import { getUser } from "@/lib/auth";
import { listPrices, findPrice } from "@/lib/prices";

// Creates a Stripe Checkout session from the buyer's choices.
// Website: Monthly = $199 setup + $49/mo. One-time = $449 + $15/mo hosting.
// Receptionist: monthly plan price per month, or yearly = 12 months paid upfront (one-off charge).
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Checkout isn't set up yet." }, { status: 503 });
  const stripe = new Stripe(key);

  const body = await req.json().catch(() => ({}));
  const { slug, design, plan, receptionist, staff, tier, billing, setupCall } = body as {
    slug?: string; design?: string; plan?: string; receptionist?: boolean; staff?: number; tier?: string; billing?: string; setupCall?: boolean;
  };
  const biz = slug ? await getBusiness(slug) : null;
  if (!biz) return NextResponse.json({ error: "We couldn't find that business." }, { status: 404 });
  // Example businesses can't be bought (set ALLOW_SAMPLE_CHECKOUT=1 in Vercel to test checkout on them).
  if (isSample(biz.slug) && process.env.ALLOW_SAMPLE_CHECKOUT !== "1") return NextResponse.json({ error: "This is an example business. Ask for free designs for your own business at populaceatelier.com/start." }, { status: 400 });
  // An account is required, so the designs, order, receipts and setup all live in one place.
  const buyer = (await getUser());
  if (!buyer) return NextResponse.json({ error: "login", login: true }, { status: 401 });
  await supabase()?.from("saved_proposals").upsert({ email: buyer, slug: biz.slug }, { onConflict: "email,slug" }).then(() => {}, () => {});
  if (plan !== "monthly" && plan !== "onetime" && plan !== "none") return NextResponse.json({ error: "Pick a plan." }, { status: 400 });
  if (plan === "none" && !receptionist) return NextResponse.json({ error: "Pick a receptionist plan." }, { status: 400 });
  if (plan !== "none" && (!design || !isDesignId(parseDesign(design).id) || (design.includes("~") && !parseDesign(design).palette))) return NextResponse.json({ error: "Pick a design first." }, { status: 400 });
  const recTier = (receptionist && tier && (TIERS as string[]).includes(tier) ? tier : null) as RecTier | null;
  if (receptionist && !recTier) return NextResponse.json({ error: "Pick a receptionist plan." }, { status: 400 });
  const yearly = billing === "yearly";
  const staffCount = Math.min(20, Math.max(1, Math.floor(Number(staff) || 3)));

  // What this order needs: [label, amount in cents, billing type, quantity]
  // "year" items are recurring-yearly prices in Stripe; at checkout we charge their first year as a one-off,
  // and /welcome then starts the yearly subscription so it renews automatically a year from now.
  type Kind = boolean | "year";
  const need: [string, number, Kind, number][] =
    plan === "monthly" ? [["Website setup $199", 19900, false, 1], ["Website monthly $49/mo", 4900, true, 1]]
    : plan === "onetime" ? [["Website one-time $449", 44900, false, 1], ["Hosting $15/mo", 1500, true, 1]]
    : []; // receptionist only
  if (recTier) {
    const p = REC_PLANS[recTier];
    need.push(yearly ? [`${p.name} $${p.yearly}/year`, p.yearly * 100, "year", 1] : [`${p.name} $${p.monthly}/mo`, p.monthly * 100, true, 1]);
    if (staffCount > 3) need.push(yearly ? [`Extra staff $${EXTRA_STAFF.yearly}/year`, EXTRA_STAFF.yearly * 100, "year", staffCount - 3]
                                         : [`Extra staff $${EXTRA_STAFF.monthly}/mo`, EXTRA_STAFF.monthly * 100, true, staffCount - 3]);
  }

  let all: Stripe.Price[];
  try { all = await listPrices(stripe); } catch (e) {
    return NextResponse.json({ error: "Stripe error: " + (e instanceof Error ? e.message : String(e)) }, { status: 500 });
  }
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const missing: string[] = [];
  for (const [label, cents, kind, qty] of need) {
    const pr = findPrice(all, cents, kind);
    if (!pr) { missing.push(label); continue; }
    if (kind === "year") {
      const product = typeof pr.product === "string" ? pr.product : pr.product.id;
      items.push({ price_data: { currency: "usd", product, unit_amount: cents }, quantity: qty }); // first year, paid now
    } else items.push({ price: pr.id, quantity: qty });
  }
  if (setupCall) items.push({ price_data: { currency: "usd", unit_amount: SETUP_CALL_PRICE * 100, product_data: { name: "Done-for-you setup call (30–60 min)", description: "We set everything up with you on a call." } }, quantity: 1 });
  if (missing.length) return NextResponse.json({ error: "Checkout isn't set up yet (missing in Stripe: " + missing.join(", ") + ")." }, { status: 503 });

  const site = process.env.SITE_URL || new URL(req.url).origin;
  const meta = { slug: biz.slug, design: plan === "none" ? "" : design!, plan, setup_call: setupCall ? "yes" : "no", receptionist: recTier ? "yes" : "no", tier: recTier ?? "", billing: recTier ? (yearly ? "yearly" : "monthly") : "", staff: String(staffCount) };
  try {
    // Receptionist-only paid yearly has nothing monthly, so it's a one-time payment that saves the card for the yearly renewal.
    const recurring = need.some(([, , kind]) => kind === true);
    const email = (await getUser());
    const session = await stripe.checkout.sessions.create({
      mode: recurring ? "subscription" : "payment",
      line_items: items,
      ...(email ? { customer_email: email } : {}),
      ...(recurring ? { subscription_data: { metadata: meta } } : { customer_creation: "always", payment_intent_data: { setup_future_usage: "off_session", metadata: meta } }),
      allow_promotion_codes: true,
      custom_text: { submit: { message: "By paying you agree to our terms (" + site + "/terms) and disclaimer (" + site + "/disclaimer)." } },
      metadata: meta,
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

