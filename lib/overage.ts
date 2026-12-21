import { supabase } from "@/lib/data";
import { stripe, getOrder } from "@/lib/orders";
import { EXTRA_MINUTE } from "@/lib/plans";
import { adminAlert, notifyOwner } from "@/lib/alerts";

// Extra minutes: once a month, charge each shop EXTRA_MINUTE for every minute over its plan last month.
// When a plan ends mid-month, billOnCancel charges that month's extra minutes right away (the card is still on file).
// Runs from the daily check; each shop is charged at most once per month (overage_charges table).
// Safety: a charge over OVERAGE_AUTO_LIMIT dollars (default $150) isn't charged automatically; you get an alert to review it.
export async function billLastMonth() {
  const db = supabase(), st = stripe();
  if (!db || !st) return { charged: 0, review: 0 };
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)), end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const month = start.toISOString().slice(0, 7); // e.g. "2026-11"
  const label = start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const limit = Number(process.env.OVERAGE_AUTO_LIMIT || 150);
  let charged = 0, review = 0;

  const { data: shops } = await db.from("receptionists").select("session_id,minutes_included,pause_agent_id,config").not("minutes_included", "is", null).limit(2000);
  for (const r of shops || []) {
    const { data: calls } = await db.from("calls").select("seconds,agent_id").eq("session_id", r.session_id).gte("started_at", start.toISOString()).lt("started_at", end.toISOString()).limit(50000);
    // Calls passed straight to the shop while paused don't count.
    const minutes = Math.ceil((calls || []).filter((c) => !r.pause_agent_id || c.agent_id !== r.pause_agent_id).reduce((s, c) => s + (c.seconds || 0), 0) / 60);
    const over = minutes - (r.minutes_included || 0);
    if (over <= 0) continue;
    const cents = Math.round(over * EXTRA_MINUTE * 100);
    const shop = (r.config as { shopName?: string } | null)?.shopName || "A shop";

    // Claim this shop + month first, so a second run can never charge twice.
    const { data: claim } = await db.from("overage_charges").insert({ session_id: r.session_id, month, minutes: over, amount_cents: cents, status: "pending" }).select("session_id");
    if (!claim?.length) continue;

    if (cents > limit * 100) {
      await db.from("overage_charges").update({ status: "review" }).eq("session_id", r.session_id).eq("month", month);
      await adminAlert("overage_review", `${shop} used ${over} extra minutes in ${label} ($${(cents / 100).toFixed(2)}). That's over your $${limit} auto-charge limit, so it wasn't charged. Review and charge it in Stripe, or talk to them about upgrading.`, r.session_id);
      review++; continue;
    }
    const { data: ord } = await db.from("orders").select("customer_id,status").eq("session_id", r.session_id).maybeSingle();
    const customer = ord?.customer_id || (await getOrder(r.session_id))?.customer;
    if (!customer || ord?.status === "canceled") {
      await db.from("overage_charges").update({ status: "skipped" }).eq("session_id", r.session_id).eq("month", month);
      continue;
    }
    try {
      await st.invoiceItems.create({ customer, currency: "usd", amount: cents, description: `Extra receptionist minutes, ${label}: ${over} min × $${EXTRA_MINUTE.toFixed(2)}` },
        { idempotencyKey: `overage-item-${r.session_id}-${month}` });
      const inv = await st.invoices.create({ customer, collection_method: "charge_automatically", auto_advance: true, pending_invoice_items_behavior: "include", description: `Extra minutes for ${label}` },
        { idempotencyKey: `overage-inv-${r.session_id}-${month}` });
      await db.from("overage_charges").update({ status: "charged", stripe_invoice: inv.id }).eq("session_id", r.session_id).eq("month", month);
      await notifyOwner(r.session_id, `Extra receptionist minutes for ${label}`, [
        `Your receptionist used ${minutes} minutes in ${label}. Your plan includes ${r.minutes_included}, so ${over} extra minutes were billed at $${EXTRA_MINUTE.toFixed(2)} each: $${(cents / 100).toFixed(2)}.`,
        "If you're often over, the next plan up usually costs less. Reply to this email and we'll switch you.",
      ]);
      charged++;
    } catch (e) {
      await db.from("overage_charges").update({ status: "failed" }).eq("session_id", r.session_id).eq("month", month);
      await adminAlert("overage_failed", `${shop}: couldn't bill ${over} extra minutes for ${label} ($${(cents / 100).toFixed(2)}): ${e instanceof Error ? e.message : String(e)}`.slice(0, 900), r.session_id);
    }
  }
  return { charged, review };
}

