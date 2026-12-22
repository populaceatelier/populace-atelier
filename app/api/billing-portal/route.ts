import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { getUser } from "@/lib/auth";
import { stripe } from "@/lib/orders";
import { siteUrl } from "@/lib/email";
import { customersFor } from "@/lib/stripeSync";

// Opens Stripe's billing page for the signed-in customer: change card, see invoices, switch or cancel plans.
export async function POST(req: Request) {
  const email = (await getUser());
  if (!email) return NextResponse.redirect(new URL("/login?next=/account", req.url), 303);
  const st = stripe(), db = supabase();
  const back = (m: string) => NextResponse.redirect(new URL("/account?billing=" + encodeURIComponent(m), req.url), 303);
  if (!st || !db) return back("Billing isn't available right now.");
  const customer = String((await req.formData().catch(() => null))?.get("customer") || "");
  // Only a customer that belongs to this email (from their orders).
  const { data } = await db.from("orders").select("customer_id").eq("email", email).not("customer_id", "is", null).order("created_at", { ascending: false });
  const ids = Array.from(new Set((data || []).map((o) => o.customer_id as string)));
  if (!ids.length) ids.push(...(await customersFor(st, email))); // straight from Stripe if our record is missing
  const id = customer && ids.includes(customer) ? customer : ids[0];
  if (!id) return back("We couldn't find a plan for this email. Bought with a different email? Sign in with that one.");
  try {
    const s = await st.billingPortal.sessions.create({ customer: id, return_url: `${siteUrl()}/account` });
    return NextResponse.redirect(s.url, 303);
  } catch (e) {
    console.error("billing portal", e);
    return back("Billing page isn't turned on yet. Email success@populaceatelier.com and we'll help.");
  }
}
