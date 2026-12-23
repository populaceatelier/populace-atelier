import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { supabase, getBusiness } from "@/lib/data";
import SetPassword from "./SetPassword";
import { syncOrdersForEmail } from "@/lib/stripeSync";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account · Populace Atelier", robots: { index: false } };

export default async function Account(props: { searchParams: Promise<{ billing?: string }> }) {
  const searchParams = await props.searchParams;
  const email = (await getUser());
  if (!email) redirect("/login?next=/account");
  const db = supabase();
  const customers = await syncOrdersForEmail(email).catch(() => [] as string[]); // backup in case Stripe's message was missed
  const [{ data: saved }, { data: orders }] = db ? await Promise.all([
    db.from("saved_proposals").select("slug,created_at").eq("email", email).order("created_at", { ascending: false }).limit(50),
    db.from("orders").select("session_id,slug,plan,receptionist,tier,billing,status,created_at").eq("email", email).order("created_at", { ascending: false }).limit(50),
  ]) : [{ data: [] }, { data: [] }];
  const names = new Map<string, string>();
  for (const s of new Set([...(saved || []).map((x) => x.slug), ...(orders || []).map((x) => x.slug)])) names.set(s, (await getBusiness(s))?.name || s);
  const bought = new Set((orders || []).map((o) => o.slug));
  const date = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <main className="band"><div className="wrap">
      <div className="an-head"><h1>My account</h1>
        <form method="post" action="/api/auth/logout"><button className="btn tiny ghost">Sign out</button></form></div>
      <p className="small">Signed in as {email}</p>
      {searchParams.billing && <p className="note">{searchParams.billing}</p>}

      <h2>What you&apos;ve bought</h2>
      {!(orders || []).length && <p className="small">Nothing yet. Bought with a different email? Sign in with that one.</p>}
      {(orders || []).map((o) => (
        <div key={o.session_id} className="card" style={{ margin: "10px 0" }}>
          <b>{names.get(o.slug)}</b> · {o.plan === "none" ? "AI receptionist" : o.plan === "bundle" ? "AI receptionist + free website" : `Website (${o.plan === "monthly" ? "monthly" : "one-time"})`}{o.plan !== "none" && o.plan !== "bundle" && o.receptionist ? " + AI receptionist" : ""} · {date(o.created_at)}{o.status !== "active" ? ` · ${o.status}` : ""}
          <div className="ob-row" style={{ marginTop: 10 }}>
            <a className="btn" href={`/welcome?session_id=${encodeURIComponent(o.session_id)}`}>Setup</a>
            {o.plan !== "none" && <a className="btn ghost" href={`/s/${o.slug}`}>My website</a>}
            {o.receptionist && <a className="btn ghost" href={`/app?s=${encodeURIComponent(o.session_id)}`}>Open the app</a>}
            {o.receptionist && <a className="btn ghost" href={`/my-receptionist?session_id=${encodeURIComponent(o.session_id)}`}>Receptionist settings</a>}
          </div>
        </div>
      ))}

      {(orders || []).some((o) => o.receptionist) && (
        <div className="card" style={{ margin: "16px 0" }}>
          <b>Get the app on your phone</b>
          <p className="small">Calls, bookings, orders and payments from your receptionist. Works on iPhone and Android.</p>
          <a className="btn" href="/get-app">Get the app</a>
        </div>
      )}
      {((orders || []).length > 0 || customers.length > 0) && (
        <div className="card" style={{ margin: "16px 0" }}>
          <b>Billing and plans</b>
          <p className="small">Change your card, download receipts, switch plans or cancel. Opens our secure billing page (Stripe).</p>
          <form method="post" action="/api/billing-portal"><button className="btn">Manage billing</button></form>
        </div>
      )}

      <h2 style={{ marginTop: 36 }}>Saved designs</h2>
      {!(saved || []).filter((s) => !bought.has(s.slug)).length && <p className="small">Designs you save show up here so you can come back and decide later.</p>}
      {(saved || []).filter((s) => !bought.has(s.slug)).map((s) => (
        <div key={s.slug} className="card" style={{ margin: "10px 0" }}>
          <b>{names.get(s.slug)}</b> · saved {date(s.created_at)}
          <div className="ob-row" style={{ marginTop: 10 }}><a className="btn" href={`/p/${s.slug}`}>See designs and pricing</a></div>
        </div>
      ))}
      <h2 style={{ marginTop: 36 }}>Password</h2>
      <SetPassword />
    </div></main>
  );
}
