import { redirect } from "next/navigation";
import { myShops } from "@/lib/owner";
import { ownerData, RANGES, type Range, type Outcome, type OwnerData } from "@/lib/ownerData";
import { ordersOn } from "@/lib/receptionist";
import { localParts } from "@/lib/tz";
import { OrderButtons, OrderSettings, InstallNudge, HourChart, PauseButton } from "@/components/app/AppBits";
import LockedTab from "@/components/app/LockedTab";
import { ADDONS, addonsFor, isAddon, quietCallers, type AddonId } from "@/lib/addons";
import ReceptionistSetup, { type SetupSection } from "@/components/ReceptionistSetup";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your receptionist", robots: { index: false } };

type View = "dashboard" | "calls" | "bookings" | "analytics" | "orders" | "payments" | SetupSection | AddonId;
const SETTINGS: Record<SetupSection, [string, string, string]> = {
  voice: ["✎", "Greeting & voice", "How your receptionist sounds and what it says."],
  hours: ["⏲", "Hours & services", "When you're open, and what you offer with prices and times."],
  team: ["☺", "Team", "How people book, and who they can book with."],
  transfers: ["⇄", "Transfers", "When a caller wants a real person, and where your call alerts go."],
  calendar: ["▣", "Calendar", "Where bookings go, so phone and online bookings never double up."],
};
const money = (c: number) => "$" + (c / 100).toFixed(2).replace(/\.00$/, "");
const phone = (n?: string | null) => { const d = (n || "").replace(/\D/g, "").slice(-10); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : n ? "Blocked number" : "Unknown"; };
const PILL: Record<Outcome, [string, string]> = { booked: ["Booked ✓", "p-book"], answered: ["Answered", "p-ans"], desk: ["Sent to desk", "p-tr"], hungup: ["Hung up", "p-vm"] };

