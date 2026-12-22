"use client";
import { useEffect, useState } from "react";

type Issue = { level: "fixed" | "warn" | "error"; what: string };
type Check = { kind: "site" | "email" | "receptionist"; ref: string; label: string; ok: boolean; issues: Issue[]; checked_at: string };
const KIND = { site: "Website", email: "Email / call script", receptionist: "Receptionist" };

// Researcher + checker results for every website, email and receptionist, with a button to check everything again.
export default function QualityBoard() {
  const [checks, setChecks] = useState<Check[]>([]), [busy, setBusy] = useState(""), [msg, setMsg] = useState(""), [tab, setTab] = useState<"problems" | "fixed" | "all">("problems");
  const load = () => fetch("/api/admin/qa").then((r) => r.json()).then((j) => setChecks(j.checks || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  const post = (body: object) => fetch("/api/admin/qa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ error: "Couldn't reach the server." }));
  const runAll = async () => {
    setBusy("all"); let done = 0, failed = 0;
    for (let i = 0; i < 60; i++) {
      setMsg(`Researching and checking… ${done} done so far.`);
      const r = await post({ action: "run" }); if (r.error) { setMsg(r.error); break; }
      done += r.done || 0; failed += r.failed || 0; await load();
      if (!r.left || !r.done) { setMsg(done ? `Checked ${done}. ${failed ? `${failed} need a look.` : "Everything passed."}` : "Everything was already checked in the last 6 hours. Use Check again on any one to re-check it now."); break; }
    }
    setBusy("");
  };
  const one = async (c: Check) => { setBusy(c.kind + c.ref); await post({ action: "check", kind: c.kind, ref: c.ref }); await load(); setBusy(""); };
  const problems = checks.filter((c) => !c.ok || c.issues.some((i) => i.level === "warn"));
  const fixed = checks.filter((c) => c.issues.some((i) => i.level === "fixed"));
  const list = tab === "problems" ? problems : tab === "fixed" ? fixed : checks;
  const count = (k: Check["kind"]) => { const x = checks.filter((c) => c.kind === k); return `${x.filter((c) => c.ok).length}/${x.length} passed`; };
  return (
    <div className="qa">
      <h1>Quality checks</h1>
      <p className="small">For each one, a <b>Researcher</b> looks the business up again on Google and its own website, then a <b>Checker</b> compares what we built: services, prices, booking, photos, hours, links, no personal name, and the legal footer. It fixes what it safely can from real data and flags the rest. New ones are checked automatically every 15 minutes.</p>
      <div className="qa-sum">
        {(["site", "email", "receptionist"] as const).map((k) => <div key={k} className="card"><span className="small">{KIND[k]}s</span><b>{count(k)}</b></div>)}
      </div>
      <div className="ob-row"><button className="btn" onClick={runAll} disabled={!!busy}>{busy === "all" ? "Checking…" : "Check everything now"}</button>{msg && <span className="small">{msg}</span>}</div>
      <div className="qa-tabs">{(["problems", "fixed", "all"] as const).map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t === "problems" ? `Needs a look (${problems.length})` : t === "fixed" ? `Fixed automatically (${fixed.length})` : `All (${checks.length})`}</button>)}</div>
      {!list.length ? <p className="small">{checks.length ? "Nothing here." : "No checks yet. Press Check everything now."}</p> : list.map((c) => (
        <div key={c.kind + c.ref} className={`qa-row ${c.ok ? "" : "bad"}`}>
          <div className="qa-h"><span className={`qa-dot ${c.ok ? (c.issues.some((i) => i.level === "warn") ? "warn" : "ok") : "bad"}`} aria-hidden="true" /><b>{c.label}</b><span className="small">{KIND[c.kind]} · {new Date(c.checked_at).toLocaleString()}</span>
            {c.kind === "site" && <a className="small" href={`/p/${c.ref}`} target="_blank" rel="noopener">Open</a>}
            <button className="btn tiny ghost" onClick={() => one(c)} disabled={!!busy}>{busy === c.kind + c.ref ? "Checking…" : "Check again"}</button></div>
          {c.issues.length ? <ul>{c.issues.map((i, k) => <li key={k} className={i.level}>{i.level === "fixed" ? "Fixed: " : i.level === "error" ? "Problem: " : "Check: "}{i.what}</li>)}</ul> : <p className="small">All good.</p>}
        </div>))}
    </div>
  );
}
