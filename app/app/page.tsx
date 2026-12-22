import { redirect } from "next/navigation";
import { supabase } from "@/lib/data";
import { myShops } from "@/lib/owner";
import { withDefaults, ordersOn, type RecConfig } from "@/lib/receptionist";
import { localParts, toMin } from "@/lib/tz";
import { OrderButtons, OrderSettings, InstallNudge } from "@/components/app/AppBits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your receptionist", robots: { index: false } };

type Call = { started_at: string | null; seconds: number | null; summary: string | null };
type Booking = { service: string | null; source: string | null; status: string | null; customer_name: string | null; staff: string | null; start_at: string; created_at: string };
type Order = { id: string; kind: string; customer_name: string; phone: string; items: { name: string; qty: number; notes?: string; price: number | null }[]; total_cents: number | null; pickup: string; details: string; pay_method: string; pay_status: string; status: string; created_at: string };
type Link = { purpose: string; amount_cents: number | null; customer_name: string; status: string; created_at: string };

const money = (c: number) => "$" + (c / 100).toFixed(2).replace(/\.00$/, "");

// The owner app (installable on iPhone and Android): today, results, calls, orders, payments.
export default async function OwnerApp(props: { searchParams: Promise<{ s?: string; pay?: string }> }) {
  const searchParams = await props.searchParams;
  const { email, shops } = await myShops();
  if (!email) redirect("/login?next=/app");
  if (!shops.length) return (
    <main className="oa"><InstallNudge /><div className="oa-empty"><h1>Your receptionist app</h1>
      <p>Nothing here yet for {email}. Once you have an AI receptionist, your calls, bookings, orders and payments show up here.</p>
      <p>Bought with a different email? <a href="/account">Switch accounts</a>.</p><a className="oa-btn" href="/start?plan=receptionist">Get a receptionist</a></div></main>
  );
  const shop = shops.find((x) => x.session === searchParams.s) || shops[0];
  const s = shop.session;
  const db = supabase()!;
  const { data: rec } = await db.from("receptionists").select("config,minutes_included,phone_number,status,stripe_account,stripe_ready").eq("session_id", s).maybeSingle();
  const c = withDefaults((rec?.config || {}) as RecConfig);
  const tz = c.timezone || "America/Chicago";
  const monthStart = new Date();monthStart.setDate(1);monthStart.setHours(0, 0, 0, 0);
  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ data: calls }, { data: books }, { data: upcoming }, { data: orders }, { data: links }] = await Promise.all([
    db.from("calls").select("started_at,seconds,summary").eq("session_id", s).gte("started_at", since30 < monthStart.toISOString() ? since30 : monthStart.toISOString()).order("started_at", { ascending: false }).limit(5000),
    db.from("bookings").select("service,source,status,customer_name,staff,start_at,created_at").eq("session_id", s).gte("created_at", monthStart.toISOString()).neq("status", "cancelled").limit(5000),
    db.from("bookings").select("service,source,status,customer_name,staff,start_at,created_at").eq("session_id", s).gte("start_at", new Date().toISOString()).eq("status", "booked").order("start_at").limit(8),
    db.from("phone_orders").select("*").eq("session_id", s).order("created_at", { ascending: false }).limit(25),
    db.from("pay_links").select("purpose,amount_cents,customer_name,status,created_at").eq("session_id", s).order("created_at", { ascending: false }).limit(10),
  ]);
  const cl = (calls || []) as Call[], bk = (books || []) as Booking[], up = (upcoming || []) as Booking[], od = (orders || []) as Order[], pl = (links || []) as Link[];
  const thisMonth = cl.filter((x) => x.started_at && new Date(x.started_at) >= monthStart);
  const after = thisMonth.filter((x) => { const p = localParts(new Date(x.started_at!), tz), m = toMin(p.time); return !c.openDays.includes(p.weekday) || m < toMin(c.openTime) || m >= toMin(c.closeTime); }).length;
  const price = (svc: string | null) => { const hit = c.services.find((x) => svc && (x.name.toLowerCase() === svc.toLowerCase() || svc.toLowerCase().includes(x.name.toLowerCase()))); const n = parseFloat((hit?.price || "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0; };
  const bookValue = Math.round(bk.reduce((n, b) => n + price(b.service), 0));
  const ordersMonth = od.filter((o) => new Date(o.created_at) >= monthStart && o.status !== "cancelled");
  const orderValue = ordersMonth.reduce((n, o) => n + (o.total_cents || 0), 0);
  const minutes = Math.round(thisMonth.reduce((n, x) => n + (x.seconds || 0), 0) / 60);
  // Busiest hours: last 30 days of calls, by local hour.
  const hours = Array(24).fill(0) as number[];
  for (const x of cl) if (x.started_at && x.started_at >= since30) hours[parseInt(localParts(new Date(x.started_at), tz).time.slice(0, 2), 10)]++;
  const peak = Math.max(1, ...hours);
  const shown = hours.map((n, h) => ({ n, h })).filter((x) => x.h >= 6 && x.h <= 23);
  const hr = (h: number) => (h % 12 || 12) + (h < 12 ? "a" : "p");
  const when = (iso: string) => { const d = new Date(iso); return d.toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
  const pay = !!(rec?.stripe_account && rec?.stripe_ready);
  const openOrders = od.filter((o) => ["new", "accepted", "ready"].includes(o.status));
  const tile = (n: string | number, label: string, hot = false) => <div className={`oa-tile ${hot ? "hot" : ""}`}><b>{n}</b><span>{label}</span></div>;

  return (
    <main className="oa">
      <header className="oa-top">
        <div><p className="oa-k">YOUR AI RECEPTIONIST</p><h1>{shop.name}</h1>
          <p className="oa-sub">{rec?.status === "live" ? <><i className="oa-live" />Answering{rec.phone_number ? ` on ${rec.phone_number.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3")}` : ""}</> : "Setting up"}</p></div>
        {shops.length > 1 && <nav className="oa-switch" aria-label="Your businesses">{shops.map((x) => <a key={x.session} href={`/app?s=${encodeURIComponent(x.session)}`} className={x.session === s ? "on" : ""}>{x.name}</a>)}</nav>}
      </header>
      <InstallNudge />
      <nav className="oa-tabs" aria-label="Sections"><a href="#today">Today</a><a href="#results">Results</a><a href="#calls">Calls</a>{ordersOn(c) && <a href="#orders">Orders{openOrders.length ? ` (${openOrders.length})` : ""}</a>}<a href="#payments">Payments</a><a href={`/my-receptionist?session_id=${encodeURIComponent(s)}`}>Settings</a></nav>

      <section id="today" className="oa-sec">
        <h2>Coming up</h2>
        {up.length ? <ul className="oa-list">{up.map((b, i) => <li key={i}><b>{when(b.start_at)}</b><span>{b.customer_name || "Customer"}{b.service ? ` · ${b.service}` : ""}{b.staff ? ` · ${b.staff}` : ""}</span><em>{b.source === "web" ? "Online" : "Phone"}</em></li>)}</ul>
          : <p className="oa-none">No upcoming bookings yet.</p>}
      </section>

      <section id="results" className="oa-sec">
        <h2>This month</h2>
        <div className="oa-tiles">
          {tile(thisMonth.length, "calls answered")}
          {tile(after, "after-hours calls caught", after > 0)}
          {tile(bk.filter((b) => b.source !== "web").length, "booked by phone")}
          {tile(bk.filter((b) => b.source === "web").length, "booked online")}
          {bookValue > 0 && tile("$" + bookValue.toLocaleString(), "in bookings", true)}
          {ordersOn(c) && tile(ordersMonth.length, "phone orders")}
          {orderValue > 0 && tile(money(orderValue), "in phone orders", true)}
          {tile(Math.round((thisMonth.length * 4) / 6) / 10 + " hrs", "phone time saved")}
          {rec?.minutes_included ? tile(`${minutes}/${rec.minutes_included}`, "plan minutes used") : null}
        </div>
        <h3>Busiest call times <small>last 30 days</small></h3>
        <div className="oa-bars" role="img" aria-label="Calls by hour of day">
          {shown.map((x) => <div key={x.h} className="oa-bar"><i style={{ height: `${Math.round((x.n / peak) * 100)}%` }} title={`${x.n} calls`} /><span>{x.h % 3 === 0 ? hr(x.h) : ""}</span></div>)}
        </div>
        <p className="oa-foot">Booking value uses your listed prices. Time saved assumes about 4 minutes of staff time per call.</p>
      </section>

      <section id="calls" className="oa-sec">
        <h2>Recent calls</h2>
        {cl.length ? <ul className="oa-calls">{cl.slice(0, 15).map((x, i) => <li key={i}><div><b>{x.started_at ? when(x.started_at) : ""}</b><span>{Math.max(1, Math.round((x.seconds || 0) / 60))} min</span></div>{x.summary && <p>{x.summary}</p>}</li>)}</ul>
          : <p className="oa-none">Calls show up here as soon as your receptionist answers one.</p>}
      </section>

      {ordersOn(c) && <section id="orders" className="oa-sec">
        <h2>Phone orders</h2>
        {od.length ? <ul className="oa-orders">{od.map((o) => (
          <li key={o.id} className={`s-${o.status}`}>
            <div className="oa-oh"><b>{o.customer_name}</b><span>{o.kind === "catering" ? "Catering · " : ""}{o.pickup || "ASAP"}</span></div>
            <ul>{(o.items || []).map((it, k) => <li key={k}>{it.qty} × {it.name}{it.notes ? <em> ({it.notes})</em> : null}{it.price ? <span>{money(it.price * it.qty)}</span> : null}</li>)}</ul>
            {o.details && <p className="oa-od">{o.details}</p>}
            <p className="oa-od"><a href={`tel:${o.phone}`}>{o.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3")}</a> · {o.total_cents !== null ? money(o.total_cents) + " + tax" : "total to confirm"} · {o.pay_status === "paid" ? "Paid online" : o.pay_method === "online" ? (o.pay_status === "link_sent" ? "Pay link sent" : "Wants to pay online") : o.pay_method === "person" ? "Wants to talk about paying" : "Pays at pickup"}</p>
            <OrderButtons s={s} id={o.id} status={o.status} />
          </li>))}</ul> : <p className="oa-none">Orders your receptionist takes show up here, and you get a text or email for each one.</p>}
      </section>}

      <section id="payments" className="oa-sec">
        <h2>Payments</h2>
        {searchParams.pay === "connected" && <p className="oa-msg">Stripe connected. Your receptionist can now text secure payment links.</p>}
        {searchParams.pay === "pending" && <p className="oa-msg">Stripe still needs a few details before you can take payments. Tap Continue below to finish.</p>}
        {searchParams.pay === "error" && <p className="oa-msg">Couldn&apos;t open Stripe just now. Try again in a minute.</p>}
        <div className="oa-card">
          {pay ? <><b>Stripe connected</b><p>When a caller wants to pay, leave a deposit, buy a gift card or save a card on file, your receptionist asks how they&apos;d like to pay. If they choose online, it texts a secure link and the money goes straight to your Stripe account.</p></>
            : <><b>Take payments by text link</b><p>Connect your own Stripe account (free to set up) and your receptionist can text callers a secure link to pay, leave a deposit, buy a gift card or save a card on file. It never takes card numbers over the phone. Money goes straight to you.</p>
              <a className="oa-btn" href={`/api/connect?s=${encodeURIComponent(s)}`}>{rec?.stripe_account ? "Continue Stripe setup" : "Connect Stripe"}</a></>}
          <p className="oa-foot">Callers always choose: a text link, paying in person, or talking to someone on your team.</p>
        </div>
        {pl.length > 0 && <ul className="oa-list">{pl.map((l, i) => <li key={i}><b>{l.customer_name}</b><span>{l.purpose === "card_on_file" ? "Card on file" : `${l.purpose.replace("_", " ")} · ${money(l.amount_cents || 0)}`}</span><em className={l.status === "paid" || l.status === "saved" ? "ok" : ""}>{l.status === "paid" ? "Paid" : l.status === "saved" ? "Saved" : l.status === "failed" ? "Not sent" : "Link sent"}</em></li>)}</ul>}
        <h3>Orders and payment settings</h3>
        <OrderSettings s={s} init={{ takeOrders: c.takeOrders, catering: c.catering, cateringNotice: c.cateringNotice, cardOnFile: c.cardOnFile, isOrders: c.bookingType === "orders", books: c.bookingType === "appointments" || c.bookingType === "reservations", pay }} />
      </section>
      <p className="oa-foot oa-end">Signed in as {email} · <a href="/account">Account and billing</a></p>
    </main>
  );
}
