"use client";
import { useState } from "react";

export default function LoginForm({ next, error }: { next: string; error?: string }) {
  const [email, setEmail] = useState(""); const [code, setCode] = useState("");
  const [pw, setPw] = useState(""); const [mode, setMode] = useState<"password" | "code">("password");
  const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(error === "google" ? "Google sign-in didn't work. Try again or use an email code." : "");
  async function post(url: string, body: object) {
    setBusy(true); setMsg("");
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) setMsg(j.error || "Something went wrong. Please try again.");
    return !!r?.ok;
  }
  return (
    <div className="rs" style={{ maxWidth: 420 }}>
      <a className="btn ghost" href={`/api/auth/google?next=${encodeURIComponent(next)}`} style={{ textAlign: "center" }}>Continue with Google</a>
      <p className="small" style={{ textAlign: "center" }}>or use your email</p>
      <div className="seg">
        <button type="button" className={mode === "password" ? "on" : ""} onClick={() => { setMode("password"); setMsg(""); }}>Password</button>
        <button type="button" className={mode === "code" ? "on" : ""} onClick={() => { setMode("code"); setMsg(""); }}>Email me a code</button>
      </div>
      {mode === "password" ? (
        <form onSubmit={async (e) => { e.preventDefault(); if (await post("/api/auth/password", { email, password: pw })) location.href = next; }} className="rs">
          <label className="rs-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
          <label className="rs-field">Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required /></label>
          <button className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="small">New here or forgot your password? <button type="button" className="linkish" onClick={() => setMode("code")}>Get a code by email</button>, then set a password on My account.</p>
        </form>
      ) : !sent ? (
        <form onSubmit={async (e) => { e.preventDefault(); if (await post("/api/auth/code", { email })) setSent(true); }} className="rs">
          <label className="rs-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
          <button className="btn" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
        </form>
      ) : (
        <form onSubmit={async (e) => { e.preventDefault(); if (await post("/api/auth/verify", { email, code })) location.href = next; }} className="rs">
          <p className="small">We sent a 6-digit code to <b>{email}</b>. Check spam if you don&apos;t see it.</p>
          <label className="rs-field">Code<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></label>
          <button className="btn" disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
          <button type="button" className="btn tiny ghost" onClick={() => { setSent(false); setCode(""); }}>Use a different email</button>
        </form>
      )}
      {msg && <p className="note">{msg}</p>}
      <p className="small">New here? Signing in with a code or Google creates your account.</p>
    </div>
  );
}
