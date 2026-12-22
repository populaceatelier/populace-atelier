import Stripe from "stripe";
import Link from "next/link";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics · Populace Atelier", robots: { index: false } };

const money = (n: number) => "$" + Math.round(n).toLocaleString();
const RANGES = { "7": 7, "30": 30, "90": 90 } as const;

export default async function Analytics(props: { searchParams: Promise<{ range?: string }> }) {
  const searchParams = await props.searchParams;
  if (!(await isAdmin())) return <main className="band"><div className="wrap"><p>Please <Link href="/admin">sign in</Link> first.</p></div></main>;
  const days = RANGES[(searchParams.range || "30") as keyof typeof RANGES] || 30;
  const since = new Date(Date.now() - days * 86400000);
  const sinceSec = Math.floor(since.getTime() / 1000);
  const fixed = Number(process.env.FIXED_MONTHLY_COSTS || 150) * (days / 30);

  // Stripe: revenue, refunds, recurring revenue, failing payments
  let charges: Stripe.Charge[] = [], subs: Stripe.Subscription[] = [], stripeErr = "";
  const key = process.env.STRIPE_SECRET_KEY;
  if (key) {
    const stripe = new Stripe(key);
    try {
      for await (const c of stripe.charges.list({ created: { gte: sinceSec }, limit: 100 })) { charges.push(c); if (charges.length >= 2000) break; }
      for await (const s of stripe.subscriptions.list({ status: "all", limit: 100 })) { subs.push(s); if (subs.length >= 2000) break; }
    } catch (e) { stripeErr = e instanceof Error ? e.message : String(e); }
  }
  const paid = charges.filter((c) => c.paid && c.status === "succeeded");
  const revenue = paid.reduce((s, c) => s + (c.amount - c.amount_refunded) / 100, 0);
  const refunds = paid.reduce((s, c) => s + c.amount_refunded / 100, 0);
  const stripeFees = paid.reduce((s, c) => s + (c.amount * 0.029 + 30) / 100, 0);
  const monthlyOf = (s: Stripe.Subscription) => s.items.data.reduce((t, i) => {
    const p = i.price; const amt = ((p.unit_amount || 0) * (i.quantity || 1)) / 100;
    return t + (p.recurring?.interval === "year" ? amt / 12 : p.recurring?.interval === "month" ? amt : 0);
  }, 0);
  const active = subs.filter((s) => s.status === "active" || s.status === "trialing");
  const mrr = active.reduce((t, s) => t + monthlyOf(s), 0);
  const pastDue = subs.filter((s) => s.status === "past_due" || s.status === "unpaid");
  const cancelled = subs.filter((s) => s.status === "canceled" && (s.canceled_at || 0) >= sinceSec);
  const customers = new Set(active.map((s) => String(s.customer))).size;
  const newSales = paid.filter((c) => c.amount >= 19900).length;

  // Daily revenue for the chart
  const byDay = new Map<string, number>();
  for (let i = 0; i < days; i++) byDay.set(new Date(since.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10), 0);
  for (const c of paid) { const d = new Date(c.created * 1000).toISOString().slice(0, 10); if (byDay.has(d)) byDay.set(d, (byDay.get(d) || 0) + (c.amount - c.amount_refunded) / 100); }
  let run = 0;const points = Array.from(byDay.values()).map((v) => (run += v));

  // Supabase: funnel, receptionists, calls, bookings, problems
  const db = supabase();
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count || 0;
  const [found, sent, opened, bought, unsub, recs, calls, bookings, tickets] = db ? await Promise.all([
    count(db.from("businesses").select("slug", { count: "exact", head: true }).gte("created_at", since.toISOString())),
    count(db.from("businesses").select("slug", { count: "exact", head: true }).in("status", ["sent", "opened", "bought", "unsubscribed"]).gte("created_at", since.toISOString())),
    count(db.from("businesses").select("slug", { count: "exact", head: true }).in("status", ["opened", "bought"]).gte("created_at", since.toISOString())),
    count(db.from("businesses").select("slug", { count: "exact", head: true }).eq("status", "bought").gte("created_at", since.toISOString())),
    count(db.from("unsubscribes").select("email", { count: "exact", head: true }).gte("created_at", since.toISOString())),
    db.from("receptionists").select("session_id,status,minutes_included,warned_80_at,retell_agent_id,config").limit(5000).then((r) => r.data || []),
    db.from("calls").select("seconds,cost_cents,session_id").gte("started_at", since.toISOString()).limit(50000).then((r) => r.data || []),
    db.from("bookings").select("source,status").gte("created_at", since.toISOString()).limit(50000).then((r) => r.data || []),
    count(db.from("help_tickets").select("id", { count: "exact", head: true }).eq("status", "open")),
  ]) : [0, 0, 0, 0, 0, [], [], [], 0];
  const minutes = (calls as { seconds: number }[]).reduce((s, c) => s + (c.seconds || 0), 0) / 60;
  const callCost = (calls as { cost_cents: number | null; seconds: number }[]).reduce((s, c) => s + (c.cost_cents != null ? Number(c.cost_cents) / 100 : (c.seconds / 60) * 0.09), 0);
  const recList = recs as { status: string; minutes_included: number | null; warned_80_at: string | null; retell_agent_id: string | null; config: { shopName?: string } | null }[];
  const liveRecs = recList.filter((r) => r.retell_agent_id && r.status !== "paused").length;
  const waiting = recList.filter((r) => !r.retell_agent_id && r.minutes_included).length;
  const at80 = recList.filter((r) => r.warned_80_at && new Date(r.warned_80_at) >= new Date(new Date().toISOString().slice(0, 8) + "01")).length;
  const bk = bookings as { source: string | null; status: string }[];
  const webBookings = bk.filter((b) => b.source === "web").length, phoneBookings = bk.length - webBookings;
  const profit = revenue - stripeFees - callCost - fixed;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + "%" : "—");

  // Chart
  const W = 900, H = 220, max = Math.max(1, ...points);
  const path = points.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, points.length - 1)) * W},${H - (v / max) * (H - 20) - 10}`).join(" ");

  const Tile = ({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) => (
    <div className="an-tile"><span className="small">{label}</span><b style={warn ? { color: "#9C2F1F" } : undefined}>{value}</b>{sub && <span className="small">{sub}</span>}</div>
  );
  return (
    <main className="band"><div className="wrap">
      <div className="an-head">
        <div><p className="eyebrow">Admin</p><h1>Analytics</h1></div>
        <div className="an-range">{Object.keys(RANGES).map((r) => <Link key={r} href={`/admin/analytics?range=${r}`} className={String(days) === r ? "on" : ""}>{r}D</Link>)}<Link href="/admin">Customers →</Link></div>
      </div>
      {stripeErr && <p className="note">Stripe: {stripeErr}</p>}

      <div className="card an-chart">
        <div className="an-chart-top"><div><span className="small">Revenue, last {days} days</span><b className="an-big">{money(revenue)}</b></div><div style={{ textAlign: "right" }}><span className="small">Estimated profit</span><b className="an-big" style={{ color: profit >= 0 ? "#1F6B3A" : "#9C2F1F" }}>{money(profit)}</b></div></div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="220" aria-label={`Running revenue over the last ${days} days, ending at ${money(revenue)}`} preserveAspectRatio="none">
          <path d={`${path} L${W},${H} L0,${H} Z`} fill="#A9843C" opacity="0.12" />
          <path d={path} fill="none" stroke="#A9843C" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <h2 className="an-h">Money</h2>
      <div className="an-grid">
        <Tile label="Monthly recurring revenue" value={money(mrr)} sub="yearly plans counted per month" />
        <Tile label="Paying customers" value={String(customers)} />
        <Tile label="New sales" value={String(newSales)} sub={`last ${days} days`} />
        <Tile label="Refunds" value={money(refunds)} />
        <Tile label="Cancellations" value={String(cancelled.length)} />
        <Tile label="Failed payments" value={String(pastDue.length)} warn={pastDue.length > 0} sub="Stripe is retrying" />
      </div>

      <h2 className="an-h">Costs</h2>
      <div className="an-grid">
        <Tile label="Stripe fees (est.)" value={money(stripeFees)} />
        <Tile label="Receptionist calls" value={money(callCost)} sub={`${Math.round(minutes).toLocaleString()} minutes`} />
        <Tile label="Tools and hosting" value={money(fixed)} sub="set FIXED_MONTHLY_COSTS in Vercel" />
      </div>

      <h2 className="an-h">Proposals funnel</h2>
      <div className="an-funnel">
        {[["Businesses found", found], ["Emails sent", sent], ["Opened their page", opened], ["Bought", bought]].map(([l, v], i, arr) => (
          <div key={String(l)} className="an-step"><b>{Number(v).toLocaleString()}</b><span className="small">{l}</span>{i > 0 && <span className="an-rate">{pct(Number(v), Number(arr[i - 1][1]))}</span>}</div>
        ))}
        <div className="an-step"><b>{unsub}</b><span className="small">Unsubscribed</span></div>
      </div>

      <h2 className="an-h">Receptionists and bookings</h2>
      <div className="an-grid">
        <Tile label="Live receptionists" value={String(liveRecs)} />
        <Tile label="Waiting for you to create" value={String(waiting)} warn={waiting > 0} />
        <Tile label="Phone bookings" value={String(phoneBookings)} />
        <Tile label="Website bookings" value={String(webBookings)} />
      </div>

      <h2 className="an-h">Needs attention</h2>
      <ul className="ob-list">
        <li><span>Open help tickets</span><b style={tickets ? { color: "#9C2F1F" } : undefined}>{tickets}</b></li>
        <li><span>Shops past 80% of their minutes this month</span><b style={at80 ? { color: "#8A6A1F" } : undefined}>{at80}</b></li>
        <li><span>Failed payments</span><b style={pastDue.length ? { color: "#9C2F1F" } : undefined}>{pastDue.length}</b></li>
        <li><span>Receptionists waiting to be created</span><b>{waiting}</b></li>
      </ul>
      <p className="small" style={{ marginTop: 20 }}>Profit is an estimate: revenue minus Stripe fees, call costs and your fixed monthly tools. The proposals funnel fills in once the business finder and emails are running.</p>
    </div></main>
  );
}