// The owner app (installable on iPhone and Android), in the dashboard design: real calls, bookings, orders and payments.
export default async function OwnerApp(props: { searchParams: Promise<{ s?: string; pay?: string; view?: string; range?: string }> }) {
  const searchParams = await props.searchParams;
  const { email, shops } = await myShops();
  if (!email) redirect("/login?next=/app");
  if (!shops.length) return (
    <main className="ow ow-solo"><InstallNudge /><div className="ow-emptyall"><h1>Your receptionist app</h1>
      <p>Nothing here yet for {email}. Once you have an AI receptionist, your calls, bookings, orders and payments show up here.</p>
      <p>Bought with a different email? <a href="/account">Switch accounts</a>.</p><a className="oa-btn" href="/start?plan=receptionist">Get a receptionist</a></div></main>
  );
  const shop = shops.find((x) => x.session === searchParams.s) || shops[0];
  const s = shop.session;
  const range = (Object.keys(RANGES).includes(searchParams.range || "") ? searchParams.range : "month") as Range;
  const d = await ownerData(s, range, shop.tier);
  const orders = ordersOn(d.c);
  const view = (["calls", "bookings", "analytics", "payments", ...Object.keys(SETTINGS), ...Object.keys(ADDONS), ...(orders ? ["orders"] : [])].includes(searchParams.view || "") ? searchParams.view : "dashboard") as View;
  const q = (v: View, extra = "") => `/app?s=${encodeURIComponent(s)}${v === "dashboard" ? "" : `&view=${v}`}${range !== "month" ? `&range=${range}` : ""}${extra}`;
  const [addons, quiet] = await Promise.all([addonsFor(s), view === "winback" ? quietCallers(s) : null]);
  const paused = d.rec?.status === "paused";
  const newOrders = d.orders.filter((o) => o.status === "new").length;
  const hour = parseInt(localParts(new Date(), d.tz).time.slice(0, 2), 10);
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const fmtDay = (x: Date) => x.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: d.tz });
  const span = `${fmtDay(d.from)} – ${fmtDay(new Date(+d.to - 1))}, ${d.to.getFullYear()}`;
  const when = (iso: string, opt: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" }) => new Date(iso).toLocaleString("en-US", { timeZone: d.tz, ...opt });
  const nav = (v: View, icon: string, label: string, badge?: number) => <a key={v} href={q(v)} className={view === v ? "on" : ""}><span className="ic" aria-hidden="true">{icon}</span>{label}{badge ? <em>{badge}</em> : null}</a>;

  return (
    <div className={`ow ow-glass ${["orders", "payments"].includes(view) || view in SETTINGS ? "ow-paper" : ""}`}>
      <input type="checkbox" id="ow-menu" className="ow-menu" aria-hidden="true" />
      <aside className="ow-side" aria-label="App menu">
        <a className="ow-lg" href={q("dashboard")}>Populace <i>Atelier</i></a>
        <div className="ow-gr">MAIN</div>
        {nav("dashboard", "▦", "Dashboard")}
        {nav("calls", "☏", "Call log")}
        {nav("bookings", "◷", "Bookings")}
        {orders && nav("orders", "▤", "Orders", newOrders)}
        {nav("analytics", "▥", "Analytics")}
        {nav("payments", "$", "Payments")}
        <div className="ow-gr">YOUR RECEPTIONIST</div>
        {(Object.keys(SETTINGS) as SetupSection[]).map((k) => nav(k, SETTINGS[k][0], SETTINGS[k][1]))}
        <div className="ow-gr">GROW YOUR SHOP</div>
        {(Object.keys(ADDONS) as AddonId[]).map((k) => <a key={k} href={q(k)} className={view === k ? "on" : ""}><span className="ic" aria-hidden="true">{ADDONS[k].icon}</span>{ADDONS[k].name}{addons[k] === "active" ? null : <span className="ow-lk" role="img" aria-label="Locked">🔒</span>}</a>)}
        <div className="ow-gr">ACCOUNT</div>
        {shop.website && <a href={`/s/${shop.slug}`} target="_blank" rel="noopener"><span className="ic" aria-hidden="true">◎</span>Website</a>}
        <a href="/account"><span className="ic" aria-hidden="true">⊞</span>Billing</a>
        <a href="/#faq"><span className="ic" aria-hidden="true">?</span>Help</a>
      </aside>
      <label htmlFor="ow-menu" className="ow-scrim" aria-hidden="true" />

      <div className="ow-main">
        <header className="ow-top">
          <label htmlFor="ow-menu" className="ow-burger" aria-label="Menu"><span /><span /><span /></label>
          <span className="ow-toplg">Populace <i>Atelier</i></span>
          <div className="ow-tops">
            {d.rec?.phone_number && <a className="ow-tbtn" href={`tel:${d.rec.phone_number}`} aria-label="Test my receptionist">🎧 <span className="ow-hide">Test my receptionist</span></a>}
            {d.rec?.phone_number && <PauseButton s={s} paused={paused} />}
            <a className="ow-av" href="/account" title={email}>{shop.name.trim()[0]?.toUpperCase() || "P"}</a>
          </div>
        </header>
        <main className="ow-panel">
          <div className="ow-head">
            <div><h1>{view === "dashboard" ? `${hello}, ${shop.name}` : view === "calls" ? "Call log" : view === "bookings" ? "Bookings" : view === "orders" ? "Phone orders" : view === "analytics" ? "Analytics" : view === "payments" ? "Payments" : isAddon(view) ? ADDONS[view].name : SETTINGS[view][1]}</h1>
              <p className="ow-mut">{view in SETTINGS ? SETTINGS[view as SetupSection][2] : isAddon(view) ? (addons[view] === "active" ? "On" : "Not on your plan yet") : span}</p></div>
            {!(view in SETTINGS) && !isAddon(view) && <div className="ow-sels">
              {shops.length > 1 && <details className="ow-dd"><summary className="ow-sel">📍 {shop.name} ▾</summary><div>{shops.map((x) => <a key={x.session} href={`/app?s=${encodeURIComponent(x.session)}${view !== "dashboard" ? `&view=${view}` : ""}`} className={x.session === s ? "on" : ""}>{x.name}</a>)}</div></details>}
              <details className="ow-dd"><summary className="ow-sel">📅 {RANGES[range]} ▾</summary><div>{(Object.keys(RANGES) as Range[]).map((r) => <a key={r} href={`/app?s=${encodeURIComponent(s)}${view !== "dashboard" ? `&view=${view}` : ""}${r !== "month" ? `&range=${r}` : ""}`} className={r === range ? "on" : ""}>{RANGES[r]}</a>)}</div></details>
            </div>}
          </div>

          {view === "dashboard" && <Dashboard d={d} s={s} q={q} when={when} paused={paused} addons={addons} />}
          {view === "calls" && <CallTable rows={d.rows.slice(0, 200)} when={(i) => when(i, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} title={`${d.rows.length} call${d.rows.length === 1 ? "" : "s"}`} />}
          {view === "bookings" && <Bookings d={d} when={when} />}
          {view === "analytics" && <Analytics d={d} />}
          {view === "orders" && <Orders d={d} s={s} />}
          {view === "payments" && <Payments d={d} s={s} pay={searchParams.pay} />}
          {view in SETTINGS && <div className="ow-card ow-setup"><ReceptionistSetup key={view} session={s} mode="section" section={view as SetupSection} /></div>}
          {isAddon(view) && <LockedTab key={view} s={s} id={view} a={ADDONS[view]} status={addons[view]} quiet={quiet} />}
          <InstallNudge />
          <p className="ow-foot">Signed in as {email} · <a href="/account">Account and billing</a> · <a href="/get-app">Get the app</a></p>
        </main>
        <nav className="og-dock" aria-label="Quick menu">
          {([["dashboard", "Overview"], ["calls", "Calls"], orders ? ["orders", "Orders"] : ["bookings", "Bookings"], ["analytics", "Analytics"]] as [View, string][]).map(([v, l]) => <a key={v} href={q(v)} className={view === v ? "on" : ""} aria-current={view === v ? "page" : undefined}>{l}</a>)}
        </nav>
      </div>
    </div>
  );
}

function Delta({ now, prev, bad = false, unit = "" }: { now: number; prev: number; bad?: boolean; unit?: string }) {
  if (!prev && !now) return <span className="ow-flat">No change</span>;
  if (!prev) return <span className={bad ? "ow-dn" : "ow-up"}>New this period</span>;
  const diff = now - prev, pct = Math.round((diff / prev) * 100);
  if (!diff) return <span className="ow-flat">Same as before</span>;
  const good = bad ? diff < 0 : diff > 0;
  return <span className={good ? "ow-up" : "ow-dn"}>{diff > 0 ? "↑" : "↓"} {unit === "calls" ? `${Math.abs(diff)} call${Math.abs(diff) === 1 ? "" : "s"}` : `${Math.abs(pct)}%`} vs before</span>;
}

function Dashboard({ d, s, q, when, paused, addons }: { d: OwnerData; s: string; addons: Awaited<ReturnType<typeof addonsFor>>; q: (v: View, extra?: string) => string; when: (i: string, o?: Intl.DateTimeFormatOptions) => string; paused: boolean }) {
  const used = d.rec?.minutes_included ? Math.min(100, Math.round((d.minutesUsed / d.rec.minutes_included) * 100)) : 0;
  const voice = (d.c.voiceLabel || "").split(/[\s(]/)[0] || "Your receptionist";
  const liveFor = d.liveAt ? Math.max(0, Math.round((Date.now() - +new Date(d.liveAt)) / 1000)) : 0;
  const total = d.rows.length || 1;
  const parts: [Outcome, string, string][] = [["booked", "Booked", "#1F9D55"], ["answered", "Question answered", "#D4AE62"], ["desk", "Sent to your desk", "#5B83D0"], ["hungup", "Hung up / voicemail", "#B9B0A0"]];
  let off = 0;
  const times = Math.round(d.kpi.money.now / Math.max(1, d.planPrice));
  const mins = d.rec?.minutes_included || 0;
  const turn = 0.75; // the gauge covers three quarters of a circle
  const locked = (Object.keys(ADDONS) as AddonId[]).find((k) => !ADDONS[k].soon && !addons[k]);
  return (<>
    <div className="og">
      <section className="ow-card og-gauge" aria-label="Minutes this month">
        <div className="og-h"><b className="ow-t">Minutes this month</b><span className="ow-mut">{mins ? `${mins.toLocaleString()} in your plan` : ""}</span></div>
        <div className="og-dial">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <defs><linearGradient id="ogg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#8A5F12" /><stop offset=".55" stopColor="#D4AE62" /><stop offset="1" stopColor="#FBE7B2" /></linearGradient></defs>
            <circle cx="100" cy="100" r="84" pathLength="100" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${100 * turn} 100`} transform="rotate(135 100 100)" />
            {used > 0 && <circle className="og-arc" cx="100" cy="100" r="84" pathLength="100" fill="none" stroke="url(#ogg)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${used * turn} 100`} transform="rotate(135 100 100)" />}
            <g transform={`rotate(${135 + used * turn * 3.6} 100 100)`}><circle cx="184" cy="100" r="9" fill="#FFF8E8" stroke="#8A5F12" strokeWidth="4" /></g>
          </svg>
          <div><b>{used}<small>%</small></b><span>{d.minutesUsed.toLocaleString()} used</span><em>{!mins ? "No plan yet" : d.minutesUsed > mins ? `${(d.minutesUsed - mins).toLocaleString()} over, billed at 21¢` : `${(mins - d.minutesUsed).toLocaleString()} left`}</em></div>
        </div>
        <div className="og-links">
          <a href={q("calls")} className="on"><span aria-hidden="true">☏</span>Calls</a>
          <a href={q("bookings")}><span aria-hidden="true">◷</span>Bookings</a>
          <a href={q("voice")}><span aria-hidden="true">✎</span>Greeting</a>
        </div>
      </section>

      <section className={`ow-card og-now ${paused ? "off" : ""}`}>
        <div className="og-face"><div className="ow-orb" aria-hidden="true"><span /><span /><i /></div><small>{paused ? "PAUSED" : d.liveAt ? "ON A CALL" : "READY"}</small></div>
        <div className="og-nowt">
          <p className="ow-l1">{paused ? `${voice} is paused` : `${voice} is answering your calls`}</p>
          <p className="ow-l2">{paused ? "Calls go straight to your shop line." : d.liveAt ? `On a call now · ${Math.floor(liveFor / 60)}:${String(liveFor % 60).padStart(2, "0")}` : d.last ? `Last call ${when(d.last, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "Waiting for its first call"}</p>
          {d.rec?.phone_number && <a className="og-call" href={`tel:${d.rec.phone_number}`}><i aria-hidden="true">☏</i>Call it to test</a>}
        </div>
      </section>

      <section className={`ow-card og-tile ${paused ? "" : "green"}`}>
        <div className="og-h"><b className="ow-t">{paused ? "Paused" : "Live"}</b>{d.rec?.phone_number && <PauseButton s={s} paused={paused} asSwitch />}</div>
        <b className="og-n">{d.kpi.calls.now}</b><span className="og-s">calls answered</span><Delta {...d.kpi.calls} />
      </section>

      <a className="ow-card og-tile og-a" href={q("bookings")}>
        <div className="og-h"><b className="ow-t">Bookings</b><span className="og-ic" aria-hidden="true">◷</span></div>
        <b className="og-n">{d.kpi.bookings.now}</b><span className="og-s">booked for you</span><Delta {...d.kpi.bookings} />
      </a>

      <section className="ow-card og-money">
        <span className="og-coin" aria-hidden="true">$</span>
        <div><b className="og-n">${d.kpi.money.now.toLocaleString()}</b><span className="og-s">Money booked</span></div>
        {d.planPrice && d.kpi.money.now >= d.planPrice ? <span className="ow-up">≈ {times}× your plan</span> : <Delta {...d.kpi.money} />}
      </section>

      <section className="ow-card og-mini"><b className="og-n">{d.kpi.after.now}</b><span className="og-s">After-hours caught</span><Delta {...d.kpi.after} /></section>
      <section className="ow-card og-mini"><b className="og-n">{d.kpi.desk.now}</b><span className="og-s">Sent to your desk</span><Delta {...d.kpi.desk} bad unit="calls" /></section>
      {locked && <a className="ow-card og-mini og-lock" href={q(locked)}><span className="og-h"><b>🔒 {ADDONS[locked].name}</b></span><span className="og-s">{ADDONS[locked].price}</span><span className="og-go">See what it does →</span></a>}
    </div>

    <div className="ow-charts">
      <HourChart today={d.hoursToday} week={d.hoursWeek} open={parseInt(d.c.openTime, 10) || 9} close={parseInt(d.c.closeTime, 10) || 18} />
      <div className="ow-card">
        <b className="ow-t">How calls ended</b>
        {d.rows.length ? <div className="ow-donut">
          <svg viewBox="0 0 42 42" role="img" aria-label={parts.map(([k, l]) => `${l} ${Math.round((d.ended[k] / total) * 100)}%`).join(", ")}>
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="#F3EFEA" strokeWidth="6" />
            {parts.map(([k, , col]) => { const pct = (d.ended[k] / total) * 100; const el = pct ? <circle key={k} cx="21" cy="21" r="15.9" fill="none" stroke={col} strokeWidth="6" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-off} /> : null; off += pct; return el; })}
          </svg>
          <div className="ow-legend">{parts.map(([k, l, col]) => <span key={k}><b style={{ color: col }} aria-hidden="true">●</b> {l} <b>{Math.round((d.ended[k] / total) * 100)}%</b></span>)}</div>
        </div> : <p className="ow-empty">Once calls come in, you&apos;ll see how many were booked, answered, or sent to you.</p>}
        {d.happy !== null && <div className={`ow-mood ${d.happy < 70 ? "meh" : ""}`}>{d.happy >= 85 ? "😊 Callers mostly happy" : d.happy >= 70 ? "🙂 Callers mostly fine" : "😐 Some callers unhappy"} · {d.happy}% positive or neutral</div>}
      </div>
    </div>

    <CallTable rows={d.rows.slice(0, 6)} when={(i) => when(i)} title="Recent calls" more={d.rows.length > 6 ? q("calls") : undefined} />
  </>);
}

function CallTable({ rows, when, title, more }: { rows: OwnerData["rows"]; when: (iso: string) => string; title: string; more?: string }) {
  return (
    <div className="ow-card ow-table">
      <div className="ow-th"><b className="ow-t">{title}</b>{more && <a href={more} className="ow-mut">See all</a>}</div>
      {rows.length ? <>
        <div className="ow-tr ow-thead" aria-hidden="true"><span>TIME</span><span>CALLER</span><span>WHAT HAPPENED</span><span>RESULT</span><span /></div>
        {rows.map((r) => (
          <div className="ow-tr" key={r.call_id}>
            <span className="ow-time">{when(r.started_at!)}<small>{Math.max(1, Math.round((r.seconds || 0) / 60))} min</small></span>
            <span><b>{r.name || (r.from_number ? "New caller" : "Unknown")}</b><br /><span className="ow-mut">{r.from_number ? <a href={`tel:${r.from_number}`}>{phone(r.from_number)}</a> : "Blocked number"}</span></span>
            <span className="ow-what">{r.summary || (r.outcome === "hungup" ? "Hung up before saying much." : "No summary for this call.")}</span>
            <span><span className={`ow-pill ${PILL[r.outcome][1]}`}>{PILL[r.outcome][0]}</span></span>
            <span>{r.recording_url ? <a className="ow-play" href={r.recording_url} target="_blank" rel="noopener noreferrer" aria-label="Play recording">▶</a> : null}</span>
          </div>))}
      </> : <p className="ow-empty">No calls in this period yet.</p>}
    </div>
  );
}

function Bookings({ d, when }: { d: OwnerData; when: (i: string, o?: Intl.DateTimeFormatOptions) => string }) {
  const long: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  return (<>
    <div className="ow-card ow-table">
      <div className="ow-th"><b className="ow-t">Coming up</b><span className="ow-mut">{d.upcoming.length} booked</span></div>
      {d.upcoming.length ? d.upcoming.map((b, i) => <div className="ow-tr ow-tr4" key={i}><span className="ow-time">{when(b.start_at, long)}</span><span><b>{b.customer_name || "Customer"}</b><br /><span className="ow-mut">{phone(b.phone)}</span></span><span>{b.service || "Appointment"}{b.staff ? ` · with ${b.staff}` : ""}</span><span><span className={`ow-pill ${b.source === "web" ? "p-tr" : "p-book"}`}>{b.source === "web" ? "Online" : "By phone"}</span></span></div>)
        : <p className="ow-empty">No upcoming bookings yet.</p>}
    </div>
    <div className="ow-card ow-table">
      <div className="ow-th"><b className="ow-t">Booked in this period</b><span className="ow-mut">{d.bookings.length}</span></div>
      {d.bookings.length ? d.bookings.slice(0, 100).map((b, i) => <div className="ow-tr ow-tr4" key={i}><span className="ow-time">{when(b.start_at, long)}</span><span><b>{b.customer_name || "Customer"}</b></span><span>{b.service || "Appointment"}{b.staff ? ` · ${b.staff}` : ""}<br /><span className="ow-mut">Booked {when(b.created_at, { month: "short", day: "numeric" })}</span></span><span><span className={`ow-pill ${b.source === "web" ? "p-tr" : "p-book"}`}>{b.source === "web" ? "Online" : "By phone"}</span></span></div>)
        : <p className="ow-empty">Nothing booked in this period.</p>}
    </div>
  </>);
}

function Analytics({ d }: { d: OwnerData }) {
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], dmax = Math.max(1, ...d.days), smax = Math.max(1, ...d.topServices.map((x) => x[1]));
  const after = d.rows.filter((r) => d.afterHours(r.started_at!)).length;
  return (<>
    <div className="ow-kpis">
      <div className="ow-card ow-kpi"><div className="lab">Average call</div><b>{Math.floor(d.avgSec / 60)}:{String(d.avgSec % 60).padStart(2, "0")}</b><span className="ow-flat">minutes</span></div>
      <div className="ow-card ow-kpi"><div className="lab">After hours</div><b>{d.rows.length ? Math.round((after / d.rows.length) * 100) : 0}%</b><span className="ow-flat">of calls came when you were closed</span></div>
      <div className="ow-card ow-kpi"><div className="lab">Booking rate</div><b>{d.rows.length ? Math.round((d.ended.booked / d.rows.length) * 100) : 0}%</b><span className="ow-flat">of calls ended in a booking</span></div>
      <div className="ow-card ow-kpi"><div className="lab">Staff time saved</div><b>{Math.round((d.rows.length * 4) / 6) / 10} hrs</b><span className="ow-flat">about 4 minutes per call</span></div>
      <div className="ow-card ow-kpi gold"><div className="lab">Minutes used</div><b>{d.minutesUsed.toLocaleString()}</b><span className="ow-flat">of {d.rec?.minutes_included?.toLocaleString() || "your plan"} this month</span></div>
    </div>
    <div className="ow-charts">
      <HourChart today={d.hoursToday} week={d.hoursWeek} open={parseInt(d.c.openTime, 10) || 9} close={parseInt(d.c.closeTime, 10) || 18} />
      <div className="ow-card"><b className="ow-t">Calls by day</b>
        <div className="ow-days" role="img" aria-label={wd.map((w, i) => `${w} ${d.days[i]}`).join(", ")}>{wd.map((w, i) => <div key={w}><i style={{ height: `${Math.round((d.days[i] / dmax) * 100)}%` }} /><span>{w}</span><b>{d.days[i]}</b></div>)}</div>
      </div>
    </div>
    <div className="ow-card"><b className="ow-t">Most booked</b>
      {d.topServices.length ? <div className="ow-hbars">{d.topServices.map(([n, c]) => <div key={n}><span>{n}</span><i style={{ width: `${Math.round((c / smax) * 100)}%` }} /><b>{c}</b></div>)}</div> : <p className="ow-empty">Bookings in this period will show here.</p>}
    </div>
  </>);
}

function Orders({ d, s }: { d: OwnerData; s: string }) {
  return (
    <div className="ow-card">
      {d.orders.length ? <ul className="oa-orders ow-orders">{d.orders.map((o) => (
        <li key={o.id} className={`s-${o.status}`}>
          <div className="oa-oh"><b>{o.customer_name}</b><span>{o.kind === "catering" ? "Catering · " : ""}{o.pickup || "ASAP"}</span></div>
          <ul>{(o.items || []).map((it, k) => <li key={k}>{it.qty} × {it.name}{it.notes ? <em> ({it.notes})</em> : null}{it.price ? <span>{money(it.price * it.qty)}</span> : null}</li>)}</ul>
          {o.details && <p className="oa-od">{o.details}</p>}
          <p className="oa-od"><a href={`tel:${o.phone}`}>{phone(o.phone)}</a> · {o.total_cents !== null ? money(o.total_cents) + " + tax" : "total to confirm"} · {o.pay_status === "paid" ? "Paid online" : o.pay_method === "online" ? (o.pay_status === "link_sent" ? "Pay link sent" : "Wants to pay online") : o.pay_method === "person" ? "Wants to talk about paying" : "Pays at pickup"}</p>
          <OrderButtons s={s} id={o.id} status={o.status} />
        </li>))}</ul> : <p className="ow-empty">Orders your receptionist takes show up here, and you get a text or email for each one.</p>}
    </div>
  );
}

function Payments({ d, s, pay }: { d: OwnerData; s: string; pay?: string }) {
  const connected = !!(d.rec?.stripe_account && d.rec?.stripe_ready);
  return (<>
    {pay === "connected" && <p className="ow-note ok">Stripe connected. Your receptionist can now text secure payment links.</p>}
    {pay === "pending" && <p className="ow-note">Stripe still needs a few details before you can take payments. Press Continue below to finish.</p>}
    {pay === "error" && <p className="ow-note">Couldn&apos;t open Stripe just now. Try again in a minute.</p>}
    <div className="ow-card ow-paycard">
      {connected ? <><b className="ow-t">Stripe connected</b><p>When a caller wants to pay, leave a deposit, buy a gift card or save a card on file, your receptionist asks how they&apos;d like to pay. If they choose online, it texts a secure link and the money goes straight to your Stripe account.</p></>
        : <><b className="ow-t">Take payments by text link</b><p>Connect your own Stripe account (free to set up) and your receptionist can text callers a secure link to pay, leave a deposit, buy a gift card or save a card on file. It never takes card numbers over the phone. Money goes straight to you.</p>
          <a className="oa-btn" href={`/api/connect?s=${encodeURIComponent(s)}`}>{d.rec?.stripe_account ? "Continue Stripe setup" : "Connect Stripe"}</a></>}
      <p className="ow-mut ow-small">Callers always choose: a text link, paying in person, or talking to someone on your team.</p>
    </div>
    {d.links.length > 0 && <div className="ow-card ow-table"><div className="ow-th"><b className="ow-t">Payment links</b></div>
      {d.links.map((l, i) => <div className="ow-tr ow-tr4" key={i}><span className="ow-time">{new Date(l.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: d.tz })}</span><span><b>{l.customer_name}</b></span><span>{l.purpose === "card_on_file" ? "Card on file" : `${l.purpose.replace("_", " ")} · ${money(l.amount_cents || 0)}`}</span><span><span className={`ow-pill ${l.status === "paid" || l.status === "saved" ? "p-book" : l.status === "failed" ? "p-vm" : "p-ans"}`}>{l.status === "paid" ? "Paid" : l.status === "saved" ? "Saved" : l.status === "failed" ? "Not sent" : "Link sent"}</span></span></div>)}
    </div>}
    <div className="ow-card"><b className="ow-t">Orders and payment settings</b>
      <OrderSettings s={s} init={{ takeOrders: d.c.takeOrders, catering: d.c.catering, cateringNotice: d.c.cateringNotice, cardOnFile: d.c.cardOnFile, isOrders: d.c.bookingType === "orders", books: d.c.bookingType === "appointments" || d.c.bookingType === "reservations", pay: connected }} />
    </div>
  </>);
}
