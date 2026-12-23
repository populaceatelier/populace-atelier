"use client";
import { useEffect, useState } from "react";

// Small interactive pieces of the owner app.
export function OrderButtons({ s, id, status }: { s: string; id: string; status: string }) {
  const [st, setSt] = useState(status), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const go = async (to: string) => {
    setBusy(true); setMsg("");
    const r = await fetch("/api/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s, action: "order_status", id, status: to }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server." }));
    setBusy(false);
    if (r.ok) { setSt(to); if (to === "ready") setMsg(r.texted ? "Customer texted: ready for pickup." : "Marked ready. (Texting isn't set up yet, so no text went out.)"); }
    else setMsg(r.error || "Something went wrong.");
  };
  const next = st === "new" ? [["accepted", "Accept"], ["cancelled", "Cancel"]] : st === "accepted" ? [["ready", "Ready for pickup"]] : st === "ready" ? [["done", "Picked up"]] : [];
  return (
    <div className="oa-obtns">
      <span className={`oa-pill s-${st}`}>{st === "new" ? "New" : st === "accepted" ? "In the kitchen" : st === "ready" ? "Ready" : st === "done" ? "Picked up" : "Cancelled"}</span>
      {next.map(([to, label]) => <button key={to} className={`oa-btn ${to === "cancelled" ? "ghost" : ""}`} disabled={busy} onClick={() => go(to)}>{label}</button>)}
      {msg && <p className="oa-msg" role="status">{msg}</p>}
    </div>
  );
}

export function OrderSettings({ s, init }: { s: string; init: { takeOrders: string; catering: string; cateringNotice: string; cardOnFile: string; isOrders: boolean; books: boolean; pay: boolean } }) {
  const [v, setV] = useState(init), [state, setState] = useState("");
  const save = async (patch: Partial<typeof v>) => {
    const n = { ...v, ...patch }; setV(n); setState("Saving…");
    const r = await fetch("/api/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s, action: "settings", takeOrders: n.takeOrders, catering: n.catering, cateringNotice: n.cateringNotice, cardOnFile: n.cardOnFile }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server." }));
    setState(r.ok ? "Saved. Your receptionist uses this from the next call." : r.error || "Couldn't save.");
  };
  const Tog = ({ k, label, sub, disabled }: { k: "takeOrders" | "catering"; label: string; sub: string; disabled?: boolean }) => (
    <label className="oa-tog"><span><b>{label}</b><small>{sub}</small></span>
      <input type="checkbox" role="switch" checked={v[k] === "yes" || (k === "takeOrders" && v.isOrders)} disabled={disabled} onChange={(e) => save({ [k]: e.target.checked ? "yes" : "no" })} /><i aria-hidden="true" /></label>
  );
  return (
    <div className="oa-set">
      <Tog k="takeOrders" label="Takeout orders by phone" sub={v.isOrders ? "Always on for your business type." : "The receptionist takes orders from your menu and sends them to you."} disabled={v.isOrders} />
      <Tog k="catering" label="Catering orders" sub="Asks the date, headcount, and pickup or delivery." />
      {v.catering === "yes" && <label className="oa-field"><span>Catering notice and minimums</span><input defaultValue={v.cateringNotice} maxLength={200} placeholder="48 hours' notice, 20 people minimum" onBlur={(e) => e.target.value !== v.cateringNotice && save({ cateringNotice: e.target.value })} /></label>}
      {v.books && <label className="oa-tog"><span><b>Ask every booking for a card on file</b><small>{v.pay ? "Texts a secure link to save their card after each booking. Callers can still say no." : "Connect Stripe below to turn this on."}</small></span>
        <input type="checkbox" role="switch" checked={v.cardOnFile === "always"} disabled={!v.pay} onChange={(e) => save({ cardOnFile: e.target.checked ? "always" : "ifAsked" })} /><i aria-hidden="true" /></label>}
      {state && <p className="oa-msg" role="status">{state}</p>}
    </div>
  );
}

// Registers the app's service worker and offers "Add to Home Screen" when the browser allows it.
export function InstallNudge({ onInstallPage = false }: { onInstallPage?: boolean }) {
  const [prompt, setPrompt] = useState<(Event & { prompt: () => void }) | null>(null), [standalone, setStandalone] = useState(true);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    setStandalone(matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const on = (e: Event) => { e.preventDefault(); setPrompt(e as Event & { prompt: () => void }); };
    addEventListener("beforeinstallprompt", on); return () => removeEventListener("beforeinstallprompt", on);
  }, []);
  if (standalone || (onInstallPage && !prompt)) return null;
  return (
    <div className="oa-install">
      <span><b>Get the app</b> Keep this on your home screen, like any other app.</span>
      {prompt ? <button className="oa-btn" onClick={() => prompt.prompt()}>Install</button> : <a className="oa-btn" href="/get-app">How to install</a>}
    </div>
  );
}

