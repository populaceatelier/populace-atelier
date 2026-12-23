import { ADDONS, isAddon } from "@/lib/addons";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { buildPrompt, withDefaults, type RecConfig } from "@/lib/receptionist";
import { isTestSession } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Populace Atelier", robots: { index: false } };

type Rec = { session_id: string; slug: string; tier: string; billing: string; minutes_included: number; config: RecConfig; status: string; retell_agent_id: string | null; phone_number: string | null; google_email: string | null; google_broken_at: string | null; warned_80_at: string | null; updated_at: string };
const ET = { timeZone: "America/New_York" } as const;
const when = (d: string) => new Date(d).toLocaleString("en-US", { ...ET, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default async function Admin(
  props: { searchParams: Promise<{ msg?: string; wrong?: string; tests?: string }> }
) {
  const searchParams = await props.searchParams;
  if (!process.env.ADMIN_KEY) return <main className="band"><div className="wrap"><h1>Admin</h1><p>Add an <code>ADMIN_KEY</code> in Vercel to turn this page on.</p></div></main>;
  if (!(await isAdmin())) return (
    <main className="band"><div className="wrap" style={{ maxWidth: 420 }}>
      <h1>Admin</h1>
      {searchParams.wrong && <p className="note">{searchParams.wrong === "wait" ? "Too many wrong tries. Wait 15 minutes." : "Wrong key."}</p>}
      <form method="post" action="/api/admin/login" className="rs">
        <label className="rs-field">Admin key<input name="key" type="password" autoComplete="current-password" /></label>
        <button className="btn">Sign in</button>
      </form>
    </div></main>
  );

  // Test orders: hidden once you take real payments (live Stripe key); shown with a TEST tag while you're still testing.
  const live = (process.env.STRIPE_SECRET_KEY || "").startsWith("sk_live");
  const showTests = searchParams.tests === "1" || (!live && searchParams.tests !== "0");
  const keep = (sid: string) => showTests || !isTestSession(sid);

  const db = supabase();
  const monthStart = new Date();monthStart.setUTCDate(1);monthStart.setUTCHours(0, 0, 0, 0);
  const dayStart = new Date(new Date().toLocaleString("en-US", ET));dayStart.setHours(0, 0, 0, 0);
  const etOffset = new Date().getTime() - new Date(new Date().toLocaleString("en-US", ET)).getTime();
  const todayStart = new Date(dayStart.getTime() + etOffset);
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const q = async <T,>(p: PromiseLike<{ data: T[] | null }>) => ((await p).data || []) as T[];
  const addonRows = db ? await q<{ session_id: string; addon: string; status: string }>(db.from("addons").select("session_id,addon,status").order("created_at", { ascending: false }).limit(100)) : [];
  const [recsAll, calls, tickets, alerts, orders, clashes] = db ? await Promise.all([
    q<Rec>(db.from("receptionists").select("*").order("updated_at", { ascending: false }).limit(300)),
    q<{ session_id: string; seconds: number; cost_cents: number }>(db.from("calls").select("session_id,seconds,cost_cents").gte("started_at", monthStart.toISOString()).limit(20000)),
    q<{ id: number; contact: string; message: string; page: string; created_at: string }>(db.from("help_tickets").select("id,contact,message,page,created_at,status").eq("status", "open").order("created_at", { ascending: false }).limit(30)),
    q<{ id: number; kind: string; message: string; session_id: string | null; created_at: string }>(db.from("alerts").select("*").is("resolved_at", null).order("created_at", { ascending: false }).limit(50)),
    q<{ session_id: string; amount_total: number; created_at: string; setup_call: boolean }>(db.from("orders").select("session_id,amount_total,created_at,setup_call").gte("created_at", weekAgo.toISOString()).limit(1000)),
    q<{ id: string; session_id: string }>(db.from("bookings").select("id,session_id").eq("status", "clash").gte("start_at", new Date().toISOString()).limit(500)),
  ]) : [[], [], [], [], [], []];
  const recs = recsAll.filter((r) => keep(r.session_id));
  const used = new Map<string, { min: number; cost: number }>();
  for (const c of calls) { if (!c.session_id) continue; const u = used.get(c.session_id) || { min: 0, cost: 0 }; u.min += (c.seconds || 0) / 60; u.cost += Number(c.cost_cents || 0) / 100; used.set(c.session_id, u); }
  const recBy = new Map(recsAll.map((r) => [r.session_id, r]));

  // Today at a glance
  const ord = orders.filter((o) => keep(o.session_id));
  const salesToday = ord.filter((o) => new Date(o.created_at) >= todayStart), salesWeek = ord;
  const sum = (l: typeof ord) => "$" + Math.round(l.reduce((s, o) => s + (o.amount_total || 0), 0) / 100).toLocaleString();
  const waiting = recs.filter((r) => r.config && !r.retell_agent_id && r.status !== "paused");
  const nearLimit = recs.filter((r) => r.minutes_included && (used.get(r.session_id)?.min || 0) >= r.minutes_included * 0.8);
  const broken = recs.filter((r) => r.google_broken_at);
  const addons = addonRows.filter((a) => keep(a.session_id));
  const shownAlerts = alerts.filter((a) => !a.session_id || keep(a.session_id));
  const tile = (n: number | string, label: string, warn = false) => <div className={`card an-tile ${warn ? "warn" : ""}`}><b>{n}</b><span className="small">{label}</span></div>;

  return (
    <main className="adm">
      <section className="adm-top"><div className="wrap">
      <div className="an-head"><div><p className="adm-k">POPULACE ATELIER</p><h1>Admin</h1></div><div className="an-range">
        <a href="/admin/analytics" className="on">📈 Analytics</a>
        <a href="/admin/prospects" className="on">🔎 Prospects</a>
        <a href="/admin/vault" className="on">✦ Style Vault</a> <a href="/admin/quality" className="on">✓ Quality checks</a>
        <a href={`/admin?tests=${showTests ? "0" : "1"}`}>{showTests ? "Hide test orders" : "Show test orders"}</a>
      </div></div>
      <form method="post" action="/api/admin/stripe-setup" style={{ margin: "6px 0 12px" }}><button className="btn tiny ghost">Set up Stripe prices ({live ? "live" : "test"} mode)</button> <span className="small">Creates any missing products and prices the checkout needs. Safe to press twice.</span></form>
      {searchParams.msg && <p className={searchParams.msg.startsWith("Error") ? "note" : "ob-ok"}>{searchParams.msg}</p>}
      {!live && <p className="small">You&apos;re on Stripe test keys, so test orders show (tagged TEST). Once you switch to live keys, they&apos;re hidden automatically.</p>}

      <h2 className="adm-h">Today</h2>
      <div className="an-tiles">
        {tile(`${salesToday.length} · ${sum(salesToday)}`, "sales today")}
        {tile(`${salesWeek.length} · ${sum(salesWeek)}`, "sales last 7 days")}
        {tile(waiting.length, "setups waiting for Go live", waiting.length > 0)}
        {tile(shownAlerts.length, "alerts to handle", shownAlerts.length > 0)}
        {tile(tickets.length, "open help tickets", tickets.length > 0)}
        {tile(nearLimit.length, "shops at 80%+ minutes", nearLimit.length > 0)}
        {tile(broken.length, "calendars disconnected", broken.length > 0)}
        {tile(clashes.filter((c) => keep(c.session_id)).length, "booking clashes", clashes.length > 0)}
      </div>
      </div></section>

      <div className="wrap adm-body">
      {shownAlerts.length > 0 && <>
        <h2 className="adm-sec">Alerts <span>{shownAlerts.length}</span></h2>
        {shownAlerts.map((a) => {
          const r = a.session_id ? recBy.get(a.session_id) : null;
          const canPause = r && r.retell_agent_id && r.status !== "paused";
          return (
            <div key={a.id} className={`card ${["canceled", "payment_failed", "refunded", "calendar_disconnected", "booking_clash"].includes(a.kind) ? "alert-hot" : ""}`} style={{ margin: "8px 0" }}>
              <p className="small">{when(a.created_at)} · <b>{a.kind.replace(/_/g, " ")}</b>{a.session_id && isTestSession(a.session_id) ? " · TEST" : ""}</p>
              <p>{a.message}</p>
              <div className="ob-row">
                {canPause && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={a.session_id!} /><input type="hidden" name="action" value="pause" /><input type="hidden" name="alert" value={a.id} /><button className="btn">Pause their receptionist</button></form>}
                {r && r.status === "paused" && <span className="small">Receptionist is paused ✓</span>}
                <form method="post" action="/api/admin/manage"><input type="hidden" name="action" value="resolve" /><input type="hidden" name="alert" value={a.id} /><button className="btn ghost">Done, clear it</button></form>
              </div>
            </div>
          );
        })}
      </>}

      {addons.length > 0 && <>
        <h2 className="adm-sec">Add-ons <span>{addons.length}</span></h2>
        <p className="small">Turning one on unlocks its tab in the owner&apos;s app. It doesn&apos;t charge them: add the price to their subscription in Stripe first.</p>
        {addons.map((a) => (
          <div key={a.session_id + a.addon} className="card" style={{ margin: "8px 0" }}><div className="ob-row" style={{ alignItems: "center" }}>
            <p style={{ margin: 0, flex: 1 }}><b>{recBy.get(a.session_id)?.config?.shopName || recBy.get(a.session_id)?.slug || a.session_id.slice(0, 18)}</b> · {isAddon(a.addon) ? `${ADDONS[a.addon].name}, ${ADDONS[a.addon].price}` : a.addon} · {a.status}</p>
            {isAddon(a.addon) && !ADDONS[a.addon].soon && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={a.session_id} /><input type="hidden" name="addon" value={a.addon} /><input type="hidden" name="action" value={a.status === "active" ? "addon-off" : "addon-on"} /><button className="btn ghost">{a.status === "active" ? "Turn off" : "Turn on"}</button></form>}
          </div></div>
        ))}
      </>}

      <h2 className="adm-sec">Receptionists <span>{recs.length}</span></h2>
      {!recs.length && <p className="adm-empty">No receptionist setups yet. New ones show up here after a customer finishes step 6.</p>}
      {recs.map((raw) => {
        const r = { ...raw, config: withDefaults(raw.config) };
        const isLive = !!(r.retell_agent_id || r.phone_number);
        const test = isTestSession(r.session_id);
        const ready = !!raw.config;
        let prompt = "";
        try { prompt = buildPrompt(r.config, !!r.google_email && ["appointments", "reservations"].includes(r.config.bookingType)); } catch (e) { prompt = "Couldn't build the prompt: " + String(e); }
        const u = used.get(r.session_id) || { min: 0, cost: 0 };
        const pct = r.minutes_included ? Math.round((u.min / r.minutes_included) * 100) : 0;
        return (
          <details key={r.session_id} className="card" style={{ margin: "10px 0" }}>
            <summary style={{ cursor: "pointer" }}>
              {!isLive && <input type="checkbox" name="sessions" value={r.session_id} form="bulk" aria-label="Select for delete" style={{ marginRight: 8 }} />}
              {test && <span className="tag">TEST</span>} <b>{r.config.shopName || r.slug || "(no name yet)"}</b> <span className="small">({when(r.updated_at)})</span> · {r.tier} {r.billing} · {r.status} · {r.phone_number || "no number yet"} ·{" "}
              <span style={{ color: pct >= 100 ? "#9C2F1F" : pct >= 80 ? "#8A6A1F" : "inherit" }}>{Math.round(u.min)} / {r.minutes_included} min ({pct}%)</span> · cost ${u.cost.toFixed(2)}
              {r.google_broken_at && <span className="tag warn">calendar disconnected</span>}
            </summary>
            {!ready && <p className="note">They haven&apos;t saved their receptionist setup (step 6) yet.</p>}
            <p className="small"><b>Greeting:</b> {r.config.greeting}</p>
            <p className="small">Front desk: {r.config.deskLine || "—"} · Transfers: {r.config.transferMode || "desk"} · Owner cell: {r.config.ownerCell || "—"} · Alerts: {r.config.alertMethod} {r.config.alertContact} · Calendar: {r.google_email ? `Google (${r.google_email})` : r.config.calendar} · Forwarding: {r.config.forwarding} · Voice: {r.config.voiceLabel || "default"}</p>

            {ready && !r.retell_agent_id && (
              <form method="post" action="/api/admin/provision" className="rs" style={{ marginTop: 10 }}>
                <input type="hidden" name="session" value={r.session_id} /><input type="hidden" name="golive" value="1" />
                <p className="small">Creates their receptionist, buys a number ({r.config.areaCode || "any"} area code, about $2/mo) and emails the owner their number with the forwarding step.</p>
                <button className="btn">🚀 Go live</button>
              </form>
            )}
            {r.retell_agent_id && (
              <form method="post" action="/api/admin/provision" className="rs" style={{ marginTop: 10 }}>
                <input type="hidden" name="session" value={r.session_id} />
                {!r.phone_number && <label className="small"><input type="checkbox" name="buy" value="1" defaultChecked /> Buy their phone number</label>}
                <button className="btn ghost">Update in Retell</button>
              </form>
            )}
            <div className="ob-row" style={{ marginTop: 10 }}>
              {r.retell_agent_id && r.status !== "paused" && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={r.session_id} /><input type="hidden" name="action" value="pause" /><button className="btn ghost">Pause</button></form>}
              {r.status === "paused" && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={r.session_id} /><input type="hidden" name="action" value="resume" /><button className="btn ghost">Resume</button></form>}
            </div>
            <details style={{ marginTop: 10 }}><summary className="small" style={{ color: "#9C2F1F" }}>{isLive ? "Remove or delete…" : "Delete…"}</summary>
              <form method="post" action="/api/admin/manage" className="rs" style={{ marginTop: 8 }}>
                <input type="hidden" name="session" value={r.session_id} />
                {isLive ? (<>
                  <label className="small"><input type="radio" name="action" value="remove" defaultChecked /> Remove from Retell only (deletes the agent and number, keeps their answers)</label>
                  <label className="small"><input type="radio" name="action" value="delete" /> Delete everything (this setup disappears from the list)</label>
                </>) : (<><input type="hidden" name="action" value="delete" /><p className="small">Deletes this setup from the list, with its bookings and time off.</p></>)}
                <label className="rs-field">Type DELETE to confirm<input name="confirm" autoComplete="off" placeholder="DELETE" /></label>
                <button className="btn" style={{ background: "#9C2F1F" }}>{isLive ? "Confirm" : "Delete this setup"}</button>
              </form>
            </details>
            <details style={{ marginTop: 10 }}><summary className="small">Prompt preview</summary><pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{prompt}</pre></details>
          </details>
        );
      })}
      {recs.length > 0 && (
        <form id="bulk" method="post" action="/api/admin/manage" className="card" style={{ margin: "14px 0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input type="hidden" name="action" value="bulk-delete" />
          <span className="small">Tick setups above (not live ones), then type DELETE:</span>
          <input name="confirm" autoComplete="off" placeholder="DELETE" style={{ maxWidth: 120 }} />
          <button className="btn" style={{ background: "#9C2F1F" }}>Delete selected</button>
        </form>
      )}

      <h2 className="adm-sec">Open help tickets <span>{tickets.length}</span></h2>
      {!tickets.length && <p className="adm-empty">No open help tickets. You&apos;re all caught up ✓</p>}
      {tickets.map((t) => (
        <div key={t.id} className="card" style={{ margin: "8px 0" }}><p className="small">{t.created_at ? when(t.created_at) : ""} · {t.contact} · {t.page}</p><p>{t.message}</p></div>
      ))}
    </div></main>
  );
}
