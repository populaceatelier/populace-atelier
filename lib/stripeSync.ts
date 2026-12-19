import Stripe from "stripe";
import { supabase } from "@/lib/data";
import { stripe } from "@/lib/orders";

// Stripe customers for an email (exact match, then a case-insensitive search).
export async function customersFor(st: Stripe, email: string): Promise<string[]> {
  const ids = new Set<string>();
  for (const c of (await st.customers.list({ email, limit: 20 }).catch(() => null))?.data || []) ids.add(c.id);
  if (!ids.size && /^[^"\\]+$/.test(email)) for (const c of (await st.customers.search({ query: `email:"${email}"`, limit: 20 }).catch(() => null))?.data || []) ids.add(c.id);
  return Array.from(ids);
}

// Backup for the webhook: copies this email's paid orders from Stripe into our orders table,
// so "What you've bought" and Manage billing work even if a webhook message was missed or late.
export async function syncOrdersForEmail(email: string) {
  const st = stripe(), db = supabase();
  if (!st || !db || !email) return [];
  const customers = await customersFor(st, email);
  for (const customer of customers) {
    const sessions = await st.checkout.sessions.list({ customer, limit: 30 }).catch(() => null);
    const rows = (sessions?.data || []).filter((s) => s.status === "complete" && s.metadata?.slug).map((s) => ({
      session_id: s.id, email, slug: s.metadata!.slug, plan: s.metadata!.plan, design: s.metadata!.design, receptionist: s.metadata!.receptionist === "yes",
      tier: s.metadata!.tier, billing: s.metadata!.billing, setup_call: s.metadata!.setup_call === "yes", amount_total: s.amount_total, livemode: s.livemode,
      customer_id: customer, subscription_id: typeof s.subscription === "string" ? s.subscription : s.subscription?.id || null,
      created_at: new Date(s.created * 1000).toISOString(),
    }));
    if (rows.length) await db.from("orders").upsert(rows, { onConflict: "session_id", ignoreDuplicates: true });
  }
  return customers;
}
