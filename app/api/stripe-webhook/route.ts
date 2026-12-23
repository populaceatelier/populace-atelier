import Stripe from "stripe";
import { isSample, sampleBusiness } from "@/lib/samples";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { sendEmail, siteUrl } from "@/lib/email";
import { adminAlert, adminNote } from "@/lib/alerts";
import { endReceptionist } from "@/lib/ending";
import { ensureYearlyRenewal } from "@/lib/renewal";

export const runtime = "nodejs";
const money = (c?: number | null) => "$" + ((c || 0) / 100).toFixed(2);

// Finds our order (checkout session) for a Stripe customer / subscription.
async function findOrder(db: NonNullable<ReturnType<typeof supabase>>, opts: { session?: string; subscription?: string; customer?: string }) {
  for (const [col, v] of [["session_id", opts.session], ["subscription_id", opts.subscription], ["customer_id", opts.customer]] as const) {
    if (!v) continue;
    const { data } = await db.from("orders").select("*").eq(col, v).order("created_at", { ascending: false }).limit(1);
    if (data?.[0]) return data[0];
  }
  return null;
}
async function shopName(db: NonNullable<ReturnType<typeof supabase>>, o: { session_id: string; slug: string } | null) {
  if (!o) return "Unknown shop";
  const { data } = await db.from("receptionists").select("config,status,retell_agent_id").eq("session_id", o.session_id).maybeSingle();
  const { data: b } = isSample(o.slug) ? { data: { name: (sampleBusiness(o.slug)?.name || "Example") + " (sample)" } } : await db.from("businesses").select("name").eq("slug", o.slug).maybeSingle();
  return { name: (data?.config as { shopName?: string } | null)?.shopName || b?.name || o.slug, recOn: !!data?.retell_agent_id && data?.status !== "paused" };
}

