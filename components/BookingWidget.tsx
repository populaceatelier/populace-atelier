"use client";
import { useEffect, useState } from "react";
import type { Template } from "@/lib/templates";

type Info = { enabled: boolean; demo?: boolean; type?: string; byPerson?: boolean; staff?: string[]; staffDays?: Record<string, number[]>; services?: { name: string; price: string; minutes: number | null }[]; days?: { date: string; weekday: number; label: string }[] };

// The "Book online" section on a customer's website. Uses the same calendar as the phone receptionist.
export default function BookingWidget({ slug, t, phone, anchor = "book" }: { slug: string; t: Template; phone: string; anchor?: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [service, setService] = useState(""); const [staff, setStaff] = useState(""); const [party, setParty] = useState(2);
  const [date, setDate] = useState(""); const [slots, setSlots] = useState<{ time: string; staff: string | null; label: string }[] | null>(null);
  const [slot, setSlot] = useState<{ time: string; staff: string | null; label: string } | null>(null);
  const [name, setName] = useState(""); const [tel, setTel] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState<string>("");

  useEffect(() => { fetch(`/api/book?slug=${encodeURIComponent(slug)}`).then((r) => r.json()).then((j: Info) => { setInfo(j); if (j.days?.[0]) setDate(j.days[0].date); const want = new URLSearchParams(window.location.search).get("service"); const hit = want && j.services?.find((x) => x.name.toLowerCase() === want.toLowerCase()); if (hit) setService(hit.name); }).catch(() => setInfo({ enabled: false })); }, [slug]);
  useEffect(() => {
    if (!info?.enabled || !date) return;
    setSlots(null); setSlot(null);
    const q = new URLSearchParams({ slug, date, staff, service, party: String(party) });
    fetch(`/api/book?${q}`).then((r) => r.json()).then((j) => setSlots(j.slots || [])).catch(() => setSlots([]));
  }, [info, slug, date, staff, service, party]);

  const days = (info?.days || []).filter((d) => !staff || !info?.staffDays?.[staff] || info.staffDays[staff].includes(d.weekday));
  useEffect(() => { if (days.length && !days.some((d) => d.date === date)) setDate(days[0].date); }, [staff]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!info) return null;
  if (!info.enabled) return null;
  const reservations = info.type === "reservations";

  async function confirm() {
    if (!slot) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, date, time: slot.time, staff: slot.staff || staff, service, party, name, phone: tel }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) setDone(`${j.when}${j.staff ? ` with ${j.staff}` : ""}${j.demo ? " (demo, nothing was booked)" : ""}`);
    else { setErr(j.error || "Booking failed. Please call us instead."); if (r?.status === 409) setSlot(null); }
  }

  const accent = { background: t.accent, color: t.accentInk };
  return (
    <section id={anchor} className="bk sv" style={{ color: t.ink }}>
      <h2 className="bk-title" style={{ fontFamily: t.font }}>{reservations ? "Reserve a table" : "Book online"}</h2>
      {info.demo && <p className="bk-demo">Example booking: try it, nothing gets booked.</p>}
      {done ? (
        <div className="bk-done"><b>You&apos;re booked! ✓</b><p>{done}</p><p className="bk-small">Need to change it? Call <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} style={{ color: "inherit" }}>{phone}</a>.</p></div>
      ) : (
        <>
          {!reservations && !!info.services?.length && (
            <div className="bk-row">{info.services.map((s) => (
              <button key={s.name} className={`bk-chip ${service === s.name ? "on" : ""}`} style={service === s.name ? accent : undefined} onClick={() => setService(s.name)}>{s.name}{s.price ? ` · ${s.price}` : ""}</button>
            ))}</div>
          )}
          {reservations && (
            <label className="bk-party">Party size
              <select value={party} onChange={(e) => setParty(+e.target.value)}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
          )}
          {info.byPerson && (
            <div className="bk-row">
              <button className={`bk-chip ${staff === "" ? "on" : ""}`} style={staff === "" ? accent : undefined} onClick={() => setStaff("")}>Anyone</button>
              {info.staff?.map((n) => <button key={n} className={`bk-chip ${staff === n ? "on" : ""}`} style={staff === n ? accent : undefined} onClick={() => setStaff(n)}>{n}</button>)}
            </div>
          )}
          <div className="bk-days">{days.map((d) => {
            const [wd, ...rest] = d.label.split(", ");
            return <button key={d.date} className={`bk-day ${date === d.date ? "on" : ""}`} style={date === d.date ? accent : undefined} onClick={() => setDate(d.date)}><span>{wd.slice(0, 3)}</span><b>{rest.join(", ").replace(/^[A-Za-z]+ /, "")}</b></button>;
          })}</div>
          <div className="bk-times">
            {slots === null ? <p className="bk-small">Loading times…</p> : !slots.length ? <p className="bk-small">No openings this day. Try another day.</p> :
              slots.map((s) => <button key={s.time} className={`bk-chip ${slot?.time === s.time ? "on" : ""}`} style={slot?.time === s.time ? accent : undefined} onClick={() => setSlot(s)}>{s.label}</button>)}
          </div>
          {slot && (
            <div className="bk-form">
              <p className="bk-small">{info.days?.find((d) => d.date === date)?.label} at {slot.label}{slot.staff && !staff ? ` with ${slot.staff}` : staff ? ` with ${staff}` : ""}{service ? ` · ${service}` : ""}{reservations ? ` · ${party} people` : ""}</p>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" autoComplete="name" />
              <input value={tel} onChange={(e) => setTel(e.target.value)} placeholder="Phone number" inputMode="tel" autoComplete="tel" />
              <button className="bk-go" style={accent} disabled={busy || name.trim().length < 3 || tel.replace(/\D/g, "").length < 10} onClick={confirm}>{busy ? "Booking…" : "Confirm booking"}</button>
            </div>
          )}
          {err && <p className="bk-err">{err}</p>}
        </>
      )}
    </section>
  );
}
