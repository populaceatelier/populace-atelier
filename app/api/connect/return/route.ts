import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { stripe } from "@/lib/pay";
import { ownsShop } from "@/lib/owner";
import { refreshPrompt } from "@/lib/provision";

// Back from Stripe: check the account can take payments, then turn on text-to-pay for the receptionist.
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const site = process.env.SITE_URL || "https://populaceatelier.com";
  const s = new URL(req.url).searchParams.get("s") || "";
  if (!(await ownsShop(s))) return NextResponse.redirect(`${site}/app`);
  const db = supabase(), st = stripe(); if (!db || !st) return NextResponse.redirect(`${site}/app`);
  const { data: rec } = await db.from("receptionists").select("stripe_account").eq("session_id", s).maybeSingle();
  const a = rec?.stripe_account ? await st.accounts.retrieve(rec.stripe_account).catch(() => null) : null;
  const ready = !!a?.charges_enabled;
  await db.from("receptionists").update({ stripe_ready: ready }).eq("session_id", s);
  if (ready) await refreshPrompt(s).catch((e) => console.error("refresh after connect", e));
  return NextResponse.redirect(`${site}/app?s=${encodeURIComponent(s)}&pay=${ready ? "connected" : "pending"}#payments`);
}