// A plan just ended: charge this month's extra minutes so far, right away, while their card is still on file.
// Uses the same once-per-month claim, so next month's run never charges it again.
export async function billOnCancel(sessionId: string) {
  const db = supabase(), st = stripe();
  if (!db || !st) return { charged: false, cents: 0 };
  const { data: r } = await db.from("receptionists").select("session_id,minutes_included,pause_agent_id,config").eq("session_id", sessionId).maybeSingle();
  if (!r?.minutes_included) return { charged: false, cents: 0 };
  const now = new Date(), start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const month = start.toISOString().slice(0, 7);
  const label = start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const { data: calls } = await db.from("calls").select("seconds,agent_id").eq("session_id", sessionId).gte("started_at", start.toISOString()).limit(50000);
  const minutes = Math.ceil((calls || []).filter((c) => !r.pause_agent_id || c.agent_id !== r.pause_agent_id).reduce((s, c) => s + (c.seconds || 0), 0) / 60);
  const over = minutes - r.minutes_included; if (over <= 0) return { charged: false, cents: 0 };
  const cents = Math.round(over * EXTRA_MINUTE * 100);
  const shop = (r.config as { shopName?: string } | null)?.shopName || "A shop";
  const { data: claim } = await db.from("overage_charges").insert({ session_id: sessionId, month, minutes: over, amount_cents: cents, status: "pending" }).select("session_id");
  if (!claim?.length) return { charged: false, cents: 0 };
  const { data: ord } = await db.from("orders").select("customer_id").eq("session_id", sessionId).maybeSingle();
  const customer = ord?.customer_id || (await getOrder(sessionId))?.customer;
  if (!customer) { await db.from("overage_charges").update({ status: "failed" }).eq("session_id", sessionId).eq("month", month); await adminAlert("overage_failed", `${shop} canceled with ${over} extra minutes ($${(cents / 100).toFixed(2)}) this month, but no Stripe customer was found to charge.`, sessionId); return { charged: false, cents }; }
  try {
    await st.invoiceItems.create({ customer, currency: "usd", amount: cents, description: `Extra receptionist minutes, ${label} (final): ${over} min × $${EXTRA_MINUTE.toFixed(2)}` }, { idempotencyKey: `overage-item-${sessionId}-${month}` });
    const inv = await st.invoices.create({ customer, collection_method: "charge_automatically", auto_advance: true, pending_invoice_items_behavior: "include", description: `Final extra minutes for ${label}` }, { idempotencyKey: `overage-inv-${sessionId}-${month}` });
    await db.from("overage_charges").update({ status: "charged", stripe_invoice: inv.id }).eq("session_id", sessionId).eq("month", month);
    await notifyOwner(sessionId, `Final extra receptionist minutes for ${label}`, [`Your receptionist used ${minutes} minutes in ${label} before your plan ended. Your plan includes ${r.minutes_included}, so ${over} extra minutes were billed at $${EXTRA_MINUTE.toFixed(2)} each: $${(cents / 100).toFixed(2)}.`]).catch(() => {});
    return { charged: true, cents };
  } catch (e) {
    await db.from("overage_charges").update({ status: "failed" }).eq("session_id", sessionId).eq("month", month);
    await adminAlert("overage_failed", `${shop}: couldn't bill final ${over} extra minutes ($${(cents / 100).toFixed(2)}): ${e instanceof Error ? e.message : String(e)}`.slice(0, 900), sessionId);
    return { charged: false, cents };
  }
}