// Calls by hour, with the Today / Week switch. Smooth gold line; closed hours shaded.
export function HourChart({ today, week, open, close }: { today: number[]; week: number[]; open: number; close: number }) {
  const [mode, setMode] = useState<"today" | "week">(today.some((n) => n) ? "today" : "week");
  const data = mode === "today" ? today : week;
  const from = 6, to = 23; // 6am to 11pm
  const pts = data.slice(from, to + 1);
  const W = 600, H = 200, max = Math.max(1, ...pts);
  const xy = pts.map((n, i) => [(i / (pts.length - 1)) * W, H - 14 - (n / max) * (H - 44)] as const);
  // Monotone cubic curve (Fritsch–Carlson): smooth and rounded, never dips below zero or overshoots a peak.
  const n = xy.length, dx = xy[1][0] - xy[0][0];
  const sec = xy.slice(0, -1).map((p, k) => (xy[k + 1][1] - p[1]) / dx);
  const m = xy.map((_, k) => k === 0 ? sec[0] : k === n - 1 ? sec[n - 2] : sec[k - 1] * sec[k] <= 0 ? 0 : (2 * sec[k - 1] * sec[k]) / (sec[k - 1] + sec[k]));
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let k = 0; k < n - 1; k++) d += ` C${xy[k][0] + dx / 3},${xy[k][1] + (m[k] * dx) / 3} ${xy[k + 1][0] - dx / 3},${xy[k + 1][1] - (m[k + 1] * dx) / 3} ${xy[k + 1][0]},${xy[k + 1][1]}`;
  const peak = pts.indexOf(Math.max(...pts));
  const xOf = (h: number) => ((Math.min(to, Math.max(from, h)) - from) / (to - from)) * W;
  const label = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  const total = pts.reduce((a, b) => a + b, 0);
  return (
    <div className="ow-card ow-hours">
      <div className="ow-ch"><b>Calls by hour</b>
        <span className="ow-seg" role="group" aria-label="Range">{(["today", "week"] as const).map((m) => <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>{m === "today" ? "Today" : "Week"}</button>)}</span></div>
      {total === 0 ? <p className="ow-empty">No calls {mode === "today" ? "yet today" : "in the last 7 days"}. They&apos;ll show up here as they come in.</p> : (
        <svg viewBox={`0 0 ${W} ${H + 22}`} className="ow-svg" role="img" aria-label={`Calls by hour, ${mode === "today" ? "today" : "last 7 days"}: busiest at ${label(from + peak)}`}>
          <g stroke="#EFE8DC" strokeDasharray="4 6"><line x1="0" y1="40" x2={W} y2="40" /><line x1="0" y1="100" x2={W} y2="100" /><line x1="0" y1="160" x2={W} y2="160" /></g>
          {open > from && <rect x="0" y="0" width={xOf(open)} height={H} fill="#141210" opacity=".05" />}
          {close < to && <><rect x={xOf(close)} y="0" width={W - xOf(close)} height={H} fill="#141210" opacity=".05" /><text x={(xOf(close) + W) / 2} y="16" textAnchor="middle" fontSize="11" fill="#7A7166" fontWeight="700">AFTER HOURS</text></>}
          <defs><linearGradient id="owg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D4AE62" stopOpacity=".45" /><stop offset="1" stopColor="#D4AE62" stopOpacity="0" /></linearGradient></defs>
          <path d={`${d} L${W},${H} L0,${H}Z`} fill="url(#owg)" />
          <path key={mode} d={d} fill="none" stroke="#B8872F" strokeWidth="3" className="ow-draw" />
          <circle cx={xy[peak][0]} cy={xy[peak][1]} r="6" fill="#B8872F" stroke="#fff" strokeWidth="3"><title>{`${pts[peak]} calls at ${label(from + peak)}`}</title></circle>
          <g fontSize="11" fill="#A39A8C">{[6, 9, 12, 15, 18, 21].map((h) => <text key={h} x={xOf(h)} y={H + 18} textAnchor={h === 6 ? "start" : "middle"}>{label(h)}</text>)}</g>
        </svg>)}
    </div>
  );
}

// Pause sends calls straight to the shop's own line (the AI stops answering); Resume turns it back on.
export function PauseButton({ s, paused, asSwitch }: { s: string; paused: boolean; asSwitch?: boolean }) {
  const [p, setP] = useState(paused), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!p && !confirm("Pause your receptionist? Calls will go straight to your shop line until you resume.")) return;
    setBusy(true);
    const r = await fetch("/api/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s, action: p ? "resume" : "pause" }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server." }));
    setBusy(false);
    if (r.ok) { setP(!p); location.reload(); } else alert(r.error || "Something went wrong.");
  };
  if (asSwitch) return <button className={`og-sw ${p ? "" : "on"}`} role="switch" aria-checked={!p} aria-label="Answer my calls" onClick={go} disabled={busy}><i /></button>;
  return <button className="ow-tbtn" onClick={go} disabled={busy} aria-label={p ? "Resume receptionist" : "Pause receptionist"}>{p ? "▶" : "❚❚"}<span className="ow-hide">{p ? " Resume" : " Pause"}</span></button>;
}
