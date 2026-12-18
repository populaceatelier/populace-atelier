import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { buildPrompt, withDefaults, type RecConfig } from "@/lib/receptionist";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Populace Atelier", robots: { index: false } };

type Rec = { session_id: string; slug: string; tier: string; billing: string; minutes_included: number; config: RecConfig; status: string; retell_agent_id: string | null; phone_number: string | null; google_email: string | null; warned_80_at: string | null; updated_at: string };

export default async function Admin({ searchParams }: { searchParams: { msg?: string; wrong?: string } }) {
  if (!process.env.ADMIN_KEY) return <main className="band"><div className="wrap"><h1>Admin</h1><p>Add an <code>ADMIN_KEY</code> in Vercel to turn this page on.</p></div></main>;
  if (!isAdmin()) return (
    <main className="band"><div className="wrap" style={{ maxWidth: 420 }}>
      <h1>Admin</h1>
      {searchParams.wrong && <p className="note">Wrong key.</p>}
      <form method="post" action="/api/admin/login" className="rs">
        <label className="rs-field">Admin key<input name="key" type="password" autoComplete="current-password" /></label>
        <button className="btn">Sign in</button>
      </form>
    </div></main>
  );

  const db = supabase();
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const [{ data: recs }, { data: calls }, { data: tickets }] = db ? await Promise.all([
    db.from("receptionists").select("*").order("updated_at", { ascending: false }).limit(200),
    db.from("calls").select("session_id,seconds,cost_cents").gte("started_at", monthStart.toISOString()).limit(20000),
    db.from("help_tickets").select("id,contact,message,page,created_at,status").eq("status", "open").order("created_at", { ascending: false }).limit(30),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const used = new Map<string, { min: number; cost: number }>();
  for (const c of calls || []) { if (!c.session_id) continue; const u = used.get(c.session_id) || { min: 0, cost: 0 }; u.min += (c.seconds || 0) / 60; u.cost += Number(c.cost_cents || 0) / 100; used.set(c.session_id, u); }

  return (
    <main className="band"><div className="wrap">
      <div className="an-head"><h1>Admin</h1><div className="an-range"><a href="/admin/analytics" className="on">📈 Analytics</a></div></div>
      {searchParams.msg && <p className={searchParams.msg.startsWith("Error") ? "note" : "ob-ok"}>{searchParams.msg}</p>}

      <h2>Receptionists</h2>
      {!(recs || []).length && <p className="small">No receptionist setups yet.</p>}
      {((recs || []) as Rec[]).map((raw) => {
        const r = { ...raw, config: withDefaults(raw.config) };
        const live = !!(r.retell_agent_id || r.phone_number);
        let prompt = "";
        try { prompt = buildPrompt(r.config, !!r.google_email && ["appointments", "reservations"].includes(r.config.bookingType)); } catch (e) { prompt = "Couldn't build the prompt: " + String(e); }
        const u = used.get(r.session_id) || { min: 0, cost: 0 };
        const pct = r.minutes_included ? Math.round((u.min / r.minutes_included) * 100) : 0;
        return (
          <details key={r.session_id} className="card" style={{ margin: "10px 0" }}>
            <summary style={{ cursor: "pointer" }}>
              {!live && <input type="checkbox" name="sessions" value={r.session_id} form="bulk" aria-label="Select for delete" style={{ marginRight: 8 }} />}
              <b>{r.config?.shopName || r.slug}</b> <span className="small">({new Date(r.updated_at).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })})</span> · {r.tier} {r.billing} · {r.status} · {r.phone_number || "no number yet"} ·{" "}
              <span style={{ color: pct >= 100 ? "#9C2F1F" : pct >= 80 ? "#8A6A1F" : "inherit" }}>{Math.round(u.min)} / {r.minutes_included} min ({pct}%)</span> · cost ${u.cost.toFixed(2)}
            </summary>
            <p className="small"><b>Greeting:</b> {r.config?.greeting}</p>
            <p className="small">Front desk: {r.config?.deskLine || "—"} · Transfers: {r.config?.transferMode || "desk"} · Owner cell: {r.config?.ownerCell || "—"} · Alerts: {r.config?.alertMethod} {r.config?.alertContact} · Calendar: {r.config?.calendar} · Forwarding: {r.config?.forwarding} · Voice: {r.config?.voiceLabel || "default"}</p>
            <form method="post" action="/api/admin/provision" className="rs" style={{ marginTop: 10 }}>
              <input type="hidden" name="session" value={r.session_id} />
              <p className="small">Calendar: {r.google_email ? `Google connected (${r.google_email}), books for real` : "not connected, takes booking requests"}</p>
              <label className="small"><input type="checkbox" name="buy" value="1" defaultChecked={!r.phone_number} disabled={!!r.phone_number} /> Buy their phone number ({r.config?.areaCode || "any"} area code, about $2/mo)</label>
              <button className="btn">{r.retell_agent_id ? "Update in Retell" : "Create in Retell"}</button>
            </form>
            <div className="ob-row" style={{ marginTop: 10 }}>
              {r.retell_agent_id && r.status !== "paused" && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={r.session_id} /><input type="hidden" name="action" value="pause" /><button className="btn ghost">Pause</button></form>}
              {r.status === "paused" && <form method="post" action="/api/admin/manage"><input type="hidden" name="session" value={r.session_id} /><input type="hidden" name="action" value="resume" /><button className="btn ghost">Resume</button></form>}
            </div>
            <details style={{ marginTop: 10 }}><summary className="small" style={{ color: "#9C2F1F" }}>{live ? "Remove or delete…" : "Delete…"}</summary>
              <form method="post" action="/api/admin/manage" className="rs" style={{ marginTop: 8 }}>
                <input type="hidden" name="session" value={r.session_id} />
                {live ? (<>
                  <label className="small"><input type="radio" name="action" value="remove" defaultChecked /> Remove from Retell only (deletes the agent and number, keeps their answers)</label>
                  <label className="small"><input type="radio" name="action" value="delete" /> Delete everything (this setup disappears from the list)</label>
                </>) : (<><input type="hidden" name="action" value="delete" /><p className="small">Deletes this setup from the list, with its bookings and time off.</p></>)}
                <label className="rs-field">Type DELETE to confirm<input name="confirm" autoComplete="off" placeholder="DELETE" /></label>
                <button className="btn" style={{ background: "#9C2F1F" }}>{live ? "Confirm" : "Delete this setup"}</button>
              </form>
            </details>
            <details style={{ marginTop: 10 }}><summary className="small">Prompt preview</summary><pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{prompt}</pre></details>
          </details>
        );
      })}

      {(recs || []).length > 0 && (
        <form id="bulk" method="post" action="/api/admin/manage" className="card" style={{ margin: "14px 0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input type="hidden" name="action" value="bulk-delete" />
          <span className="small">Tick setups above (not live ones), then type DELETE:</span>
          <input name="confirm" autoComplete="off" placeholder="DELETE" style={{ maxWidth: 120 }} />
          <button className="btn" style={{ background: "#9C2F1F" }}>Delete selected</button>
        </form>
      )}

      <h2 style={{ marginTop: 40 }}>Open help tickets</h2>
      {!(tickets || []).length && <p className="small">None.</p>}
      {(tickets || []).map((t) => (
        <div key={t.id} className="card" style={{ margin: "8px 0" }}><p className="small">{t.created_at ? new Date(t.created_at).toLocaleString("en-US", { timeZone: "America/New_York" }) : ""} · {t.contact} · {t.page}</p><p>{t.message}</p></div>
      ))}
    </div></main>
  );
}
