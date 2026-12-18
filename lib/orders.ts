import Stripe from "stripe";

// Confirms a checkout session is a real, paid order. Cached briefly so pages don't hit Stripe on every click.
export type Order = { session: string; slug: string; email: string; plan: string; design: string; receptionist: boolean; tier: string; billing: string; setupCall: boolean; livemode: boolean; customer: string; subscription: string };
const cache = new Map<string, { o: Order | null; until: number }>();

export function stripe() { const k = process.env.STRIPE_SECRET_KEY; return k ? new Stripe(k) : null; }
export const isTestSession = (id: string) => id.startsWith("cs_test_");

export async function getOrder(session: string): Promise<Order | null> {
  if (!session || !/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(session)) return null;
  const hit = cache.get(session); if (hit && hit.until > Date.now()) return hit.o;
  const st = stripe(); if (!st) return null;
  const s = await st.checkout.sessions.retrieve(session).catch(() => null);
  const m = s?.metadata || {};
  const o: Order | null = s && s.payment_status !== "unpaid" && m.slug ? {
    session, slug: m.slug, email: s.customer_details?.email || s.customer_email || "", plan: m.plan || "", design: m.design || "",
    receptionist: m.receptionist === "yes", tier: m.tier || "", billing: m.billing || "", setupCall: m.setup_call === "yes", livemode: s.livemode,
    customer: typeof s.customer === "string" ? s.customer : s.customer?.id || "", subscription: typeof s.subscription === "string" ? s.subscription : s.subscription?.id || "",
  } : null;
  cache.set(session, { o, until: Date.now() + (o ? 5 * 60_000 : 30_000) });
  if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
  return o;
}
