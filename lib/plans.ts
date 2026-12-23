// AI receptionist plans. Keep in sync with Stripe products, the terms page and lib/faq.ts.
export type RecTier = "small" | "busy" | "big" | LegacyTier;
type LegacyTier = "starter" | "receptionist" | "plus" | "pro";
export type RecBilling = "monthly" | "yearly";

// $599 once buys the receptionist, the owner app and a free website. Then they pick a monthly plan.
export const REC_SETUP = 599;
export const REC_PLANS: Record<RecTier, { name: string; monthly: number; yearly?: number; minutes: number; calls: string }> = {
  // Sized so each plan still makes money when every minute is used, at about $0.12 a minute (Retell + phone line). Monthly only.
  small: { name: "Small", monthly: 99,  minutes: 250, calls: "up to ~5 calls a day" },
  busy:  { name: "Busy",  monthly: 149, minutes: 450, calls: "about 6–9 calls a day" },
  big:   { name: "Big",   monthly: 199, minutes: 750, calls: "about 10–14 calls a day" },
  // Retired Dec 2026: no longer sold. Kept so anyone already on one keeps their price, minutes and yearly renewal.
  starter:      { name: "Starter",      monthly: 79,  yearly: 869,  minutes: 650,  calls: "up to ~10 calls a day" },
  receptionist: { name: "Receptionist", monthly: 229, yearly: 2499, minutes: 2000, calls: "about 20–30 calls a day" },
  plus:         { name: "Plus",         monthly: 359, yearly: 3949, minutes: 3400, calls: "about 40–50 calls a day" },
  pro:          { name: "Pro",          monthly: 669, yearly: 7199, minutes: 6800, calls: "about 50–100 calls a day" },
};
export const EXTRA_STAFF = { monthly: 10, yearly: 110 };
export const EXTRA_MINUTE = 0.21;
export const TIERS: RecTier[] = ["small", "busy", "big"]; // plans on sale

// Suggests a plan from the calls a day the receptionist answers. Over 30 means "talk to us".
export function tierFor(callsPerDay: number): RecTier | "custom" {
  if (callsPerDay > 30) return "custom";
  if (callsPerDay > 9) return "big";
  if (callsPerDay > 5) return "busy";
  return "small";
}
export const SETUP_CALL_PRICE = 69; // done-for-you setup call, one-time
