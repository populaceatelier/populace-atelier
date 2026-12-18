"use client";
import { useEffect, useState } from "react";

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function StaffHours({ t }: { t: string }) {
  const [d, setD] = useState<{ shop: string; name: string; sched: { days: number[]; start: string; end: string }; openDays: number[] } | null>(null);
  const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch(`/api/staff?t=${encodeURIComponent(t)}`).then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setD(j))).catch(() => setErr("Couldn't load. Please refresh.")); }, [t]);
  if (err && !d) return <p className="note">{err}</p>;
  if (!d) return <p className="small">Loading…</p>;
  const s = d.sched; const set = (v: Partial<typeof s>) => setD({ ...d, sched: { ...s, ...v } });
  async function save() {
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t, ...s }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (r?.ok) setMsg("Saved! Customers can now book you on these days and times."); else setErr(j.error || "Couldn't save.");
  }
  return (
    <div className="rs">
      <h1>Hi {d.name}!</h1>
      <p className="lead">{d.shop} uses an AI receptionist and online booking. Set the days and hours customers can book you.</p>
      <div className="rs-field">Days you work
        <div className="rs-days">{DAY.map((x, i) => <button key={x} type="button" className={s.days.includes(i) ? "on" : ""} disabled={!d.openDays.includes(i)} onClick={() => set({ days: s.days.includes(i) ? s.days.filter((y) => y !== i) : [...s.days, i] })}>{x}</button>)}</div>
      </div>
      <div className="rs-two">
        <label className="rs-field">Start<input type="time" value={s.start} onChange={(e) => set({ start: e.target.value })} /></label>
        <label className="rs-field">Finish<input type="time" value={s.end} onChange={(e) => set({ end: e.target.value })} /></label>
      </div>
      <button className="btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save my hours ✓"}</button>
      {msg && <p className="ob-ok">{msg}</p>}{err && <p className="note">{err}</p>}
      <p className="small">Out sick or on vacation? Tell the owner. They mark days off in one tap.</p>
    </div>
  );
}
