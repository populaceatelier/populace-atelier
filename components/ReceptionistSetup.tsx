"use client";
import { useEffect, useRef, useState } from "react";
import type { RecConfig } from "@/lib/receptionist";
import { MenuImport, StaffInvite } from "./SetupTools";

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
// mode "section": one topic at a time inside the owner app (voice, hours, team, calendar, transfers).
export type SetupSection = "voice" | "hours" | "team" | "calendar" | "transfers";
export default function ReceptionistSetup({ session, mode, onDone, section }: { session: string; mode: "full" | "live" | "booking" | "section"; onDone?: () => void; section?: SetupSection }) {
  const show = (k: SetupSection) => mode !== "section" || section === k;
  const rec = mode === "full" || mode === "section";
  const [c, setC] = useState<RecConfig | null>(null);
  const [meta, setMeta] = useState<{ status: string; phone: string; tier: string; minutes: number; googleEmail: string } | null>(null);
  const [autofill, setAutofill] = useState<Partial<RecConfig> | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [calNote, setCalNote] = useState("");
  const [undo, setUndo] = useState<{ label: string; restore: () => void } | null>(null);
  const [review, setReview] = useState(false); // first visit: one-screen "Looks good" check

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("calendar");
    if (q === "connected") setCalNote("✅ Google Calendar connected.");
    if (q === "error") setCalNote("Google didn't connect. Please try again, or tap Help.");
    if (q === "cancelled") setCalNote("Google wasn't connected. Click the button again whenever you're ready.");
    if (q === "unavailable") setCalNote("Calendar connection isn't available right now. Save the rest, and we'll connect it with you. Tap Help.");
    fetch(`/api/receptionist?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((j) => {
      if (j.error) { setErr(j.error); return; }
      setC(j.config); setAutofill(j.autofill || null);
      if (j.status === "new" && mode !== "live" && mode !== "section") setReview(true);
      setMeta({ status: j.status, phone: j.phone, tier: j.tier, minutes: j.minutes, googleEmail: j.googleEmail || "" });
    }).catch(() => setErr("Couldn't load your setup. Please refresh."));
    if (mode === "full") fetch("/api/voices").then((r) => r.json()).then((v) => setVoices(Array.isArray(v) && v.length ? v : FALLBACK_VOICES)).catch(() => setVoices(FALLBACK_VOICES));
  }, [session, mode]);

  // Pick the featured voice by default, so owners can skip choosing.
  useEffect(() => {
    if (c && !c.voiceId && voices.length && voices[0].id) setC({ ...c, voiceId: voices[0].id, voiceLabel: voices[0].name });
  }, [voices, c]);

  if (err && !c) return <p className="note">{err}</p>;
  if (!c) return <p className="small">Loading…</p>;
  const set = <K extends keyof RecConfig>(k: K, v: RecConfig[K]) => setC({ ...c, [k]: v });
  const play = (url?: string) => { if (!url) return; audio.current?.pause(); audio.current = new Audio(url); audio.current.play().catch(() => {}); };
  const byPerson = c.bookingType === "appointments" && c.bookByPerson !== "no";
  const books = c.bookingType === "appointments" || c.bookingType === "reservations";

  async function save(): Promise<boolean> {
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/receptionist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, config: c }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) { setMsg(j.note || (mode === "booking" ? "Saved! Your Book online button is live once your calendar is connected." : mode === "full" ? "Saved! We'll set up your receptionist and text you its number within 1 business day." : "Saved! Your receptionist uses this from its next call.")); onDone?.(); return true; }
    setErr(j.error || "Couldn't save. Please try again."); return false;
  }

  const Field = (label: string, k: keyof RecConfig, ph = "", area = false) => (
    <label className="rs-field">{label}
      {area ? <textarea rows={2} value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />
            : <input value={c[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value as never)} />}
    </label>
  );

  const calBlock = (
    <>
{c.calendar === "google" && books && (
            <div className="rs-cal">
              {meta?.googleEmail ? <b>✅ Google Calendar connected ({meta.googleEmail})</b> : (
                <>
                  <b>Connect Google Calendar</b>
                  <p className="small">Click the button, choose your Google account, and tap <b>Allow</b>. Bookings then go straight into your calendar.</p>
                  <a className="btn" href={`/api/google/connect?session=${encodeURIComponent(session)}`} onClick={async (e) => { e.preventDefault(); const href = e.currentTarget.href; const ok = await save(); if (ok) location.href = href; }}>{busy ? "Saving first…" : "Connect Google Calendar"}</a>
                </>
              )}
              {calNote && <p className="small">{calNote}</p>}
            </div>
          )}
    </>
  );
  const DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const t12 = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`; };
  const reviewView = (
    <div className="rs-review">
      <p className="rec-explain"><b>We set this up for you from your shop&apos;s info.</b> Check it and tap Looks good. You can change anything later.</p>
      <ul className="ob-list">
        <li><span>Shop</span><b>{c.shopName}</b></li>
        <li><span>Open</span><b>{(c.openDays || []).map((d) => DAYN[d]).join(", ") || "—"} · {t12(c.openTime)}–{t12(c.closeTime)}</b></li>
        <li><span>Bookings</span><b>{c.bookingType === "reservations" ? `Table reservations (${c.seatMinutes || 90} min each)` : c.bookingType === "appointments" ? (byPerson ? `With a specific person (${c.staff.filter((x) => x.name).length || "add"} staff)` : "With whoever's free") : c.bookingType === "orders" ? "Takeout orders" : "Questions and messages"}</b></li>
        <li><span>{c.bookingType === "reservations" ? "Menu" : "Services"}</span><b>{c.services.length} with prices{c.bookingType === "appointments" ? " and times" : ""}</b></li>
        {rec && <li><span>Voice</span><b>{c.voiceLabel || "Default"}</b></li>}
        {rec && <li><span>Greeting</span><b>&ldquo;{c.greeting}&rdquo;</b></li>}
      </ul>
      {c.bookingType === "appointments" && c.services.length > 0 && <p className="small">{c.services.slice(0, 6).map((x) => `${x.name} ${x.price} · ${x.minutes || "30"} min`).join("  |  ")}{c.services.length > 6 ? "  …" : ""}</p>}
      {byPerson && !c.staff.some((x) => x.name) && <p className="note">Add who customers book with: tap Change something below.</p>}
      {rec && (
        <div className="rs-two">
          {Field("Text call alerts to (your cell)", "alertContact", "(555) 555-5555")}
          {Field("Front desk line for transfers (optional)", "deskLine", "(555) 555-5555")}
        </div>
      )}
      {calBlock}
      <div className="ob-row">
        <button className="btn" disabled={busy || (rec && c.alertContact.trim().length < 7)} onClick={() => save()}>{busy ? "Saving…" : "Looks good ✓"}</button>
        <button className="btn ghost" onClick={() => setReview(false)}>Change something</button>
      </div>
      {rec && c.alertContact.trim().length < 7 && <p className="small">Add your cell so you get a text after each call.</p>}
    </div>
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
          <h4 id="hours">Regular hours</h4>
          {hoursEditor}
        </>
      )}

      {(mode === "full" || mode === "booking") && review && reviewView}
      {(mode === "full" || mode === "booking" || mode === "section") && !review && (
        <>
          {rec && (mode !== "section" || section === "calendar") && <p className="rec-explain">This also powers the <b>Book online</b> button on your website, so phone and web bookings share one calendar.</p>}
          {autofill && mode !== "section" && (
            <div className="rs-auto">
              <span><b>We filled this in from your shop&apos;s info.</b> Check it{rec ? ", pick a voice," : ""} and save.</span>
              <button className="btn tiny ghost" onClick={() => { setC({ ...c, ...autofill, voiceId: c.voiceId, voiceLabel: c.voiceLabel }); setMsg("Filled in from your shop's info."); }}>↻ Fill in again</button>
            </div>
          )}

          {mode === "booking" && (
            <label className="rs-checks"><span><input type="checkbox" checked={c.onlineBooking !== "no"} onChange={(e) => set("onlineBooking", e.target.checked ? "yes" : "no")} /> Show a <b>Book online</b> button on my website</span></label>
          )}
          {rec && show("voice") && <>
          <h4 id="voice">Voice</h4>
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

          <h4 id="greeting">Greeting</h4>
          {Field("What it says when it picks up. Type your own if you like.", "greeting", "Thanks for calling…", true)}
          {mode === "section" && <>
            <h4>Things to mention</h4>
            {Field("Current promotions or deals", "promos", "e.g. 20% off beard trims through December", true)}
            {Field("Announcements", "announcements", "e.g. We now take walk-ins on Saturdays.", true)}
            {Field("Anything it should never say or do?", "neverSay", "e.g. Don't book kids' cuts on Saturdays", true)}
          </>}
          </>}

          {show("hours") && <>
          <h4>Your shop</h4>
          {Field("Shop name", "shopName")}
          {Field("Address", "address")}
          {hoursEditor}
          <label className="rs-field">Time zone
            <select value={c.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {ZONES.map((z) => <option key={z} value={z}>{z.split("/")[1].replace("_", " ")}</option>)}
            </select>
          </label>
          {mode === "section" && Field("Holiday or special hours", "holidayHours", "e.g. Open 9–3 on Dec 24.", true)}
          </>}

          {show("team") && <>
          <h4 id="team">How people book</h4>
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
                      <input value={s.title || ""} placeholder="Title (optional), e.g. Master barber" onChange={(e) => upd({ title: e.target.value })} />
                      <button className="ob-x" aria-label="Remove" onClick={() => { const prev = c.staff; set("staff", c.staff.filter((_, j) => j !== i)); setUndo({ label: `Removed ${s.name || "staff member"}`, restore: () => setC((cc) => cc && { ...cc, staff: prev }) }); }}>✕</button>
                    </div>
                    <input value={s.photo || ""} placeholder="Photo link for the website (optional), https://…" onChange={(e) => upd({ photo: e.target.value.trim() })} />
                    <Days value={sched.days} onChange={(v) => upd({ sched: { ...sched, days: v } })} />
                    {meta?.status !== "new" && s.name && <StaffInvite session={session} name={s.name} shop={c.shopName} />}
                    <div className="rs-row">
                      <input type="time" value={sched.start} onChange={(e) => upd({ sched: { ...sched, start: e.target.value } })} aria-label="Starts" />
                      <span className="small">to</span>
                      <input type="time" value={sched.end} onChange={(e) => upd({ sched: { ...sched, end: e.target.value } })} aria-label="Ends" />
                    </div>
                  </div>
                );
              })}
              <button className="btn tiny ghost" onClick={() => set("staff", [...c.staff, { name: "", days: "" }])}>+ Add staff</button>
              <p className="small">Tip: after you save, text each person a link so they set their own days and hours.</p>
            </>
          )}
          {c.bookingType === "reservations" && (
            <label className="rs-field">How long is a table usually kept? (minutes)
              <input type="number" min={30} max={240} step={15} value={c.seatMinutes || "90"} onChange={(e) => set("seatMinutes", e.target.value)} />
            </label>
          )}
          {books && !byPerson && (
            <label className="rs-field">{c.bookingType === "reservations" ? "Tables you can book per half hour" : "How many customers can you take at the same time?"}
              <input type="number" min={1} max={200} value={c.capacity} onChange={(e) => set("capacity", e.target.value)} />
            </label>
          )}

          </>}
          {show("hours") && <>
          <h4 id="services">{c.bookingType === "reservations" || c.bookingType === "orders" ? "Menu highlights (optional)" : "Services"}</h4>
          {c.services.length > 8 && <p className="small">{c.services.length} items loaded from your shop&apos;s info.</p>}
          {c.services.map((s, i) => (
            <div key={i}>
            <div className="rs-row">
              <input value={s.name} placeholder="Service" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <input className="rs-sm" value={s.price} placeholder="$ price" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} />
              <input className="rs-sm" value={s.minutes} placeholder="auto" inputMode="numeric" title="Minutes. Leave blank and we pick a typical time." onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, minutes: e.target.value } : x))} />
              <button className="ob-x" aria-label="Remove" onClick={() => { const prev = c.services; set("services", c.services.filter((_, j) => j !== i)); setUndo({ label: `Removed ${s.name || "service"}`, restore: () => setC((cc) => cc && { ...cc, services: prev }) }); }}>✕</button>
            </div>
            {s.name && <input className="rs-desc" value={s.desc || ""} maxLength={160} placeholder="Short description for online booking (optional)" onChange={(e) => set("services", c.services.map((x, j) => j === i ? { ...x, desc: e.target.value } : x))} />}
            </div>
          ))}
          <div className="ob-row">
            <button className="btn tiny ghost" onClick={() => set("services", [...c.services, { name: "", price: "", minutes: "" }])}>+ Add service</button>
            <MenuImport session={session} trade={c.trade} onAdd={(items, replace) => { const prev = c.services; set("services", replace ? items : [...c.services, ...items]); setUndo({ label: replace ? `Replaced with ${items.length} services` : `Added ${items.length} services`, restore: () => setC((cc) => cc && { ...cc, services: prev }) }); }} />
          </div>
          {c.bookingType === "appointments" && <p className="small">Leave times blank and we fill in typical lengths (haircut 30 min, fade 45, color 2 hrs…).</p>}

          </>}
          {show("calendar") && <>
          <h4 id="calendar">{rec && mode !== "section" ? "Calendar and calls" : "Calendar"}</h4>
          <label className="rs-field">Where do you keep bookings?
            <select value={c.calendar} onChange={(e) => set("calendar", e.target.value)}>{CALENDARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          {calBlock}
          {c.calendar === "outlook" && books && <p className="rec-explain">Outlook connection is coming soon. Until then, your receptionist takes each booking and alerts you to add it.</p>}
          {["square", "booksy", "vagaro", "other"].includes(c.calendar) && books && (
            <p className="rec-explain">{rec ? "Your receptionist takes each booking" : "Online booking needs Google Calendar for now. Until then, customers call to book. We"} {rec ? "and sends you an instant alert to add it in" : "can help you switch from"} {CALENDARS.find(([v]) => v === c.calendar)?.[1]}.</p>
          )}
          </>}
          {rec && show("transfers") && <>
          <h4 id="transfers">When a caller wants a person</h4>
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
          {mode !== "section" && Field("Area code for your receptionist's number", "areaCode", "e.g. 214")}
          {mode !== "section" && Field("Anything it should never say or do? (optional)", "neverSay", "e.g. Don't book kids' cuts on Saturdays", true)}
          </>}
        </>
      )}

      {undo && <div className="rs-undo"><span>{undo.label}</span><button className="btn tiny" onClick={() => { undo.restore(); setUndo(null); }}>Undo</button><button className="ob-x" aria-label="Dismiss" onClick={() => setUndo(null)}>✕</button></div>}
      {!review && <div className="ob-row">
        <button className="btn" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : mode === "full" ? "Save and set up my receptionist ✓" : mode === "booking" ? "Save online booking ✓" : "Save updates ✓"}</button>
      </div>}
      {msg && <p className="ob-ok">{msg}</p>}
      {err && <p className="note">{err}</p>}
      {mode === "full" && meta?.phone && <p className="ob-ok">Your receptionist&apos;s number: <b>{meta.phone}</b></p>}
    </div>
  );
}
