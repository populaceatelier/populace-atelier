"use client";
import { useEffect, useRef, useState } from "react";
import type { RecConfig } from "@/lib/receptionist";

type Voice = { id: string; name: string; gender?: string; accent?: string; preview?: string };
const FALLBACK_VOICES: Voice[] = [{ id: "", name: "Warm woman's voice", gender: "female" }, { id: "", name: "Calm man's voice", gender: "male" }];
const CALENDARS = [["google", "Google Calendar"], ["outlook", "Outlook / Microsoft 365"], ["square", "Square Appointments"], ["booksy", "Booksy"], ["vagaro", "Vagaro"], ["other", "Something else"], ["none", "I don't use one"]];
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"];

function Days({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="rs-days">
      {DAY.map((d, i) => (
        <button key={d} type="button" className={value.includes(i) ? "on" : ""} onClick={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort())}>{d}</button>
      ))}
    </div>
  );
}

// mode "full": first-time setup (step 6). mode "live": the owner's update page.
export default function ReceptionistSetup({ session, mode, onDone }: { session: string; mode: "full" | "live" | "booking"; onDone?: () => void }) {
  const rec = mode === "full";
  const [c, setC] = useState<RecConfig | null>(null);
  const [meta, setMeta] = useState<{ status: string; phone: string; tier: string; minutes: number; googleEmail: string } | null>(null);
  const [autofill, setAutofill] = useState<Partial<RecConfig> | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [calNote, setCalNote] = useState("");
  const [undo, setUndo] = useState<{ label: string; restore: () => void } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("calendar");
    if (q === "connected") setCalNote("✅ Google Calendar connected.");
    if (q === "error") setCalNote("Google didn't connect. Please try again, or tap Help.");
    if (q === "cancelled") setCalNote("Google wasn't connected. Click the button again whenever you're ready.");
    if (q === "unavailable") setCalNote("Calendar connection isn't available right now. Save the rest, and we'll connect it with you. Tap Help.");
    fetch(`/api/receptionist?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((j) => {
      if (j.error) { setErr(j.error); return; }
      setC(j.config); setAutofill(j.autofill || null);
      setMeta({ status: j.status, phone: j.phone, tier: j.tier, minutes: j.minutes, googleEmail: j.googleEmail || "" });
    }).catch(() => setErr("Couldn't load your setup. Please refresh."));
    if (mode === "full") fetch("/api/voices").then((r) => r.json()).then((v) => setVoices(Array.isArray(v) && v.length ? v : FALLBACK_VOICES)).catch(() => setVoices(FALLBACK_VOICES));
  }, [session, mode]);

  if (err && !c) return <p className="note">{err}</p>;
  if (!c) return <p className="small">Loading…</p>;
  const set = <K extends keyof RecConfig>(k: K, v: RecConfig[K]) => setC({ ...c, [k]: v });
  const play = (url?: string) => { if (!url) return; audio.current?.pause(); audio.current = new Audio(url); audio.current.play().catch(() => {}); };
  const byPerson = c.bookingType === "appointments" && c.bookByPerson !== "no";
  const books = c.bookingType === "appointments" || c.bookingType === "reservations";

  async function save() {
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/receptionist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, config: c }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) { setMsg(j.note || (mode === "booking" ? "Saved! Your Book online button is live once your calendar is connected." : mode === "full" ? "Saved! We'll set up your receptionist and text you its number within 1 business day." : "Saved! Your receptionist uses this from its next call.")); onDone?.(); }
    else setErr(j.error || "Couldn't save. Please try again.");
  }

  const Field = (label: string, k: keyof RecConfig, ph = "", area = false) => (
    <label className="rs-field">{label}
      {area ? <textarea rows={2} value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />
            : <input value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />}
    </label>
  );

  const hoursEditor = (
    <>
      <div className="rs-field">Open days<Days value={c.openDays || []} onChange={(v) => set("openDays", v)} /></div>
      <div className="rs-two">
        <label className="rs-field">Opens<input type="time" value={c.openTime} onChange={(e) => set("openTime", e.target.value)} /></label>
        <label className="rs-field">Closes<input type="time" value={c.closeTime} onChange={(e) => set("closeTime", e.target.value)} /></label>
      </div>
    </>
  );

  return (
    <div className="rs">
      {mode === "live" && (
        <>
          <p className="small">These update your receptionist automatically. Leave a box empty when there&apos;s nothing to say.</p>
          {Field("Greeting (what it says when it picks up)", "greeting", "Thanks for calling…", true)}
          {Field("Current promotions or deals", "promos", "e.g. 20% off beard trims through December", true)}
          {Field("Holiday or special hours", "holidayHours", "e.g. Open 9–3 on Dec 24.", true)}
          {Field("Announcements", "announcements", "e.g. We now take walk-ins on Saturdays.", true)}
          <h4>Regular hours</h4>
          {hoursEditor}
        </>
      )}

      {(mode === "full" || mode === "booking") && (
        <>
          {rec && <p className="rec-explain">This also powers the <b>Book online</b> button on your website, so phone and web bookings share one calendar.</p>}
          {autofill && (
            <div className="rs-auto">
              <span><b>We filled this in from your shop&apos;s info.</b> Check it{rec ? ", pick a voice," : ""} and save.</span>
              <button className="btn tiny ghost" onClick={() => { setC({ ...c, ...autofill, voiceId: c.voiceId, voiceLabel: c.voiceLabel }); setMsg("Filled in from your shop's info."); }}>↻ Fill in again</button>
            </div>
          )}

          {mode === "booking" && (
            <label className="rs-checks"><span><input type="checkbox" checked={c.onlineBooking !== "no"} onChange={(e) => set("onlineBooking", e.target.checked ? "yes" : "no")} /> Show a <b>Book online</b> button on my website</span></label>
          )}
          {rec && <>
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
          {Field("What it says when it picks up. Type your own if you like.", "greeting", "Thanks for calling…", true)}
          </>}

          <h4>Your shop</h4>
          {Field("Shop name", "shopName")}
          {Field("Address", "address")}
          {hoursEditor}
          <label className="rs-field">Time zone
            <select value={c.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {ZONES.map((z) => <option key={z} value={z}>{z.split("/")[1].replace("_", " ")}</option>)}
            </select>
          </label>

          <h4>How people book</h4>
          <label className="rs-field">What do callers usually want?
            <select value={c.bookingType} onChange={(e) => set("bookingType", e.target.value)}>
              <option value="appointments">Appointments (barbers, salons, spas, repairs)</option>
              <option value="reservations">Table reservations (restaurants)</option>
              {rec && <option value="orders">Takeout orders</option>}
              {rec && <option value="questions">Mostly questions and messages</option>}
            </select>
          </label>
          {c.bookingType === "appointments" && (
            <div className="rs-field">Do customers book with a specific person?
              <div className="ob-row">
                <label className={`ob-pick ${c.bookByPerson !== "no" ? "on" : ""}`}><input type="radio" checked={c.bookByPerson !== "no"} onChange={() => set("bookByPerson", "yes")} /> Yes, they pick who</label>
                <label className={`ob-pick ${c.bookByPerson === "no" ? "on" : ""}`}><input type="radio" checked={c.bookByPerson === "no"} onChange={() => set("bookByPerson", "no")} /> No, whoever&apos;s free</label>
              </div>
            </div>
          )}
          {byPerson && (
            <>
              <p className="rec-explain">List who customers book by name and when they usually work. Out sick or off? You mark that later on your My receptionist page.</p>
              {c.staff.map((s, i) => {
                const sched = s.sched || { days: c.openDays, start: c.openTime, end: c.closeTime };
                const upd = (v: Partial<typeof s>) => set("staff", c.staff.map((x, j) => (j === i ? { ...x, ...v } : x)));
                return (
                  <div className="rs-staff" key={i}>
                    <div className="rs-row">
                      <input value={s.name} placeholder="Name" onChange={(e) => upd({ name: e.target.value })} />
                      <button className="ob-x" aria-label="Remove" onClick={() => { const prev = c.staff; set("staff", c.staff.filter((_, j) => j !== i)); setUndo({ label: `Removed ${s.name || "staff member"}`, restore: () => setC((cc) => cc && { ...cc, staff: prev }) }); }}>✕</button>
                    </div>
                    <Days value={sched.days} onChange={(v) => upd({ sched: { ...sched, days: v } })} />
                    <div className="rs-row">
                      <input type="time" value={sched.start} onChange={(e) => upd({ sched: { ...sched, start: e.target.value } })} aria-label="Starts" />
                      <span className="small">to</span>
                      <input type="time" value={sched.end} onChange={(e) => upd({ sched: { ...sched, end: e.target.value } })} aria-label="Ends" />
                    </div>
                  </div>
                );
              })}
              <button className="btn tiny ghost" onClick={() => set("staff", [...c.staff, { name: "", days: "" }])}>+ Add staff</button>
            </>
          )}
          {books && !byPerson && (
            <label className="rs-field">{c.bookingType === "reservations" ? "Tables you can book per half hour" : "How many customers can you take at the same time?"}
              <input type="number" min={1} max={200} value={c.capacity} onChange={(e) => set("capacity", e.target.value)} />
            </label>
          )}

          <h4>{c.bookingType === "reservations" || c.bookingType === "orders" ? "Menu highlights (optional)" : "Services"}</h4>
          {c.services.length > 8 && <p className="small">{c.services.length} items loaded from your shop&apos;s info.</p>}
          {c.services.map((s, i) => (
            <div className="rs-row" key={i}>
              <input value={s.name} placeholder="Service" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <input className="rs-sm" value={s.price} placeholder="$ price" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} />
              <input className="rs-sm" value={s.minutes} placeholder="min" inputMode="numeric" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, minutes: e.target.value } : x))} />
              <button className="ob-x" aria-label="Remove" onClick={() => { const prev = c.services; set("services", c.services.filter((_, j) => j !== i)); setUndo({ label: `Removed ${s.name || "service"}`, restore: () => setC((cc) => cc && { ...cc, services: prev }) }); }}>✕</button>
            </div>
          ))}
          <button className="btn tiny ghost" onClick={() => set("services", [...c.services, { name: "", price: "", minutes: "" }])}>+ Add service</button>

          <h4>{rec ? "Calendar and calls" : "Calendar"}</h4>
          <label className="rs-field">Where do you keep bookings?
            <select value={c.calendar} onChange={(e) => set("calendar", e.target.value)}>{CALENDARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          {c.calendar === "google" && books && (
            <div className="rs-cal">
              {meta?.googleEmail ? <b>✅ Google Calendar connected ({meta.googleEmail})</b> : (
                <>
                  <b>Connect Google Calendar</b>
                  <p className="small">Click the button, choose your Google account, and tap <b>Allow</b>. Bookings then go straight into your calendar.</p>
                  <a className="btn" href={`/api/google/connect?session=${encodeURIComponent(session)}`} onClick={() => save()}>Connect Google Calendar</a>
                </>
              )}
              {calNote && <p className="small">{calNote}</p>}
            </div>
          )}
          {c.calendar === "outlook" && books && <p className="rec-explain">Outlook connection is coming soon. Until then, your receptionist takes each booking and alerts you to add it.</p>}
          {["square", "booksy", "vagaro", "other"].includes(c.calendar) && books && (
            <p className="rec-explain">{rec ? "Your receptionist takes each booking" : "Online booking needs Google Calendar for now. Until then, customers call to book. We"} {rec ? "and sends you an instant alert to add it in" : "can help you switch from"} {CALENDARS.find(([v]) => v === c.calendar)?.[1]}.</p>
          )}
          {rec && <>
          <h4>When a caller wants a person</h4>
          <label className="rs-field">Transfer calls to
            <select value={c.transferMode || "desk"} onChange={(e) => set("transferMode", e.target.value)}>
              <option value="desk">Our front desk line (recommended)</option>
              <option value="owner">The owner&apos;s cell</option>
              <option value="never">Nobody, always take a message</option>
            </select>
          </label>
          {(c.transferMode || "desk") === "desk" && Field("Front desk line (your shop's second line, not the main number)", "deskLine", "(555) 555-5555")}
          {(c.transferMode || "desk") !== "never" && Field((c.transferMode || "desk") === "desk" ? "Owner's cell (last resort if the desk doesn't answer, optional)" : "Owner's cell", "ownerCell", "(555) 555-5555")}
          {(c.transferMode || "desk") !== "never" && (
            <div className="rs-checks">
              <label><input type="checkbox" checked={c.askReason !== "no"} onChange={(e) => set("askReason", e.target.checked ? "yes" : "no")} /> Ask what it&apos;s about first, and handle it if it can</label>
              <label><input type="checkbox" checked={c.transferOpenOnly !== "no"} onChange={(e) => set("transferOpenOnly", e.target.checked ? "yes" : "no")} /> Only transfer while we&apos;re open (after hours it takes a message)</label>
            </div>
          )}
          <p className="small">Callers hear hold music while it rings, and if nobody picks up, it takes a message for you.</p>

          <div className="rs-two">
            <label className="rs-field">Send call alerts by
              <select value={c.alertMethod} onChange={(e) => set("alertMethod", e.target.value)}><option value="text">Text</option><option value="email">Email</option></select>
            </label>
            {Field("Alerts go to", "alertContact", c.alertMethod === "email" ? "you@yourshop.com" : "(555) 555-5555")}
          </div>
          <label className="rs-field">When should the receptionist answer?
            <select value={c.forwarding} onChange={(e) => set("forwarding", e.target.value)}>
              <option value="all">Every call, first (recommended)</option>
              <option value="noanswer">Only when nobody picks up</option>
              <option value="busy">When busy or after hours</option>
            </select>
          </label>
          {Field("Area code for your receptionist's number", "areaCode", "e.g. 214")}
          {Field("Anything it should never say or do? (optional)", "neverSay", "e.g. Don't book kids' cuts on Saturdays", true)}
          </>}
        </>
      )}

      {undo && <div className="rs-undo"><span>{undo.label}</span><button className="btn tiny" onClick={() => { undo.restore(); setUndo(null); }}>Undo</button><button className="ob-x" aria-label="Dismiss" onClick={() => setUndo(null)}>✕</button></div>}
      <div className="ob-row">
        <button className="btn" disabled={busy} onClick={save}>{busy ? "Saving…" : mode === "full" ? "Save and set up my receptionist ✓" : mode === "booking" ? "Save online booking ✓" : "Save updates ✓"}</button>
      </div>
      {msg && <p className="ob-ok">{msg}</p>}
      {err && <p className="note">{err}</p>}
      {mode === "full" && meta?.phone && <p className="ob-ok">Your receptionist&apos;s number: <b>{meta.phone}</b></p>}
    </div>
  );
}
