import Stripe from "stripe";
import { supabase } from "@/lib/data";
import { sendText, textingReady } from "@/lib/sms";

// Text-to-pay for the receptionist. Payments go to the business's OWN Stripe account (Stripe Connect,
// Standard accounts, direct charges). Card numbers are only ever typed by the caller on Stripe's page,
// never spoken on the call.
export type Purpose = "order" | "deposit" | "gift_card" | "card_on_file" | "balance";
const LABEL: Record<Purpose, string> = { order: "Your order", deposit: "Deposit", gift_card: "Gift card", card_on_file: "Card on file", balance: "Payment" };
const site = () => process.env.SITE_URL || "https://populaceatelier.com";
export const stripe = () => (process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null);
const feeCents = (amount: number) => { const pct = parseFloat(process.env.PLATFORM_FEE_PERCENT || "0"); return pct > 0 ? Math.round((amount * Math.min(pct, 10)) / 100) : 0; };

// Creates a Stripe Checkout link on the shop's account and texts it to the caller.
export async function sendPayLink(sessionId: string, shop: string, o: { purpose: Purpose; amountCents?: number | null; name: string; phone: string; orderId?: string; note?: string }) {
  const db = supabase(), s = stripe();
  if (!db || !s) return { ok: false as const, why: "unavailable" };
  const { data: rec } = await db.from("receptionists").select("stripe_account,stripe_ready").eq("session_id", sessionId).maybeSingle();
  if (!rec?.stripe_account || !rec.stripe_ready) return { ok: false as const, why: "not_connected" };
  if (!textingReady()) return { ok: false as const, why: "no_texting" };
  const acct = { stripeAccount: rec.stripe_account };
  const amount = Math.round(o.amountCents || 0);
  if (o.purpose !== "card_on_file" && (amount < 100 || amount > 500000)) return { ok: false as const, why: "amount" };
  const { data: link } = await db.from("pay_links").insert({ session_id: sessionId, purpose: o.purpose, amount_cents: o.purpose === "card_on_file" ? null : amount, order_id: o.orderId || null, customer_name: o.name.slice(0, 80), phone: o.phone.replace(/\D/g, "").slice(-10) }).select("id").single();
  if (!link) return { ok: false as const, why: "unavailable" };
  const back = `${site()}/paid?l=${link.id}&cs={CHECKOUT_SESSION_ID}`;
  let cs: Stripe.Checkout.Session;
  if (o.purpose === "card_on_file") {
    const cust = await s.customers.create({ name: o.name.slice(0, 80), phone: o.phone, metadata: { from: "AI receptionist" } }, acct);
    cs = await s.checkout.sessions.create({ mode: "setup", customer: cust.id, currency: "usd", payment_method_types: ["card"], success_url: back, cancel_url: back,
      custom_text: { submit: { message: `${shop} saves your card securely with Stripe. You won't be charged now.` } }, metadata: { pay_link: link.id } }, acct);
  } else {
    const fee = feeCents(amount);
    cs = await s.checkout.sessions.create({ mode: "payment", success_url: back, cancel_url: back, phone_number_collection: { enabled: false },
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: amount, product_data: { name: `${LABEL[o.purpose]} · ${shop}`.slice(0, 120), ...(o.note ? { description: o.note.slice(0, 300) } : {}) } } }],
      ...(fee ? { payment_intent_data: { application_fee_amount: fee } } : {}), metadata: { pay_link: link.id } }, acct);
  }
  await db.from("pay_links").update({ stripe_session: cs.id, url: cs.url }).eq("id", link.id);
  const what = o.purpose === "card_on_file" ? "save your card on file" : `pay $${(amount / 100).toFixed(2)} for ${LABEL[o.purpose].toLowerCase()}`;
  const sent = await sendText(o.phone, `${shop}: here's your secure link to ${what}: ${cs.url}`);
  if (!sent) { await db.from("pay_links").update({ status: "failed" }).eq("id", link.id); return { ok: false as const, why: "no_texting" }; }
  if (o.orderId) await db.from("phone_orders").update({ pay_status: "link_sent" }).eq("id", o.orderId);
  return { ok: true as const, last4: o.phone.replace(/\D/g, "").slice(-4) };
}

// The caller finished on Stripe's page: confirm it with Stripe and mark it paid or saved.
export async function confirmPayLink(linkId: string, csId: string) {
  const db = supabase(), s = stripe(); if (!db || !s || !/^[0-9a-f-]{36}$/.test(linkId)) return null;
  const { data: link } = await db.from("pay_links").select("*").eq("id", linkId).maybeSingle();
  if (!link?.stripe_session || link.stripe_session !== csId) return null;
  const { data: rec } = await db.from("receptionists").select("stripe_account,config").eq("session_id", link.session_id).maybeSingle();
  if (!rec?.stripe_account) return null;
  const cs = await s.checkout.sessions.retrieve(csId, { stripeAccount: rec.stripe_account }).catch(() => null);
  const shop = (rec.config as { shopName?: string } | null)?.shopName || "the business";
  const done = cs?.status === "complete" && (cs.mode === "setup" || cs.payment_status === "paid");
  if (done && link.status === "sent") {
    await db.from("pay_links").update({ status: link.purpose === "card_on_file" ? "saved" : "paid" }).eq("id", linkId);
    if (link.order_id) await db.from("phone_orders").update({ pay_status: "paid" }).eq("id", link.order_id);
  }
  return { done, shop, purpose: link.purpose as Purpose, amount: link.amount_cents as number | null, sessionId: link.session_id as string, name: link.customer_name as string, fresh: done && link.status === "sent" };
}
