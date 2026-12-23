// AI receptionist plans. Keep in sync with Stripe products, the terms page and lib/faq.ts.
export type RecTier = "shop" | "busy" | "high" | LegacyTier;
type LegacyTier = "starter" | "receptionist" | "plus" | "pro";
export type RecBilling = "monthly" | "yearly";

export const REC_PLANS: Record<RecTier, { name: string; monthly: number; yearly: number; minutes: number; calls: string }> = {
  // Sized so each plan still makes money when every minute is used, at about $0.12 a minute (Retell + phone line).
  shop: { name: "Shop",        monthly: 149, yearly: 1299, minutes: 700,  calls: "up to ~12 calls a day" },
  busy: { name: "Busy",        monthly: 249, yearly: 2490, minutes: 1500, calls: "about 13–25 calls a day" },
  high: { name: "High volume", monthly: 449, yearly: 4490, minutes: 2800, calls: "about 26–45 calls a day" },
  // Retired Dec 2026: no longer sold. Kept so anyone already on one keeps their price, minutes and yearly renewal.
  starter:      { name: "Starter",      monthly: 79,  yearly: 869,  minutes: 650,  calls: "up to ~10 calls a day" },
  receptionist: { name: "Receptionist", monthly: 229, yearly: 2499, minutes: 2000, calls: "about 20–30 calls a day" },
  plus:         { name: "Plus",         monthly: 359, yearly: 3949, minutes: 3400, calls: "about 40–50 calls a day" },
  pro:          { name: "Pro",          monthly: 669, yearly: 7199, minutes: 6800, calls: "about 50–100 calls a day" },
};
export const EXTRA_STAFF = { monthly: 10, yearly: 110 };
export const EXTRA_MINUTE = 0.21;
export const TIERS: RecTier[] = ["shop", "busy", "high"]; // plans on sale

// Suggests a plan from the calls a day the receptionist answers. Over 45 means "talk to us".
export function tierFor(callsPerDay: number): RecTier | "custom" {
  if (callsPerDay > 45) return "custom";
  if (callsPerDay > 25) return "high";
  if (callsPerDay > 12) return "busy";
  return "shop";
}
export const SETUP_CALL_PRICE = 69; // done-for-you setup call, one-time
