"use client";
import { useState } from "react";
import type { Addon, AddonId, AddonStatus } from "@/lib/addons";

// A tab the owner hasn't bought yet: what it does, the price, a blurred example, and a button that asks for it.
export default function LockedTab({ s, id, a, status, quiet }: { s: string; id: AddonId; a: Addon; status?: AddonStatus; quiet: number | null }) {
  const [st, setSt] = useState(status), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const ask = async () => {
    setBusy(true); setMsg("");
    const r = await fetch("/api/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s, action: "unlock", addon: id }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server. Please try again." }));
    setBusy(false);
    if (r.ok) setSt("requested"); else setMsg(r.error || "Something went wrong. Please try again.");
  };
  if (st === "active") return <div className="ow-card"><b className="ow-t">✓ {a.name} is on</b><p className="ow-mut">{a.line} We run this for you. Questions? Write to success@populaceatelier.com.</p></div>;
  return (
    <div className="ow-lock">
      <div className="ow-card">
        <span className="ow-lockp">🔒 {a.price}</span>
        <h2>{a.line}</h2>
        {quiet ? <p className="ow-lockn"><b>{quiet}</b> {quiet === 1 ? "caller hasn't" : "callers haven't"} called back in 60 days or more.</p> : null}
        <ul>{a.gets.map((g) => <li key={g}>✓ {g}</li>)}</ul>
        {st === "requested" ? <p className="ow-lockok" role="status"><b>{a.soon ? "You're on the list." : "Got it."}</b> {a.soon ? "We'll email you when it's ready." : "We'll email you within 1 business day to set it up."} You haven't been charged.</p>
          : <><button className="oa-btn" disabled={busy} onClick={ask}>{busy ? "Sending…" : a.soon ? "Tell me when it's ready" : `Unlock ${a.name}`}</button>
            <p className="ow-mut">{a.soon ? "Not available yet. No charge to join the list." : "No charge today. We confirm the price with you first."}</p></>}
        {msg && <p className="oa-msg" role="alert">{msg}</p>}
      </div>
      <div className="ow-card ow-lockx"><span className="ow-lockt">Example</span><div aria-hidden="true">{a.example.map(([k, v]) => <p key={k}><b>{k}</b><span>{v}</span></p>)}</div></div>
    </div>
  );
}
