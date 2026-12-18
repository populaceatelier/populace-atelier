"use client";
import { useEffect, useState } from "react";

type Off = { id: number; staff: string | null; start_date: string; end_date: string; note: string | null };
type Bk = { id: string; staff: string | null; when: string; customer_name: string; phone: string; service: string | null; party_size: number | null; status: string };

// "Who's off / Close the shop" plus upcoming bookings, on the owner's My receptionist page.
export default function TimeOff({ session, staff }: { session: string; staff: string[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [off, setOff] = useState<Off[]>([]); const [bookings, setBookings] = useState<Bk[]>([]);
  const [who, setWho] = useState(""); const [start, setStart] = useState(today); const [end, setEnd] = useState(today);
  const [affected, setAffected] = useState<{ name: string; phone: string; when: string }[] | null>(null); const [msg, setMsg] = useState("");
  const load = () => fetch(`/api/timeoff?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((j) => { setOff(j.off || []); setBookings(j.bookings || []); }).catch(() => {});
  useEffect(() => { load(); }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add() {
    setMsg(""); setAffected(null);
    const r = await fetch("/api/timeoff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, staff: who || null, start, end }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(j.error || "Couldn't save."); return; }
    setAffected(j.affected || []); setMsg(who ? `${who} is marked off. The receptionist won't book them then.` : "The shop is marked closed. The receptionist won't book those days.");
    load();
  }
  async function remove(id: number) { await fetch("/api/timeoff", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, id }) }); load(); }

  return (
    <div className="rs">
      <h4>Who&apos;s off, or closing?</h4>
      <div className="rs-two">
        <label className="rs-field">Who
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Close the whole shop</option>
            {staff.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <div className="rs-two">
          <label className="rs-field">From<input type="date" min={today} value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} /></label>
          <label className="rs-field">To<input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
      </div>
      <div className="ob-row"><button className="btn" onClick={add}>Save</button></div>
      {msg && <p className="ob-ok">{msg}</p>}
      {affected && affected.length > 0 && (
        <div className="warn-box">
          <b>{affected.length} booking{affected.length > 1 ? "s" : ""} need a new time.</b> Call or text them:
          <ul>{affected.map((a, i) => <li key={i}>{a.name} · <a href={`tel:${a.phone}`}>{a.phone}</a> · {a.when}</li>)}</ul>
          <p className="small">Automatic texts to these customers are coming soon.</p>
        </div>
      )}
      {off.length > 0 && (
        <ul className="ob-list">{off.map((o) => (
          <li key={o.id}><span>{o.staff || "Shop closed"} · {o.start_date}{o.end_date !== o.start_date ? ` to ${o.end_date}` : ""}</span><button className="btn tiny ghost" onClick={() => remove(o.id)}>Undo</button></li>
        ))}</ul>
      )}

      <h4>Upcoming bookings</h4>
      {!bookings.length ? <p className="small">None yet.</p> : (
        <ul className="ob-list">{bookings.map((b) => (
          <li key={b.id}><span>{b.when} · {b.customer_name}{b.service ? ` · ${b.service}` : ""}{b.party_size ? ` · party of ${b.party_size}` : ""}{b.status === "affected" ? " · ⚠ needs new time" : b.status === "clash" ? " · ⚠ clashes with your calendar, call them" : ""}</span><a href={`tel:${b.phone}`}>{b.phone}</a></li>
        ))}</ul>
      )}
    </div>
  );
}