export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY, secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const stripe = new Stripe(key);
  const body = await req.text();
  let ev: Stripe.Event;
  try { ev = stripe.webhooks.constructEvent(body, req.headers.get("stripe-signature") || "", secret); }
  catch { return NextResponse.json({ error: "bad signature" }, { status: 400 }); }
  const db = supabase(); if (!db) return NextResponse.json({ ok: true });

  try {
    if (ev.type === "checkout.session.completed") {
      const s = ev.data.object as Stripe.Checkout.Session; const m = s.metadata || {};
      if (!m.slug) return NextResponse.json({ ok: true });
      const email = (s.customer_details?.email || s.customer_email || "").toLowerCase();
      // Yearly receptionist: set up next year's renewal even if they never open the setup page. Safe to repeat.
      await ensureYearlyRenewal(stripe, await stripe.checkout.sessions.retrieve(s.id)).catch((e) => console.error("yearly renewal", e));
      const { data: fresh } = await db.from("orders").upsert({
        session_id: s.id, email, slug: m.slug, plan: m.plan, design: m.design, receptionist: m.receptionist === "yes", tier: m.tier, billing: m.billing,
        setup_call: m.setup_call === "yes", amount_total: s.amount_total, livemode: s.livemode,
        customer_id: typeof s.customer === "string" ? s.customer : s.customer?.id, subscription_id: typeof s.subscription === "string" ? s.subscription : s.subscription?.id,
      }, { onConflict: "session_id", ignoreDuplicates: true }).select("session_id");
      if (!fresh?.length) return NextResponse.json({ ok: true }); // Stripe sent this one before: no repeat emails
      if (email) await db.from("accounts").upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
      const setup = `${siteUrl()}/welcome?session_id=${s.id}`;
      await sendEmail(email, "You're in! Here's your setup link", [
        "Thanks for your order with Populace Atelier.",
        "Your setup takes about 15–20 minutes. Use this link any time to pick up where you left off:",
        { link: setup, label: "Open my setup" },
        "You can also sign in at populaceatelier.com/login with this email to see everything you've bought.",
        ...(m.setup_call === "yes" ? ["You added a done-for-you setup call. We'll email you within 1 business day to pick a time (30–60 minutes)."] : []),
      ]);
      const n = await shopName(db, { session_id: s.id, slug: m.slug });
      await adminNote(`New sale${s.livemode ? "" : " (TEST)"}: ${typeof n === "string" ? n : n.name} ${money(s.amount_total)}`, [
        `${typeof n === "string" ? n : n.name} bought: ${m.plan === "none" ? "receptionist only" : m.plan === "bundle" ? "free website" : `website (${m.plan})`}${m.receptionist === "yes" ? ` + receptionist ${m.tier} ${m.billing}` : ""}${m.setup_call === "yes" ? " + setup call ($69)" : ""}.`,
        `Customer: ${email}`,
        ...(m.setup_call === "yes" ? ["ACTION: email them to schedule their setup call."] : []),
        ...(m.receptionist === "yes" ? ["ACTION: once they finish setup, press Go live on /admin."] : []),
      ]);
      if (m.setup_call === "yes") await adminAlert("setup_call", `Schedule a setup call with ${email} (${typeof n === "string" ? n : n.name}).`, s.id);
    }

    if (ev.type === "customer.subscription.deleted" || ev.type === "customer.subscription.updated") {
      const sub = ev.data.object as Stripe.Subscription;
      const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const o = await findOrder(db, { session: sub.metadata?.from_session, subscription: sub.id, customer });
      const n = await shopName(db, o);
      const name = typeof n === "string" ? n : n.name, recOn = typeof n !== "string" && n.recOn;
      const what = sub.metadata?.kind === "receptionist_yearly" ? "yearly receptionist renewal" : "subscription";
      if (ev.type === "customer.subscription.deleted") {
        if (o) await db.from("orders").update({ status: "canceled" }).eq("session_id", o.session_id);
        // Plan ended. If they still have paid days (cancelled early), keep answering until those run out.
        // Otherwise charge any extra minutes now and stop the AI, so nothing more lands on your Retell bill.
        let note = "";
        if (recOn && o?.session_id) {
          const item = (sub as unknown as { items?: { data?: { current_period_end?: number }[] } }).items?.data?.[0];
          const paidUntil = ((sub as unknown as { current_period_end?: number }).current_period_end || item?.current_period_end || 0) * 1000;
          if (paidUntil > Date.now() + 3600_000) {
            await db.from("receptionists").update({ end_at: new Date(paidUntil).toISOString() }).eq("session_id", o.session_id);
            note = ` They still have paid time left, so their receptionist keeps answering until ${new Date(paidUntil).toDateString()}, then charges any extra minutes and pauses itself.`;
          } else note = await endReceptionist(o.session_id);
        }
        await adminAlert("canceled", `${name} canceled their ${what}.${note}`, o?.session_id);
      } else if (sub.cancel_at_period_end && (ev.data.previous_attributes as Record<string, unknown> | undefined)?.cancel_at_period_end === false) {
        if (o) await db.from("orders").update({ status: "canceling" }).eq("session_id", o.session_id);
        const end = sub.cancel_at ? new Date(sub.cancel_at * 1000).toDateString() : "the end of the period";
        await adminAlert("cancel_scheduled", `${name} turned off renewal. Their ${what} ends ${end}. On that day their receptionist pauses itself and any extra minutes are charged automatically.`, o?.session_id);
      }
    }

    if (ev.type === "invoice.payment_failed") {
      const inv = ev.data.object as Stripe.Invoice;
      const customer = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      const subId = (inv as unknown as { subscription?: string | { id: string } }).subscription;
      const o = await findOrder(db, { subscription: typeof subId === "string" ? subId : subId?.id, customer: customer || undefined });
      const n = await shopName(db, o);
      await adminAlert("payment_failed", `${typeof n === "string" ? n : n.name}: a ${money(inv.amount_due)} payment failed (${inv.customer_email || "no email"}). Stripe retries automatically; if it keeps failing, pause their receptionist.`, o?.session_id);
    }

    if (ev.type === "charge.refunded") {
      const ch = ev.data.object as Stripe.Charge;
      const customer = typeof ch.customer === "string" ? ch.customer : ch.customer?.id;
      const o = await findOrder(db, { customer: customer || undefined });
      const n = await shopName(db, o);
      await adminAlert("refunded", `${typeof n === "string" ? n : n.name}: refunded ${money(ch.amount_refunded)}. If they're leaving, pause or remove their receptionist and cancel their subscription in Stripe.`, o?.session_id);
    }
  } catch (e) {
    console.error("stripe webhook", ev.type, e);
    return NextResponse.json({ error: "handler failed" }, { status: 500 }); // Stripe retries
  }
  return NextResponse.json({ ok: true });
}
