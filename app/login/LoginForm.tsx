"use client";
import { useState } from "react";

type Mode = "signin" | "signup" | "code";
// Sign in (password), Create account (email + password, confirmed by a 6-digit email code),
// or sign in with just an email code (also used for "forgot password").
export default function LoginForm({ next, error }: { next: string; error?: string }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [code, setCode] = useState("");
  const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false); const [forgot, setForgot] = useState(false);
  const [msg, setMsg] = useState(error === "google" ? "Google sign-in didn't work. Try again or use your email." : "");
  const go = (m: Mode, isForgot = false) => { setMode(m); setForgot(isForgot); setSent(false); setCode(""); setMsg(""); };
  async function post(url: string, body: object) {
    setBusy(true); setMsg("");
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) setMsg(j.error || "Something went wrong. Please try again.");
    return !!r?.ok;
  }
  const withPw = mode === "signup" || forgot;
  // New accounts land on the home page, unless they were in the middle of something (saving designs, setup).
  const afterSignup = /^\/(p|welcome|my-receptionist|staff)(\/|\?|$)/.test(next) ? next : "/";
  const emailField = <label className="rs-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>;

  return (
    <div className="rs" style={{ maxWidth: 420 }}>
      <div className="seg">
        <button type="button" className={mode === "signin" ? "on" : ""} onClick={() => go("signin")}>Sign in</button>
        <button type="button" className={mode === "signup" ? "on" : ""} onClick={() => go("signup")}>Create account</button>
      </div>

      {mode === "signin" && (
        <form onSubmit={async (e) => { e.preventDefault(); if (await post("/api/auth/password", { email, password: pw })) location.href = next; }} className="rs">
          {emailField}
          <label className="rs-field">Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required /></label>
          <button className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="small"><button type="button" className="linkish" onClick={() => go("code", true)}>Forgot password?</button> · <button type="button" className="linkish" onClick={() => go("code")}>Sign in with an email code</button></p>
        </form>
      )}

      {(mode === "signup" || mode === "code") && !sent && (
        <form className="rs" onSubmit={async (e) => {
          e.preventDefault();
          if (withPw && pw !== pw2) { setMsg("The two passwords don't match."); return; }
          if (withPw && pw.length < 8) { setMsg("Use at least 8 characters."); return; }
          if (await post("/api/auth/code", { email })) setSent(true);
        }}>
          {mode === "code" && <p className="small">{forgot ? "Enter your email and a new password. We'll email you a code to confirm it's you." : "We'll email you a 6-digit code. No password needed."}</p>}
          {emailField}
          {withPw && <>
            <label className="rs-field">{forgot ? "New password" : "Password"}<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} required /></label>
            <label className="rs-field">Type it again<input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" minLength={8} required /></label>
          </>}
          <button className="btn" disabled={busy}>{busy ? "Sending…" : mode === "signup" ? "Create account" : forgot ? "Reset password" : "Email me a code"}</button>
          {mode === "signup" && <p className="small">At least 8 characters. We&apos;ll email you a code to confirm your email.</p>}
          {mode === "code" && <p className="small"><button type="button" className="linkish" onClick={() => go("signin")}>Back to sign in</button></p>}
        </form>
      )}

      {(mode === "signup" || mode === "code") && sent && (
        <form className="rs" onSubmit={async (e) => { e.preventDefault(); if (await post("/api/auth/verify", { email, code, ...(withPw ? { password: pw } : {}) })) location.href = mode === "signup" ? afterSignup : next; }}>
          <p className="small">We sent a 6-digit code to <b>{email}</b>. Check spam if you don&apos;t see it.</p>
          <label className="rs-field">Code<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></label>
          <button className="btn" disabled={busy}>{busy ? "Checking…" : mode === "signup" ? "Confirm and create account" : forgot ? "Confirm and save password" : "Sign in"}</button>
          <button type="button" className="btn tiny ghost" onClick={() => { setSent(false); setCode(""); }}>Use a different email</button>
        </form>
      )}

      {msg && <p className="note">{msg}</p>}
      <p className="small" style={{ textAlign: "center" }}>or</p>
      <a className="btn ghost" href={`/api/auth/google?next=${encodeURIComponent(next)}`} style={{ textAlign: "center" }}>Continue with Google</a>
    </div>
  );
}
