"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Template } from "@/lib/templates";

type Person = { name: string; title?: string; photo?: string };
type Svc = { name: string; price: string; minutes: number | null; desc?: string };
type Info = { enabled: boolean; demo?: boolean; type?: string; byPerson?: boolean; staff?: string[]; people?: Person[]; staffDays?: Record<string, number[]>; services?: Svc[]; days?: { date: string; weekday: number; label: string }[] };
type Slot = { time: string; staff: string | null; label: string };
type Step = "pro" | "svc" | "party" | "time" | "details";

const money = (p: string) => { const m = /\$?\s*(\d+(?:\.\d+)?)/.exec(p || ""); return m ? parseFloat(m[1]) : 0; };
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const mins = (m: number | null) => !m ? "" : m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;

// The "Book online" box on a customer's website, step by step like the big booking apps:
// choose a professional → choose a service (+ add-ons) → choose a time → your details.
// Uses the same calendar as the phone receptionist.
export default function BookingWidget({ slug, t, phone, anchor = "book" }: { slug: string; t: Template; phone: string; anchor?: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [step, setStep] = useState<Step>("svc");
  const [staff, setStaff] = useState(""); const [main, setMain] = useState(""); const [addons, setAddons] = useState<string[]>([]);
  const [party, setParty] = useState(2);
  const [date, setDate] = useState(""); const [slots, setSlots] = useState<Slot[] | null>(null); const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState(""); const [tel, setTel] = useState("");
  const [busy, setBusy] = useState(false); const [hp, setHp] = useState(""); const opened = useRef(Date.now()); const [doneAt, setDoneAt] = useState<{ date: string; time: string; mins: number } | null>(null); const [err, setErr] = useState(""); const [done, setDone] = useState("");

  useEffect(() => {
    fetch(`/api/book?slug=${encodeURIComponent(slug)}`).then((r) => r.json()).then((j: Info) => {
      setInfo(j);
      if (j.days?.[0]) setDate(j.days[0].date);
      const want = new URLSearchParams(window.location.search).get("service");
      const hit = want && j.services?.find((x) => x.name.toLowerCase() === want.toLowerCase());
      if (hit) setMain(hit.name);
      setStep(j.type === "reservations" ? "party" : j.byPerson && (j.staff?.length || 0) > 0 ? "pro" : j.services?.length ? "svc" : "time");
    }).catch(() => setInfo({ enabled: false }));
  }, [slug]);

  // Each new step starts at the top of the box, so the title isn't hidden under the site's menu bar.
  const box = useRef<HTMLElement>(null); const moved = useRef(false);
  useEffect(() => { if (!moved.current) { moved.current = true; return; } const el = box.current; if (el && el.getBoundingClientRect().top < 80) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, [step, done]);
  const service = [main, ...addons].filter(Boolean).join(" + ");
  useEffect(() => {
    if (!info?.enabled || !date || step !== "time") return;
    setSlots(null); setSlot(null);
    const q = new URLSearchParams({ slug, date, staff, service, party: String(party) });
    fetch(`/api/book?${q}`).then((r) => r.json()).then((j) => setSlots(j.slots || [])).catch(() => setSlots([]));
  }, [info, slug, date, staff, service, party, step]);

  const people: Person[] = useMemo(() => info?.people?.length ? info.people : (info?.staff || []).map((name) => ({ name })), [info]);
  const days = (info?.days || []).filter((d) => !staff || !info?.staffDays?.[staff] || info.staffDays[staff].includes(d.weekday));
  useEffect(() => { if (days.length && !days.some((d) => d.date === date)) setDate(days[0].date); }, [staff]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!info || !info.enabled) return null;
  const reservations = info.type === "reservations";
  const services = info.services || [];
  const picked = services.filter((s) => s.name === main || addons.includes(s.name));
  const total = picked.reduce((n, s) => n + money(s.price), 0);
  const totalMin = picked.reduce((n, s) => n + (s.minutes || 0), 0);
  const person = people.find((p) => p.name === (slot?.staff || staff));
  const dayLabel = info.days?.find((d) => d.date === date)?.label || "";

  // "Available today / tomorrow / Wed" for each person, from the days they work.
  const nextFor = (n: string) => {
    const i = (info.days || []).findIndex((d) => !info.staffDays?.[n] || info.staffDays[n].includes(d.weekday));
    if (i < 0) return "";
    return i === 0 ? "Available today" : i === 1 ? "Available tomorrow" : `Next: ${(info.days || [])[i].label.split(",")[0]}`;
  };

  const flow: Step[] = reservations ? ["party", "time", "details"] : [...(info.byPerson && people.length ? ["pro" as Step] : []), ...(services.length ? ["svc" as Step] : []), "time", "details"];
  const at = flow.indexOf(step);
  const back = at > 0 ? () => setStep(flow[at - 1]) : null;
  const next = () => setStep(flow[Math.min(at + 1, flow.length - 1)]);
  const titles: Record<Step, string> = { pro: "Choose a professional", svc: main ? "Anything you wish to add?" : "Choose a service", party: "How many people?", time: "Choose a time", details: "Your details" };

  async function confirm() {
    if (!slot) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, date, time: slot.time, staff: slot.staff || staff, service, party, name, phone: tel, website: hp, t: Date.now() - opened.current }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) setDoneAt({ date, time: slot.time, mins: totalMin || 60 });
    if (r?.ok) setDone(`${j.when}${j.staff ? ` with ${j.staff}` : ""}${j.demo ? " (example, nothing was booked)" : ""}`);
    else { setErr(j.error || "Booking failed. Please call us instead."); if (r?.status === 409) { setSlot(null); setStep("time"); } }
  }

  const ac = t.accent === t.bg ? t.ink : t.accent, aci = t.accent === t.bg ? t.bg : t.accentInk;
  const Avatar = ({ p, big }: { p: Person; big?: boolean }) => p.photo
    ? <img className={`bk-av ${big ? "big" : ""}`} src={p.photo} alt="" loading="lazy" />
    : <span className={`bk-av ini ${big ? "big" : ""}`} aria-hidden="true">{initials(p.name)}</span>;

  // Sticky bottom bar: what you've picked so far, and the button to the next step.
  const bar = (label: string, ok: boolean, onClick: () => void) => (
    <div className="bk-bar">
      <div className="bk-bar-l">{picked.length > 0 ? <><b>{picked.length} {picked.length === 1 ? "service" : "services"}</b><span>{mins(totalMin)}</span></> : reservations ? <b>Party of {party}</b> : <b>{staff || "Any professional"}</b>}</div>
      <button className="bk-bar-go" disabled={!ok} onClick={onClick}>{label}{total > 0 && <span>${total % 1 ? total.toFixed(2) : total}</span>}</button>
    </div>
  );

  return (
    <section ref={box} id={anchor} className="bk bk2 sv" style={{ "--bk-ac": ac, "--bk-aci": aci, fontFamily: "inherit" } as React.CSSProperties}>
      {done ? (
        <div className="bk-done">
          <span className="bk-check" aria-hidden="true">✓</span>
          <h3>You&apos;re booked!</h3>
          <p>{service ? `${service} · ` : ""}{done}</p>
          <p className="bk-small">Need to change it? Call <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>.</p>
          {doneAt && !info.demo && (() => {
            const [y, mo, d] = doneAt.date.split("-").map(Number); const [h, mi] = doneAt.time.split(":").map(Number);
            const st = new Date(y, mo - 1, d, h, mi), en = new Date(st.getTime() + doneAt.mins * 60000);
            const f = (x: Date) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
            const title = `${service || "Appointment"} at ${document.title.split("·")[0].trim()}`;
            const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${f(st)}/${f(en)}`;
            const ics = `data:text/calendar;charset=utf-8,${encodeURIComponent(`BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nDTSTART:${f(st)}\nDTEND:${f(en)}\nSUMMARY:${title}\nEND:VEVENT\nEND:VCALENDAR`)}`;
            return <div className="bk-cal-add"><a href={g} target="_blank" rel="noreferrer">＋ Google Calendar</a><a href={ics} download="appointment.ics">＋ Apple / Outlook</a></div>;
          })()}
        </div>
      ) : (
        <>
          <header className="bk-top">
            {back ? <button className="bk-back" onClick={back} aria-label="Back">‹</button> : <span className="bk-back ghost" />}
            <h2 style={{ fontFamily: t.font }}>{titles[step]}</h2>
            <span className="bk-dots" aria-label={`Step ${at + 1} of ${flow.length}`}>{flow.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</span>
          </header>
          {info.demo && <p className="bk-demo">Example booking: try it, nothing gets booked.</p>}

          {step === "pro" && (<>
            <div className="bk-pros">
              <button className={`bk-pro ${staff === "" ? "on" : ""}`} onClick={() => { setStaff(""); next(); }}>
                <span className="bk-av ini big any" aria-hidden="true">✂</span>
                <b>Anyone available</b><small>Book with any professional</small>
              </button>
              {people.map((p) => (
                <button key={p.name} className={`bk-pro ${staff === p.name ? "on" : ""}`} onClick={() => { setStaff(p.name); next(); }}>
                  <Avatar p={p} big /><b>{p.name}</b>{p.title && <small>{p.title}</small>}<em>{nextFor(p.name)}</em>
                </button>
              ))}
            </div>
          </>)}

          {step === "svc" && (<>
            {main && (
              <div className="bk-chosen">{services.filter((s) => s.name === main).map((s) => (
                <button key={s.name} className="bk-svc on" onClick={() => { setMain(""); setAddons([]); }} title="Change service">
                  <span className="bk-tick" aria-hidden="true">✓</span><b>{s.name}</b><small>{mins(s.minutes)}</small><span className="bk-price">{s.price || "Ask"}</span>
                </button>
              ))}</div>
            )}
            <div className="bk-svcs">{services.filter((s) => s.name !== main).map((s) => {
              const on = addons.includes(s.name);
              return (
                <button key={s.name} className={`bk-svc ${on ? "on" : ""}`} onClick={() => main ? setAddons(on ? addons.filter((x) => x !== s.name) : [...addons, s.name]) : setMain(s.name)}>
                  {on && <span className="bk-tick" aria-hidden="true">✓</span>}
                  <b>{s.name}</b><small>{mins(s.minutes)}</small>
                  {s.desc && <p>{s.desc}</p>}
                  <span className="bk-price">{main ? (on ? "Added" : `+ ${s.price || "Ask"}`) : s.price || "Ask"}</span>
                </button>
              );
            })}</div>
            {bar("Choose a time", !!main, next)}
          </>)}

          {step === "party" && (<>
            <div className="bk-party">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} className={party === n ? "on" : ""} onClick={() => setParty(n)}>{n}</button>)}</div>
            <p className="bk-small">More than 10? Call us at <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>.</p>
            {bar("Choose a time", true, next)}
          </>)}

          {step === "time" && (<>
            {(staff || picked.length > 0) && <p className="bk-for">{person && <Avatar p={person} />}{[staff && `With ${staff}`, service].filter(Boolean).join(" · ")}</p>}
            <div className="bk-cal">{days.map((d) => {
              const [wd, md] = d.label.split(", ");
              return <button key={d.date} className={date === d.date ? "on" : ""} onClick={() => setDate(d.date)}><b>{(md || "").replace(/^[A-Za-z]+ /, "")}</b><span>{wd.slice(0, 3)}</span></button>;
            })}</div>
            <p className="bk-dayname">{dayLabel}</p>
            <div className="bk-slots">
              {slots === null ? <p className="bk-small">Loading times…</p> : !slots.length ? (
                <div className="bk-none"><p>No openings this day.</p>{days.findIndex((d) => d.date === date) < days.length - 1 && <button className="bk-ghost" onClick={() => setDate(days[days.findIndex((d) => d.date === date) + 1].date)}>Next day ›</button>}</div>
              ) : slots.map((s) => <button key={s.time} className={slot?.time === s.time ? "on" : ""} onClick={() => setSlot(s)}>{s.label}</button>)}
            </div>
            {bar(slot ? `Continue · ${slot.label}` : "Pick a time", !!slot, next)}
          </>)}

          {step === "details" && slot && (<>
            <div className="bk-sum">
              {person ? <Avatar p={person} big /> : <span className="bk-av ini big any" aria-hidden="true">✓</span>}
              <div>
                <b>{dayLabel} at {slot.label}</b>
                <span>{[person?.name && `with ${person.name}`, reservations ? `party of ${party}` : ""].filter(Boolean).join(" · ")}</span>
                {picked.map((s) => <span key={s.name} className="ln">{s.name}<i>{s.price}</i></span>)}
                {total > 0 && <span className="ln tot">Total<i>${total % 1 ? total.toFixed(2) : total}</i></span>}
              </div>
            </div>
            <div className="bk-form">
              <input className="bk-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} name="website" />
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" autoComplete="name" />
              <input value={tel} onChange={(e) => setTel(e.target.value)} placeholder="Phone number" inputMode="tel" autoComplete="tel" />
              <p className="bk-small">We&apos;ll text you a confirmation.</p>
            </div>
            {bar(busy ? "Booking…" : "Confirm booking", !busy && name.trim().length >= 3 && tel.replace(/\D/g, "").length >= 10, confirm)}
          </>)}
          {err && <p className="bk-err">{err}</p>}
        </>
      )}
    </section>
  );
}
