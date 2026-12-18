"use client";
import { useEffect, useRef, useState } from "react";
import type { RecConfig } from "@/lib/receptionist";

type Voice = { id: string; name: string; gender?: string; accent?: string; preview?: string };
const FALLBACK_VOICES: Voice[] = [
  { id: "", name: "Warm woman's voice", gender: "female" },
  { id: "", name: "Calm man's voice", gender: "male" },
];
const CALENDARS = [["google", "Google Calendar"], ["outlook", "Outlook / Microsoft 365"], ["square", "Square Appointments"], ["booksy", "Booksy"], ["vagaro", "Vagaro"], ["other", "Something else"], ["none", "I don't use one"]];

// mode "full": first-time setup (step 6). mode "live": the owner's update page.
export default function ReceptionistSetup({ session, mode, onDone }: { session: string; mode: "full" | "live"; onDone?: () => void }) {
  const [c, setC] = useState<RecConfig | null>(null);
  const [meta, setMeta] = useState<{ status: string; phone: string; tier: string; minutes: number } | null>(null);
  const [autofill, setAutofill] = useState<Partial<RecConfig> | null>(null);
  const [cal, setCal] = useState({ apiKey: "", eventTypeId: "" });
  const [calConnected, setCalConnected] = useState(false);
  const [calTypes, setCalTypes] = useState<{ id: number; title: string; minutes: number | null }[]>([]);
  const [calMsg, setCalMsg] = useState("");
  async function findTypes() {
    setCalMsg("Looking…"); setCalTypes([]);
    const r = await fetch("/api/cal-event-types", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, apiKey: cal.apiKey }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok && Array.isArray(j.types)) {
      setCalTypes(j.types);
      if (j.types.length === 1) { setCal((o) => ({ ...o, eventTypeId: String(j.types[0].id) })); setCalMsg(`Found "${j.types[0].title}". Now hit Save below.`); }
      else setCalMsg("Pick the booking link for your receptionist, then hit Save below.");
    } else setCalMsg(j.error || "Couldn't find your booking links.");
  }
  const [voices, setVoices] = useState<Voice[]>([]);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch(`/api/receptionist?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((j) => {
      if (j.error) { setErr(j.error); return; }
      setC(j.config); setAutofill(j.autofill || null); setCalConnected(!!j.calConnected); if (j.calEventTypeId) setCal((o) => ({ ...o, eventTypeId: String(j.calEventTypeId) })); setMeta({ status: j.status, phone: j.phone, tier: j.tier, minutes: j.minutes });
    }).catch(() => setErr("Couldn't load your setup. Please refresh."));
    if (mode === "full") fetch("/api/voices").then((r) => r.json()).then((v) => setVoices(Array.isArray(v) && v.length ? v : FALLBACK_VOICES)).catch(() => setVoices(FALLBACK_VOICES));
  }, [session, mode]);

  if (err && !c) return <p className="note">{err}</p>;
  if (!c) return <p className="small">Loading…</p>;
  const set = <K extends keyof RecConfig>(k: K, v: RecConfig[K]) => setC({ ...c, [k]: v });
  const play = (url?: string) => { if (!url) return; audio.current?.pause(); audio.current = new Audio(url); audio.current.play().catch(() => {}); };

  async function save() {
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/receptionist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, config: c, cal: cal.apiKey || cal.eventTypeId ? cal : undefined }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok && cal.apiKey && cal.eventTypeId) { setCalConnected(true); setCal((o) => ({ ...o, apiKey: "" })); }
    if (r?.ok) { setMsg(j.note || (mode === "full" ? "Saved! We'll set up your receptionist and text you its number within 1 business day." : "Saved! Your receptionist uses this from its next call.")); onDone?.(); }
    else setErr(j.error || "Couldn't save. Please try again.");
  }

  const Field = (label: string, k: keyof RecConfig, ph = "", area = false) => (
    <label className="rs-field">{label}
      {area ? <textarea rows={2} value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />
            : <input value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />}
    </label>
  );

  return (
    <div className="rs">
      {mode === "live" && (
        <>
          <p className="small">These update your receptionist automatically. Leave a box empty when there's nothing to say.</p>
          {Field("Current promotions or deals", "promos", "e.g. 20% off beard trims through December", true)}
          {Field("Holiday or special hours", "holidayHours", "e.g. Closed Dec 25 and Jan 1. Open 9–3 on Dec 24.", true)}
          {Field("Announcements", "announcements", "e.g. We now take walk-ins on Saturdays.", true)}
          {Field("Regular hours", "hours", "Tue–Sat 9am–7pm")}
        </>
      )}

      {mode === "full" && (
        <>
          {autofill && (
            <div className="rs-auto">
              <span><b>We filled this in from your shop's info</b>: name, address, hours, services and prices. Check it, pick a voice, and save.</span>
              <button className="btn tiny ghost" onClick={() => { setC({ ...c, ...autofill, voiceId: c.voiceId, voiceLabel: c.voiceLabel, greeting: c.greeting || (autofill.greeting as string) }); setMsg("Filled in from your shop's info."); }}>↻ Fill in from my shop&apos;s info</button>
            </div>
          )}
          <h4>Voice</h4>
          <div className="rs-voices">
            {voices.map((v, i) => (
              <div key={(v.id || v.name) + i} className={`rs-voice ${c.voiceId === v.id && c.voiceLabel === v.name ? "on" : ""}`}>
                <button className="rs-pick" onClick={() => setC({ ...c, voiceId: v.id, voiceLabel: v.name })}>
                  <b>{v.name}</b><span className="small">{v.gender === "female" ? "Woman" : v.gender === "male" ? "Man" : ""}{v.accent ? ` · ${v.accent}` : ""}</span>
                </button>
                {v.preview && <button className="btn tiny ghost" onClick={() => play(v.preview)}>▶ Play</button>}
              </div>
            ))}
          </div>

          <h4>Greeting</h4>
          {Field("What it says when it picks up", "greeting", "", true)}

          <h4>Your shop</h4>
          {Field("Shop name", "shopName")}
          {Field("Address", "address")}
          <div className="rs-two">{Field("Hours", "hours", "Tue–Sat 9am–7pm")}{Field("Closed on", "closed", "Sunday, Monday")}</div>
          {Field("Walk-ins", "walkIns", "e.g. Welcome when a chair is open")}
          <label className="rs-field">Time zone
            <select value={c.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"].map((z) => <option key={z} value={z}>{z.replace("America/", "").replace("_", " ")}</option>)}
            </select>
          </label>

          <h4>How people book</h4>
          <label className="rs-field">What do callers usually want?
            <select value={c.bookingType} onChange={(e) => set("bookingType", e.target.value)}>
              <option value="appointments">Appointments (barbers, salons, spas, repairs)</option>
              <option value="reservations">Table reservations (restaurants)</option>
              <option value="orders">Takeout orders</option>
              <option value="questions">Mostly questions and messages</option>
            </select>
          </label>
          {c.bookingType === "appointments" && (
            <div className="rs-field">Do customers book with a specific person? <span className="small">(e.g. &quot;I want my cut with Marcus&quot;)</span>
              <div className="ob-row">
                <label className={`ob-pick ${c.bookByPerson !== "no" ? "on" : ""}`}><input type="radio" checked={c.bookByPerson !== "no"} onChange={() => set("bookByPerson", "yes")} /> Yes, they pick who</label>
                <label className={`ob-pick ${c.bookByPerson === "no" ? "on" : ""}`}><input type="radio" checked={c.bookByPerson === "no"} onChange={() => set("bookByPerson", "no")} /> No, whoever&apos;s free</label>
              </div>
            </div>
          )}
          {c.bookingType === "appointments" && c.bookByPerson !== "no" && (
            <>
              <p className="rec-explain">List who customers book by name. Days optional.</p>
              {c.staff.map((s, i) => (
                <div className="rs-row" key={i}>
                  <input value={s.name} placeholder="Name" onChange={(e) => set("staff", c.staff.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                  <input value={s.days} placeholder="Days, e.g. Tue–Fri" list="rs-days" onChange={(e) => set("staff", c.staff.map((x, j) => j === i ? { ...x, days: e.target.value } : x))} />
                  <button className="ob-x" aria-label="Remove" onClick={() => set("staff", c.staff.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
              <datalist id="rs-days"><option value="Schedule varies" /><option value="Mon–Fri" /><option value="Tue–Sat" /><option value="Weekends" /></datalist>
              <button className="btn tiny ghost" onClick={() => set("staff", [...c.staff, { name: "", days: "" }])}>+ Add staff</button>
            </>
          )}

          <h4>{c.bookingType === "reservations" || c.bookingType === "orders" ? "Menu highlights (optional)" : "Services"}</h4>
          {c.services.length > 8 && <p className="small">{c.services.length} items loaded from your shop&apos;s info.</p>}
          {c.services.map((s, i) => (
            <div className="rs-row" key={i}>
              <input value={s.name} placeholder="Service" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <input className="rs-sm" value={s.price} placeholder="$ price" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} />
              <input className="rs-sm" value={s.minutes} placeholder="min" inputMode="numeric" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, minutes: e.target.value } : x))} />
              <button className="ob-x" aria-label="Remove" onClick={() => set("services", c.services.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
          <button className="btn tiny ghost" onClick={() => set("services", [...c.services, { name: "", price: "", minutes: "" }])}>+ Add service</button>

          <h4>Calendar and calls</h4>
          <label className="rs-field">Where do you keep bookings?
            <select value={c.calendar} onChange={(e) => set("calendar", e.target.value)}>{CALENDARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          {(c.calendar === "google" || c.calendar === "outlook") && c.bookingType !== "orders" && c.bookingType !== "questions" && (
            <div className="rs-cal">
              <b>{calConnected ? "✅ Calendar connected" : "Connect your calendar (about 10 min)"}</b>
              {!calConnected && <p className="small">So bookings land straight in your {c.calendar === "outlook" ? "Outlook" : "Google"} calendar and never double-book. Stuck? Tap Help and we&apos;ll do it with you.</p>}
              <ol className="ob-ol">
                <li>Go to <a href="https://app.cal.com/signup" target="_blank" rel="noreferrer">cal.com</a> and sign up free with <b>Continue with {c.calendar === "outlook" ? "Microsoft" : "Google"}</b>. Allow it to see your calendar.</li>
                <li>Left menu <b>Availability</b>: set your opening hours and Save.</li>
                <li>Left menu <b>Links → + New</b> (not &quot;Events&quot;): name it &quot;{c.services[0]?.name || "Appointment"}&quot;, pick the length, Continue. Under Location, remove Cal Video and add <b>In person</b> with your address. Save.</li>
                                <li><b>Settings → Developer → API keys → + New</b>, set it to never expire, and copy the key (starts with <code>cal_live_</code>).</li>
              </ol>
              <label className="rs-field">Cal.com API key<input type="password" autoComplete="off" value={cal.apiKey} placeholder={calConnected ? "Saved (paste a new one to replace)" : "cal_live_…"} onChange={(e) => setCal({ ...cal, apiKey: e.target.value })} /></label>
              <div className="ob-row"><button className="btn tiny ghost" disabled={cal.apiKey.trim().length < 12} onClick={findTypes}>Find my booking links</button></div>
              {calTypes.length > 1 && (
                <div className="rs-voices">
                  {calTypes.map((t) => (
                    <button key={t.id} className={`rs-voice ${cal.eventTypeId === String(t.id) ? "on" : ""}`} onClick={() => setCal({ ...cal, eventTypeId: String(t.id) })}>
                      <b>{t.title}</b>{t.minutes ? <span className="small">{t.minutes} min</span> : null}
                    </button>
                  ))}
                </div>
              )}
              {calMsg && <p className="small">{calMsg}</p>}
              <details className="small"><summary>Enter the event ID yourself</summary>
                <input className="ob-input" inputMode="numeric" value={cal.eventTypeId} placeholder="e.g. 1234567" onChange={(e) => setCal({ ...cal, eventTypeId: e.target.value.replace(/\D/g, "") })} />
              </details>
            </div>
          )}
          {["square", "booksy", "vagaro", "other"].includes(c.calendar) && (
            <p className="rec-explain">Your receptionist takes each booking and sends you an instant alert to add it in {CALENDARS.find(([v]) => v === c.calendar)?.[1]}.</p>
          )}
          {Field("Owner's cell (for \"talk to a person\")", "ownerCell", "(555) 555-5555")}
          <div className="rs-two">
            <label className="rs-field">Send call alerts by
              <select value={c.alertMethod} onChange={(e) => set("alertMethod", e.target.value)}><option value="text">Text</option><option value="email">Email</option></select>
            </label>
            {Field("Alerts go to", "alertContact", c.alertMethod === "email" ? "you@yourshop.com" : "(555) 555-5555")}
          </div>
          <label className="rs-field">When should the receptionist answer?
            <select value={c.forwarding} onChange={(e) => set("forwarding", e.target.value)}>
              <option value="noanswer">When nobody picks up (recommended)</option>
              <option value="busy">When busy or after hours</option>
              <option value="all">Every call</option>
            </select>
          </label>
          {Field("Area code for your receptionist's number", "areaCode", "e.g. 214")}
          {Field("Anything it should never say or do? (optional)", "neverSay", "e.g. Don't book kids' cuts on Saturdays", true)}
        </>
      )}

      <div className="ob-row">
        <button className="btn" disabled={busy} onClick={save}>{busy ? "Saving…" : mode === "full" ? "Save and set up my receptionist ✓" : "Save updates ✓"}</button>
      </div>
      {msg && <p className="ob-ok">{msg}</p>}
      {err && <p className="note">{err}</p>}
      {mode === "full" && meta?.phone && <p className="ob-ok">Your receptionist's number: <b>{meta.phone}</b></p>}
    </div>
  );
}
