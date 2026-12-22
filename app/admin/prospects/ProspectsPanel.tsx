"use client";
import { useEffect, useState } from "react";
import { styledEmail } from "@/lib/emailStyle";

type Settings = { enabled: boolean; find_websites: boolean; find_receptionist: boolean; draft_emails: boolean; city: string; nearby: string[]; trades: string[]; per_run: number; per_day: number; last_run: string | null; last_report: Report | null };
type Report = { searched: string[]; found: number; built: number; emails: number; drafts: number; skipped: number; note?: string };
type Prospect = { id: string; name: string; trade: string; city: string; address: string; phone: string; website: string | null; rating: number | null; review_count: number | null; maps_url: string; kind: string; slug: string | null; email: string | null; status: string; created_at: string; alt_emails?: string | null; set_aside_reason?: string | null };
type Draft = { id: string; prospect_id: string; channel: string; to_email: string | null; subject: string; body: string; status: string; created_at: string; qa?: string | null; qa_note?: string | null };
type Check = { name: string; level: "ok" | "warn" | "bad"; detail: string };
type Data = { manager: Check[]; settings: Settings; prospects: Prospect[]; drafts: Draft[]; ready: { places: boolean; ai: boolean; address: boolean; tables: boolean } };

const when = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function ProspectsPanel() {
  const [d, setD] = useState<Data | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [tab, setTab] = useState<"drafts" | "website" | "receptionist" | "aside">("drafts");
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");
  const [newCity, setNewCity] = useState(""); const [newTrade, setNewTrade] = useState("");

  const load = async () => { const r = await fetch("/api/admin/prospects"); if (r.ok) { const j = await r.json(); setD(j); setS(j.settings); } };
  useEffect(() => { load(); }, []);
  const post = async (body: object) => { const r = await fetch("/api/admin/prospects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return r.json().catch(() => ({})); };
  const save = async (next: Settings) => { setS(next); setBusy("save"); const j = await post({ action: "save", settings: next }); setBusy(""); setMsg(j.error ? `Couldn't save: ${j.error}` : "Saved ✓"); setTimeout(() => setMsg(""), 2500); };
  const run = async () => {
    setBusy("run"); setMsg("Searching Google… this takes up to a minute.");
    const r: Report = await post({ action: "run" }); setBusy("");
    setMsg(r.note ? r.note : `Done: ${r.found} new businesses · ${r.built} got designs · ${r.emails} emails found · ${r.drafts} drafts written`); load();
  };
  const rewriteAll = async () => {
    setBusy("rewrite"); setMsg("Rewriting your unsent drafts with the new wording…");
    let total = 0, left = 0;
    for (let i = 0; i < 10; i++) { const r = await post({ action: "rewrite-all" }); total += r.rewritten || 0; left = r.left || 0; if (!left || !r.rewritten) break; }
    setBusy(""); setMsg(`Rewrote ${total} draft${total === 1 ? "" : "s"}${left ? `. ${left} still to go: press again.` : "."}`); load();
  };
  if (!d || !s) return <p className="small">Loading…</p>;
  const pById = Object.fromEntries(d.prospects.map((p) => [p.id, p]));
  const away = (p?: Prospect) => !!p && (p.status === "set_aside" || p.status === "skipped");
  const drafts = d.drafts.filter((x) => x.status === "draft" && !away(pById[x.prospect_id]));
  const web = d.prospects.filter((p) => p.kind === "website" && !away(p));
  const recs = d.prospects.filter((p) => p.kind === "receptionist" && !away(p));
  const aside = d.prospects.filter((p) => away(p));

  return (
    <div className="px">
      {(!d.ready.tables || !d.ready.places || !d.ready.address) && (
        <div className="card warn-box" style={{ marginTop: 20 }}>
          <b>Finish setup:</b>
          <ul style={{ margin: "8px 0 0" }}>
            {!d.ready.tables && <li>Run <code>supabase/migration-prospects.sql</code> in Supabase → SQL Editor.</li>}
            {!d.ready.places && <li>Add <code>GOOGLE_PLACES_API_KEY</code> in Vercel.</li>}
            {!d.ready.address && <li>Add <code>BUSINESS_ADDRESS</code> in Vercel (your mailing address; the law requires it in marketing emails).</li>}
            {!d.ready.ai && <li>Optional: <code>ANTHROPIC_API_KEY</code> makes each email personal. Without it, drafts use a solid template.</li>}
          </ul>
        </div>
      )}

      <div className="card px-mgr">
        <div className="px-mgr-h"><span className={`px-mgr-orb ${d.manager.some((c) => c.level === "bad") ? "bad" : d.manager.some((c) => c.level === "warn") ? "warn" : "ok"}`} /><div><b style={{ fontSize: 18 }}>Manager check</b><br /><span className="small">Checks every job daily and emails you if something needs attention.</span></div>
          <button className="btn ghost tiny" style={{ marginLeft: "auto" }} onClick={load}>Re-check</button></div>
        {d.manager.some((c) => c.name === "Manager" && c.level !== "ok") && <p className="small" style={{ margin: "12px 0 0" }}><b>Put the manager on a 15-minute schedule (free, one time):</b> make a free account at cron-job.org → Create cronjob → URL <code>https://populaceatelier.com/api/cron/manager</code> → every 15 minutes → Advanced → Headers: <code>Authorization</code> = <code>Bearer</code> + a space + your CRON_SECRET from Vercel → Save.</p>}
        <div className="px-mgr-list">{d.manager.map((c) => <div key={c.name} className={`px-mgr-i ${c.level}`}><span>{c.level === "ok" ? "✓" : c.level === "warn" ? "!" : "✕"}</span><div><b>{c.name}</b><br /><span className="small">{c.detail}</span></div></div>)}</div>
      </div>

      <div className="px-power card">
        <button className={`px-switch ${s.enabled ? "on" : ""}`} onClick={() => save({ ...s, enabled: !s.enabled })} aria-pressed={s.enabled}><span /></button>
        <div style={{ flex: 1 }}>
          <b style={{ fontSize: 20 }}>Prospecting is {s.enabled ? "ON" : "OFF"}</b>
          <p className="small" style={{ margin: "4px 0 0" }}>{s.enabled ? "Runs by itself once a day. Press Run now any time for more." : "Switch on to run by itself once a day. Run now works either way."}
            {s.last_run && <> · Last run {when(s.last_run)}{s.last_report ? `: ${s.last_report.found} found, ${s.last_report.drafts} drafts` : ""}</>}</p>
        </div>
        <button className="btn" onClick={run} disabled={!!busy}>{busy === "run" ? "Running…" : "Run now"}</button>
      </div>
      {msg && <p className="ob-ok" style={{ margin: "10px 0 0" }}>{msg}</p>}

      <div className="px-grid">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Where</h3>
          <label className="rs-field">Main city<input value={s.city} placeholder="San Antonio, TX" onChange={(e) => setS({ ...s, city: e.target.value })} onBlur={() => save(s)} /></label>
          <p className="small" style={{ margin: "14px 0 6px" }}>Nearby cities</p>
          <div className="px-chips">{s.nearby.map((c) => <span key={c} className="px-chip">{c}<button aria-label={`Remove ${c}`} onClick={() => save({ ...s, nearby: s.nearby.filter((x) => x !== c) })}>×</button></span>)}</div>
          <form className="px-add" onSubmit={(e) => { e.preventDefault(); if (newCity.trim()) { save({ ...s, nearby: [...s.nearby, newCity.trim()] }); setNewCity(""); } }}>
            <input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="New Braunfels, TX" /><button className="btn ghost">Add</button>
          </form>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>What to look for</h3>
          <div className="px-chips">{s.trades.map((t) => <span key={t} className="px-chip">{t}<button aria-label={`Remove ${t}`} onClick={() => save({ ...s, trades: s.trades.filter((x) => x !== t) })}>×</button></span>)}</div>
          <form className="px-add" onSubmit={(e) => { e.preventDefault(); if (newTrade.trim()) { save({ ...s, trades: [...s.trades, newTrade.trim()] }); setNewTrade(""); } }}>
            <input value={newTrade} onChange={(e) => setNewTrade(e.target.value)} placeholder="lash studio" /><button className="btn ghost">Add</button>
          </form>
          <label className="rs-field" style={{ marginTop: 14 }}>Max new businesses per day (Google cost cap)<input type="number" min={1} max={500} value={s.per_day} onChange={(e) => setS({ ...s, per_day: Number(e.target.value) })} onBlur={() => save(s)} /></label>
          <label className="rs-field" style={{ marginTop: 10 }}>New businesses per run<input type="number" min={1} max={40} value={s.per_run} onChange={(e) => setS({ ...s, per_run: Number(e.target.value) })} onBlur={() => save(s)} /></label>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Jobs</h3>
          {([["find_websites", "Website finder", "No website → builds their six designs"], ["find_receptionist", "Receptionist finder", "Takes appointments → finds their email"], ["draft_emails", "Email drafter", "Writes a first email or call script for you to send"]] as const).map(([k, t, sub]) => (
            <label key={k} className="px-job"><button type="button" className={`px-switch sm ${s[k] ? "on" : ""}`} onClick={() => save({ ...s, [k]: !s[k] })} aria-pressed={s[k]}><span /></button><span><b>{t}</b><br /><span className="small">{sub}</span></span></label>
          ))}
        </div>
      </div>

      <div className="px-tabs">
        <button className={tab === "drafts" ? "on" : ""} onClick={() => setTab("drafts")}>Drafts to send <b>{drafts.length}</b></button>
        <button className={tab === "website" ? "on" : ""} onClick={() => setTab("website")}>No website · designs built <b>{web.length}</b></button>
        <button className={tab === "receptionist" ? "on" : ""} onClick={() => setTab("receptionist")}>Receptionist leads <b>{recs.length}</b></button>
        <button className={tab === "aside" ? "on" : ""} onClick={() => setTab("aside")}>Set aside <b>{aside.length}</b></button>
      </div>

      {tab === "drafts" && drafts.length > 0 && <div className="px-rewrite"><span className="small">Changed the wording? Update every unsent draft at once. Sent ones aren't touched.</span><button className="btn ghost" onClick={rewriteAll} disabled={!!busy}>{busy === "rewrite" ? "Rewriting…" : "Rewrite unsent drafts"}</button></div>}
      {tab === "drafts" && (drafts.length ? drafts.map((x) => <DraftCard key={x.id} x={x} p={pById[x.prospect_id]} post={post} reload={load} />) : <p className="adm-empty">No drafts waiting. Press Run now to find businesses.</p>)}
      {tab === "aside" && <p className="small">Closed, already set, or not a fit. These never show in your send list, and the finder won&apos;t pick them up again. Restore one if you change your mind.</p>}
      {tab !== "drafts" && ((tab === "website" ? web : tab === "aside" ? aside : recs).length ? (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {(tab === "website" ? web : tab === "aside" ? aside : recs).map((p) => (
            <div key={p.id} className="px-row">
              <div><b>{p.name}</b><br /><span className="small">{p.trade} · {p.city}{p.rating ? ` · ★ ${p.rating} (${p.review_count})` : ""}</span></div>
              <div className="small">{p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a>}{p.email && <><br />{p.email}</>}</div>
              <div className="small">{p.slug ? <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer">Their 6 designs ↗</a> : p.website ? <a href={p.website} target="_blank" rel="noreferrer">Their website ↗</a> : "—"}<br /><a href={p.maps_url} target="_blank" rel="noreferrer">Google ↗</a></div>
              <div><span className={`px-st ${p.status}`}>{p.status === "set_aside" || p.status === "skipped" ? "set aside" : p.status}</span>{away(p) && <><br /><span className="small">{p.set_aside_reason || "Skipped"}</span></>}</div>
              <div style={{ display: "flex", gap: 6 }}>
                {away(p) ? <button className="btn ghost tiny" onClick={async () => { await post({ action: "restore", prospectId: p.id }); load(); }}>Restore</button> : <>
                <button className="btn ghost tiny" onClick={async () => { await post({ action: "redraft", prospectId: p.id }); load(); setTab("drafts"); }}>Draft</button>
                <SetAside onPick={async (reason) => { await post({ action: "set-aside", prospectId: p.id, reason }); load(); }} /></>}
              </div>
            </div>
          ))}
        </div>
      ) : <p className="adm-empty">Nothing here yet.</p>)}
    </div>
  );
}

function DraftCard({ x, p, post, reload }: { x: Draft; p?: Prospect; post: (b: object) => Promise<unknown>; reload: () => void }) {
  const [to, setTo] = useState(x.to_email || ""); const [subject, setSubject] = useState(x.subject); const [body, setBody] = useState(x.body); const [copied, setCopied] = useState("");
  const saveEdit = () => post({ action: "edit-draft", id: x.id, to, subject, body });
  const copy = async (t: string, what: string) => { try { await navigator.clipboard.writeText(t); setCopied(what); setTimeout(() => setCopied(""), 1800); } catch { /* ignore */ } };
  const [look, setLook] = useState(false);
  const html = styledEmail(body, p?.kind || "website");
  // Copies the branded version as rich text: paste into Gmail/Outlook and it keeps the design (plain text as a fallback).
  const copyStyled = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([body], { type: "text/plain" }) })]); setCopied("styled"); setTimeout(() => setCopied(""), 1800); }
    catch { copy(body, "body"); }
  };
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return (
    <div className="card px-draft">
      <div className="px-dhead">
        <div><b style={{ fontSize: 18 }}>{p?.name || "Business"}</b> <span className={`px-kind ${p?.kind}`}>{p?.kind === "website" ? "No website" : "Receptionist"}</span><br />
          <span className="small">{p?.trade} · {p?.city}{p?.rating ? ` · ★ ${p.rating}` : ""}{p?.slug && <> · <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer">their designs ↗</a></>}</span></div>
        <span className="small">{x.channel === "call" ? "📞 Call script (no email found)" : "✉️ Email"}</span>
        {x.qa ? <span className={`px-qa ${x.qa}`}>{x.qa === "ok" ? "✓ Checked" : x.qa === "warn" ? "Checked · see note" : "⚠ Needs a look"}</span> : <span className="px-qa warn">Not checked yet</span>}
        {x.qa_note && x.qa !== "ok" && <p className="px-qanote">{x.qa_note}</p>}
      </div>
      {x.channel === "call" ? (
        <p style={{ margin: "10px 0" }}>Call <a href={`tel:${(p?.phone || "").replace(/[^\d+]/g, "")}`}><b>{p?.phone || "no phone listed"}</b></a></p>
      ) : (
        <>
        <label className="rs-field">To<input value={to} onChange={(e) => setTo(e.target.value)} onBlur={saveEdit} /></label>
        {p?.alt_emails && <p className="px-alt"><span className="small">Also found (often one per location):</span> {[p.email, ...p.alt_emails.split(/,\s*/)].filter((e): e is string => !!e).map((e) => <button key={e} className={`btn tiny ${e === to ? "" : "ghost"}`} onClick={() => { setTo(e); post({ action: "edit-draft", id: x.id, to: e, subject, body }); }}>{e}</button>)}</p>}
        </>
      )}
      <label className="rs-field">{x.channel === "call" ? "Title" : "Subject"}<input value={subject} onChange={(e) => setSubject(e.target.value)} onBlur={saveEdit} /></label>
      <label className="rs-field">{x.channel === "call" ? "What to say" : "Email"}<textarea rows={9} value={body} onChange={(e) => setBody(e.target.value)} onBlur={saveEdit} /></label>
      {look && x.channel !== "call" && <div className="px-preview"><p className="small">How it looks after you paste it into Gmail or Outlook:</p><div className="px-mail"><p className="px-subj">{subject}</p><div dangerouslySetInnerHTML={{ __html: html }} /></div></div>}
      <div className="px-actions">
        {x.channel !== "call" && <a className="btn" href={mailto} onClick={saveEdit}>Open in my email</a>}
        {x.channel !== "call" && <button className="btn" onClick={copyStyled}>{copied === "styled" ? "Copied ✓ Paste into your email" : "Copy styled email"}</button>}
        <button className="btn ghost" onClick={() => copy(body, "body")}>{copied === "body" ? "Copied ✓" : "Copy plain text"}</button>
        {x.channel !== "call" && <button className="btn ghost" onClick={() => setLook(!look)}>{look ? "Hide preview" : "Preview styled"}</button>}
        {x.channel !== "call" && <button className="btn ghost" onClick={() => copy(subject, "subject")}>{copied === "subject" ? "Copied ✓" : "Copy subject"}</button>}
        <button className="btn ghost" onClick={async () => { await post({ action: "draft-status", id: x.id, status: "sent" }); reload(); }}>Mark {x.channel === "call" ? "called" : "sent"} ✓</button>
        {p && <SetAside onPick={async (reason) => { await post({ action: "set-aside", prospectId: p.id, reason }); reload(); }} big />}
      </div>
    </div>
  );
}

// "Set aside" with a quick reason: closed, already has a good site, not a fit, wrong info.
function SetAside({ onPick, big = false }: { onPick: (reason: string) => void; big?: boolean }) {
  return (
    <select className={`px-aside ${big ? "big" : ""}`} value="" aria-label="Set aside" onChange={(e) => e.target.value && onPick(e.target.value)}>
      <option value="">Set aside…</option>
      <option>Closed</option>
      <option>Already has a good website</option>
      <option>Already has a receptionist</option>
      <option>Not a fit</option>
      <option>Wrong or bad info</option>
      <option>Not interested</option>
    </select>
  );
}
