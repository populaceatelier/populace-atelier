// AI receptionist plans. Keep in sync with Stripe products, the terms page and lib/faq.ts.
export type RecTier = "starter" | "receptionist" | "plus" | "pro";
export type RecBilling = "monthly" | "yearly";

export const REC_PLANS: Record<RecTier, { name: string; monthly: number; yearly: number; minutes: number; calls: string }> = {
  starter:      { name: "Starter",      monthly: 79,  yearly: 869,  minutes: 650,  calls: "up to ~10 calls a day" },
  receptionist: { name: "Receptionist", monthly: 229, yearly: 2499, minutes: 2000, calls: "about 20–30 calls a day" },
  plus:         { name: "Plus",         monthly: 359, yearly: 3949, minutes: 3400, calls: "about 40–50 calls a day" },
  pro:          { name: "Pro",          monthly: 669, yearly: 7199, minutes: 6800, calls: "about 50–100 calls a day" },
};
export const EXTRA_STAFF = { monthly: 10, yearly: 110 };
export const EXTRA_MINUTE = 0.21;
export const TIERS: RecTier[] = ["starter", "receptionist", "plus", "pro"];

// Suggests a plan from calls a day. Over 100 means "talk to us".
export function tierFor(callsPerDay: number): RecTier | "custom" {
  if (callsPerDay > 100) return "custom";
  if (callsPerDay > 50) return "pro";
  if (callsPerDay > 30) return "plus";
  if (callsPerDay > 7) return "receptionist";
  return "starter";
}
export const SETUP_CALL_PRICE = 69; // done-for-you setup call, one-time
