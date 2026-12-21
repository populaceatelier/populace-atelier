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
