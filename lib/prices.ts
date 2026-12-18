import Stripe from "stripe";

export function findPrice(all: Stripe.Price[], cents: number, kind: boolean | "year") {
  return all.find((x) => x.currency === "usd" && x.unit_amount === cents &&
    (kind === "year" ? x.recurring?.interval === "year" : kind ? x.recurring?.interval === "month" : !x.recurring));
}

// Prices are found by amount, so no price IDs need copying. Cached for 10 minutes.
let cache: { at: number; v: Stripe.Price[] } | null = null;
export async function listPrices(stripe: Stripe) {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const v: Stripe.Price[] = [];
  for await (const pr of stripe.prices.list({ active: true, limit: 100 })) v.push(pr);
  cache = { at: Date.now(), v };
  return v;
}
