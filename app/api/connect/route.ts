import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { stripe } from "@/lib/pay";
import { getUser } from "@/lib/auth";
import { ownsShop } from "@/lib/owner";

// Starts (or resumes) connecting the business's own Stripe account, so text-to-pay money goes straight to them.
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const site = process.env.SITE_URL || "https://populaceatelier.com";
  const s = new URL(req.url).searchParams.get("s") || "";
  if (!(await getUser())) return NextResponse.redirect(`${site}/login?next=${encodeURIComponent("/app")}`);
  if (!(await ownsShop(s))) return NextResponse.redirect(`${site}/app`);
  const db = supabase(), st = stripe(); if (!db || !st) return NextResponse.redirect(`${site}/app?s=${encodeURIComponent(s)}&pay=unavailable#payments`);
  const { data: rec } = await db.from("receptionists").select("stripe_account,config").eq("session_id", s).maybeSingle();
  try {
    let acct = rec?.stripe_account as string | null;
    if (!acct) {
      const a = await st.accounts.create({ type: "standard", email: (await getUser()) || undefined, business_profile: { name: (rec?.config as { shopName?: string } | null)?.shopName || undefined }, metadata: { session: s } });
      acct = a.id; await db.from("receptionists").update({ stripe_account: acct }).eq("session_id", s);
    }
    const link = await st.accountLinks.create({ account: acct, type: "account_onboarding", refresh_url: `${site}/api/connect?s=${encodeURIComponent(s)}`, return_url: `${site}/api/connect/return?s=${encodeURIComponent(s)}` });
    return NextResponse.redirect(link.url);
  } catch (e) {
    console.error("connect start failed", e);
    return NextResponse.redirect(`${site}/app?s=${encodeURIComponent(s)}&pay=error#payments`);
  }
}
