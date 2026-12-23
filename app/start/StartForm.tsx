"use client";
import { useState } from "react";

const PLANS = [["website", "Website only · $49/mo"], ["both", "AI receptionist + free website · $599 once, then from $99/mo"], ["receptionist", "AI receptionist, keep my website · $599 once, then from $99/mo"], ["own", "Own your website · $449 once"], ["", "Not sure yet"]];

export default function StartForm({ plan }: { plan: string }) {
  const [f, setF] = useState({ business: "", city: "", name: "", phone: "", email: "", plan: PLANS.some((p) => p[0] === plan) ? plan : "", note: "", website: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState(false); const [ready, setReady] = useState<{ url: string; name: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (r?.ok && j.url) { const url = j.url + (f.plan ? `?plan=${f.plan}` : "") + (f.plan === "receptionist" ? "#plans" : ""); setReady({ url, name: j.name }); setTimeout(() => { location.href = url; }, 1800); } else if (r?.ok) setDone(true); else setErr(j.error || "Couldn't send. Please email success@populaceatelier.com.");
  }
  if (ready) return (
    <div className="card st-done"><p className="hm-k">FOUND YOU ON GOOGLE ✓</p><h2>{f.plan === "receptionist" ? `${ready.name} is loaded. Let’s set up your receptionist.` : `Your six designs for ${ready.name} are ready.`}</h2><p>Opening them now…</p>
      <p><a className="hm-btn grad glow" href={ready.url}>See my designs →</a></p></div>
  );
  if (done) return (
    <div className="card"><h2>Got it ✓</h2><p>We&apos;re building your designs. You&apos;ll get a private link at the email or phone you gave us, usually within one business day.</p>
      <p>While you wait, <a href="/p/sample">see a full example</a> or <a href="/#puzzle">solve the puzzle for 10% off</a>.</p></div>
  );
  return (
    <form onSubmit={send} className="rs card st-form">
      <div className="rs-two">
        <label className="rs-field">Business name<input value={f.business} onChange={set("business")} required autoComplete="organization" /></label>
        <label className="rs-field">City and state<input value={f.city} onChange={set("city")} required placeholder="San Antonio, TX" /></label>
      </div>
      <div className="rs-two">
        <label className="rs-field">Your name<input value={f.name} onChange={set("name")} autoComplete="name" /></label>
        <label className="rs-field">Plan you&apos;re interested in<select value={f.plan} onChange={set("plan")}>{PLANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <div className="rs-two">
        <label className="rs-field">Email<input type="email" value={f.email} onChange={set("email")} autoComplete="email" /></label>
        <label className="rs-field">Phone<input value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" /></label>
      </div>
      <label className="rs-field">Anything we should know? (optional)<textarea rows={3} value={f.note} onChange={set("note")} placeholder="Your website now, the services you want shown, etc." /></label>
      <input value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
      <p className="small">Email or phone, at least one. We only use it to send your designs. No spam, no sales calls.</p>
      <button className="hm-btn grad glow" disabled={busy}>{busy ? (f.plan === "receptionist" ? "Finding your business…" : "Building your designs…") : f.plan === "receptionist" ? "Set up my receptionist" : "Build my free designs"}</button>
      {err && <p className="note">{err}</p>}
    </form>
  );
}
