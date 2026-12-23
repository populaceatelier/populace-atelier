import Stripe from "stripe";
import { REC_PLANS, EXTRA_STAFF, type RecTier } from "@/lib/plans";
import { listPrices, findPrice } from "@/lib/prices";

// After a yearly receptionist purchase: start a yearly subscription that first charges
// one year from now, using the card saved at checkout. Safe to call more than once.
export async function ensureYearlyRenewal(stripe: Stripe, s: Stripe.Checkout.Session) {
  const m = s.metadata || {};
  if (m.billing !== "yearly" || !m.tier || !(m.tier in REC_PLANS) || !s.customer || (!s.subscription && !s.payment_intent)) return;
  const customer = typeof s.customer === "string" ? s.customer : s.customer.id;
  const existing = await stripe.subscriptions.search({ query: `metadata["from_session"]:"${s.id}"` }).catch(() => null);
  if (existing && existing.data.length) return;

  // The saved card: from the monthly subscription, or (receptionist-only yearly) from the one-time payment.
  let pm: string | Stripe.PaymentMethod | null = null;
  if (s.subscription) pm = (await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id)).default_payment_method;
  else if (s.payment_intent) {
    pm = (await stripe.paymentIntents.retrieve(typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent.id)).payment_method;
    if (pm) await stripe.customers.update(customer, { invoice_settings: { default_payment_method: typeof pm === "string" ? pm : pm.id } }).catch(() => {});
  }
  const all = await listPrices(stripe);
  const plan = REC_PLANS[m.tier as RecTier];
  if (!plan.yearly) return;
  const items: Stripe.SubscriptionCreateParams.Item[] = [];
  const base = findPrice(all, plan.yearly * 100, "year");
  if (!base) return;
  items.push({ price: base.id, quantity: 1 });
  const extra = Math.max(0, Number(m.staff || 3) - 3);
  const staffPrice = findPrice(all, EXTRA_STAFF.yearly * 100, "year");
  if (extra && staffPrice) items.push({ price: staffPrice.id, quantity: extra });

  await stripe.subscriptions.create({
    customer,
    items,
    trial_end: Math.floor(Date.now() / 1000) + 365 * 24 * 3600, // first year already paid at checkout
    trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
    ...(pm ? { default_payment_method: typeof pm === "string" ? pm : pm.id } : {}),
    metadata: { from_session: s.id, slug: m.slug || "", tier: m.tier, kind: "receptionist_yearly" },
    description: `AI Receptionist ${plan.name}, yearly renewal`,
  }, { idempotencyKey: "yearly-" + s.id });
}
