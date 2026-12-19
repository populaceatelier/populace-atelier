"use client";
import { useState } from "react";

export default function SetPassword() {
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setOk(false);
    if (pw !== pw2) { setMsg("The two passwords don't match."); return; }
    setBusy(true);
    const r = await fetch("/api/auth/set-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (r?.ok) { setOk(true); setMsg("Saved. You can now sign in with your email and password."); setPw(""); setPw2(""); } else setMsg(j.error || "Couldn't save. Please try again.");
  }
  return (
    <form onSubmit={save} className="rs" style={{ maxWidth: 420 }}>
      <p className="small">Set a password to sign in faster next time (at least 8 characters).</p>
      <label className="rs-field">New password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></label>
      <label className="rs-field">Type it again<input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required /></label>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
      {msg && <p className={ok ? "ob-ok" : "note"}>{msg}</p>}
    </form>
  );
}
