"use client";
import { useEffect, useState } from "react";
import type { Business } from "@/lib/types";
import ReceptionistSetup from "./ReceptionistSetup";
import ForwardingGuide from "./ForwardingGuide";

type Props = { biz: Business; design: string; designName: string; session: string; siteUrl: string; qrSvg: string; receptionist: boolean; recOnly?: boolean; setupCall?: boolean };

const ALL_STEPS = ["site", "info", "alerts", "domain", "google", "receptionist", "forwarding", "booking"] as const;
type Step = (typeof ALL_STEPS)[number];

export default function Onboarding({ biz, design, designName, session, siteUrl, qrSvg, receptionist, recOnly, setupCall }: Props) {
  const STEPS: readonly Step[] = recOnly ? ["receptionist", "forwarding"] : receptionist ? ALL_STEPS.slice(0, 7) : [...ALL_STEPS.slice(0, 5), "booking"];
  const num = (s: Step) => STEPS.indexOf(s) + 1;
  const has = (s: Step) => STEPS.includes(s);
  const [remind, setRemind] = useState("");
  async function emailLink() {
    setRemind("Sending…");
    const r = await fetch("/api/onboarding/remind", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setRemind(r?.ok ? `Sent to ${j.to}. Pick up anytime from that email or by signing in.` : j.error || "Couldn't send. Bookmark this page instead.");
  }
  const key = "pa-onb-" + session;
  const [done, setDone] = useState<Step[]>([]);
  const [open, setOpen] = useState<Step>(recOnly ? "receptionist" : "site");
  const [alertMethod, setAlertMethod] = useState("email");
  const [alertContact, setAlertContact] = useState("");
  const [domainChoice, setDomainChoice] = useState("free");
  const [domainName, setDomainName] = useState("");
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState({ services: biz.services.map((x) => ({ ...x })), hours: biz.hours, phone: biz.phone, address: biz.address });
  const [editing, setEditing] = useState(false);
  const [undoInfo, setUndoInfo] = useState<{ label: string; prev: { name: string; price: string }[] } | null>(null);
  const [infoMsg, setInfoMsg] = useState("");
  const [savingInfo, setSavingInfo] = useState(false);
  const [extra, setExtra] = useState("");
  const [extraSent, setExtraSent] = useState(false);
  const [gState, setGState] = useState<"manage" | "noaccess" | "none" | "">("");
  const [helpSent, setHelpSent] = useState(false);
  async function askGoogleHelp() {
    const r = await fetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: true, contact: alertContact || "see order " + session.slice(-8), message: `[Google listing help for ${biz.name}] Situation: ${gState || "unsure"}`, page: "/welcome" }) }).catch(() => null);
    if (r?.ok) setHelpSent(true);
  }

  async function saveInfo() {
    setSavingInfo(true); setInfoMsg("");
    const r = await fetch("/api/site-edit", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session, slug: biz.slug, ...info }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setSavingInfo(false);
    if (r?.ok) { setEditing(false); setInfoMsg("Updated! Your live site shows the new info now."); save("info"); }
    else setInfoMsg(j.error || "Couldn't save. Please try again.");
  }
  async function sendExtra() {
    const r = await fetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: true, contact: alertContact || "see order " + session.slice(-8), message: `[Change request for ${biz.name}] ${extra}`, page: "/welcome" }) }).catch(() => null);
    if (r?.ok) { setExtraSent(true); setExtra(""); } else setInfoMsg("That didn't send. Please email success@populaceatelier.com.");
  }
  const setSvc = (i: number, k: "name" | "price", v: string) =>
    setInfo((o) => ({ ...o, services: o.services.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));

  useEffect(() => {
    const apply = (s: { done?: Step[]; alertMethod?: string; alertContact?: string; domainChoice?: string; domainName?: string }) => {
      const d = (s.done || []).filter((x) => STEPS.includes(x));
      setDone(d); setAlertMethod(s.alertMethod || "email"); setAlertContact(s.alertContact || ""); setDomainChoice(s.domainChoice || "free"); setDomainName(s.domainName || "");
      const nextOpen = STEPS.find((x) => !d.includes(x)); if (nextOpen) setOpen(nextOpen);
    };
    try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s) apply(s); } catch {}
    // Progress is also saved on our server, so it follows them to any phone or computer.
    fetch(`/api/onboarding?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((s) => { if (Array.isArray(s.done) && s.done.length) apply(s); }).catch(() => {});
  }, [key, session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(step: Step) {
    const nextDone = done.includes(step) ? done : [...done, step];
    const state = { done: nextDone, alertMethod, alertContact, domainChoice, domainName };
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
    setDone(nextDone);
    const nextOpen = STEPS.find((s) => !nextDone.includes(s));
    if (nextOpen) setOpen(nextOpen);
    setMsg("");
    const r = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: biz.slug, session, design, ...state }) }).catch(() => null);
    if (!r || !r.ok) setMsg("Saved on this device. We couldn't reach the server, so we'll confirm by email.");
  }



  return (
    <div className="ob">
      <div className="ob-top">
        <p className="ob-progress"><b>{Math.round((done.length / STEPS.length) * 100)}% done</b> · {done.length} of {STEPS.length} steps</p>
        <button className="btn tiny ghost" onClick={emailLink}>Finish later: email me this link</button>
      </div>
      <div className="ob-bar"><span style={{ width: `${(done.length / STEPS.length) * 100}%` }} /></div>
      {remind && <p className="small">{remind}</p>}
      {setupCall && (
        <div className="ob-finish" style={{ marginBottom: 14 }}>📞 <b>You added a done-for-you setup call.</b> {process.env.NEXT_PUBLIC_SETUP_CALL_URL
          ? <>Pick a time that works: <a className="btn tiny" href={process.env.NEXT_PUBLIC_SETUP_CALL_URL} target="_blank" rel="noreferrer">Book my setup call</a></>
          : "We'll email you within 1 business day to pick a time."} You can skip the steps below; we&apos;ll do them together.</div>
      )}

      {has("site") && <StepBox open={open} done={done} onOpen={setOpen} id="site" n={num("site")} title="See your website">
        <p>Your {designName} site is already live at this link:</p>
        <p className="ob-link"><a href={siteUrl} target="_blank" rel="noreferrer">{siteUrl.replace(/^https?:\/\//, "")}</a></p>
        <div className="ob-row">
          <a className="btn" href={siteUrl} target="_blank" rel="noreferrer">Open my site</a>
          <a className="btn ghost" href={`sms:?&body=${encodeURIComponent("My new website: " + siteUrl)}`}>Text me the link</a>
        </div>
        <div className="ob-qr">
          <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
          <p className="small"><b>On a computer?</b> Point your phone's camera at this code and tap the link that pops up.</p>
        </div>
        <button className="btn" onClick={() => save("site")}>I&apos;ve looked at it ✓</button>
      </StepBox>}

      {has("info") && <StepBox open={open} done={done} onOpen={setOpen} id="info" n={num("info")} title="Check your info">
        {!editing ? (
          <>
            <p>This is what customers see. Is it all right?</p>
            <ul className="ob-list">
              {info.services.map((x, i) => <li key={i}><span>{x.name}</span><b>{x.price}</b></li>)}
              <li><span>Hours</span><b>{info.hours}</b></li>
              <li><span>Phone</span><b>{info.phone}</b></li>
              <li><span>Address</span><b>{info.address}</b></li>
            </ul>
            <div className="ob-row">
              <button className="btn" onClick={() => save("info")}>Looks right ✓</button>
              <button className="btn ghost" onClick={() => { setEditing(true); setInfoMsg(""); }}>Something&apos;s wrong, fix it</button>
            </div>
          </>
        ) : (
          <>
            <p>Change anything that&apos;s wrong, then save. Your site updates right away. Fixing your info is free.</p>
            <div className="ob-edit">
              {info.services.map((x, i) => (
                <div className="ob-erow" key={i}>
                  <input value={x.name} onChange={(e) => setSvc(i, "name", e.target.value)} placeholder="Service" aria-label="Service name" />
                  <input value={x.price} onChange={(e) => setSvc(i, "price", e.target.value)} placeholder="$0" aria-label="Price" className="ob-price" />
                  <button className="ob-x" aria-label="Remove" onClick={() => { const prev = info.services; setInfo((o) => ({ ...o, services: o.services.filter((_, j) => j !== i) })); setUndoInfo({ label: `Removed ${x.name || "service"}`, prev }); }}>✕</button>
                </div>
              ))}
              <button className="btn tiny ghost" onClick={() => setInfo((o) => ({ ...o, services: [...o.services, { name: "", price: "" }] }))}>+ Add a service</button>
              {undoInfo && <div className="rs-undo"><span>{undoInfo.label}</span><button className="btn tiny" onClick={() => { setInfo((o) => ({ ...o, services: undoInfo.prev })); setUndoInfo(null); }}>Undo</button></div>}
              <label>Hours<input value={info.hours} onChange={(e) => setInfo({ ...info, hours: e.target.value })} /></label>
              <label>Phone<input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} inputMode="tel" /></label>
              <label>Address<input value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></label>
            </div>
            <div className="ob-row">
              <button className="btn" disabled={savingInfo} onClick={saveInfo}>{savingInfo ? "Saving…" : "Save changes ✓"}</button>
              <button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </>
        )}
        {infoMsg && <p className={infoMsg.startsWith("Updated") ? "ob-ok" : "note"}>{infoMsg}</p>}
        <div className="ob-more">
          <p className="small"><b>Want something else changed?</b> New photos, colours, a new section… Tell us and we&apos;ll reply with the price before doing anything.</p>
          {extraSent ? <p className="ob-ok">Sent! We&apos;ll reply within 1 business day.</p> : (
            <div className="ob-row">
              <input className="ob-input" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Use the photo of the front of the shop at the top" />
              <button className="btn ghost" disabled={extra.trim().length < 3} onClick={sendExtra}>Send request</button>
            </div>
          )}
        </div>
      </StepBox>}

      {has("alerts") && <StepBox open={open} done={done} onOpen={setOpen} id="alerts" n={num("alerts")} title="Where should booking requests go?">
        <p>When a customer books or asks a question on your site, we send it to you.</p>
        <div className="ob-row">
          <label className={`ob-pick ${alertMethod === "email" ? "on" : ""}`}><input type="radio" checked={alertMethod === "email"} onChange={() => setAlertMethod("email")} /> Email</label>
          <label className={`ob-pick ${alertMethod === "text" ? "on" : ""}`}><input type="radio" checked={alertMethod === "text"} onChange={() => setAlertMethod("text")} /> Text message</label>
        </div>
        <input className="ob-input" value={alertContact} onChange={(e) => setAlertContact(e.target.value)}
          placeholder={alertMethod === "email" ? "you@yourshop.com" : "(555) 555-5555"} inputMode={alertMethod === "email" ? "email" : "tel"} />
        <button className="btn" disabled={alertContact.trim().length < 5} onClick={() => save("alerts")}>Save ✓</button>
      </StepBox>}

      {has("domain") && <StepBox open={open} done={done} onOpen={setOpen} id="domain" n={num("domain")} title="Your web address">
        <p>Pick one. You can switch later.</p>
        <label className={`ob-pick wide ${domainChoice === "free" ? "on" : ""}`}><input type="radio" checked={domainChoice === "free"} onChange={() => setDomainChoice("free")} />
          <span><b>Use the free link for now.</b> Your site stays at the link in step 1. Good for getting started today.</span></label>
        <label className={`ob-pick wide ${domainChoice === "buy" ? "on" : ""}`}><input type="radio" checked={domainChoice === "buy"} onChange={() => setDomainChoice("buy")} />
          <span><b>Buy one for me.</b> Tell us the name you want (like yourshop.com). We buy it in your name and connect it. You pay only the domain cost, usually $10–20 a year.</span></label>
        <label className={`ob-pick wide ${domainChoice === "have" ? "on" : ""}`}><input type="radio" checked={domainChoice === "have"} onChange={() => setDomainChoice("have")} />
          <span><b>I already own one.</b> Tell us which, and we&apos;ll email you 2 records to copy into GoDaddy, Namecheap or wherever you bought it, with screenshots.</span></label>
        {domainChoice !== "free" && (
          <input className="ob-input" value={domainName} onChange={(e) => setDomainName(e.target.value)} placeholder="yourshop.com" />
        )}
        <button className="btn" disabled={domainChoice !== "free" && domainName.trim().length < 4} onClick={() => save("domain")}>Save ✓</button>
        <p className="small">We&apos;ll email you within 1 business day once it&apos;s connected.</p>
      </StepBox>}

      {has("google") && <StepBox open={open} done={done} onOpen={setOpen} id="google" n={num("google")} title="Add your site to Google">
        <p>This puts a <b>Website</b> button on your Google listing, so people who find you on Google Maps can tap straight to your site. Which fits you?</p>
        <label className={`ob-pick wide ${gState === "manage" ? "on" : ""}`}><input type="radio" checked={gState === "manage"} onChange={() => setGState("manage")} />
          <span><b>I can sign in to my Google listing.</b></span></label>
        <label className={`ob-pick wide ${gState === "noaccess" ? "on" : ""}`}><input type="radio" checked={gState === "noaccess"} onChange={() => setGState("noaccess")} />
          <span><b>My shop is on Google, but I&apos;ve never signed in to it</b> (or someone else set it up).</span></label>
        <label className={`ob-pick wide ${gState === "none" ? "on" : ""}`}><input type="radio" checked={gState === "none"} onChange={() => setGState("none")} />
          <span><b>I don&apos;t have a Google account</b>, or my shop isn&apos;t on Google.</span></label>

        {gState === "manage" && (
          <ol className="ob-ol">
            <li>Open <a href="https://business.google.com/" target="_blank" rel="noreferrer">business.google.com</a> and sign in with the Google account that manages your shop.</li>
            <li>Or search <b>{biz.name}</b> on Google while signed in. Your listing shows an edit panel.</li>
            <li>Tap <b>Edit profile</b>, then <b>Contact</b>.</li>
            <li>In <b>Website</b>, paste: <code>{siteUrl}</code> <button className="btn tiny ghost" onClick={() => navigator.clipboard?.writeText(siteUrl)}>Copy</button></li>
            <li>Tap <b>Save</b>. Google can take a few days to show it.</li>
          </ol>
        )}
        {gState === "noaccess" && (
          <ol className="ob-ol">
            <li>Sign in to Google (or <a href="https://accounts.google.com/signup" target="_blank" rel="noreferrer">make a free Google account</a> first, about 2 minutes).</li>
            <li>Open <a href={`https://www.google.com/maps/search/${encodeURIComponent(biz.name + " " + biz.address)}`} target="_blank" rel="noreferrer">your shop on Google Maps</a>.</li>
            <li>Tap <b>Own this business?</b> or <b>Claim this business</b> on your listing.</li>
            <li>Follow Google&apos;s steps to prove it&apos;s yours. It&apos;s usually a phone call, text, short video or postcard, and can take a few days.</li>
            <li>Once you&apos;re in, add your site: <b>Edit profile → Contact → Website</b>, paste <code>{siteUrl}</code> <button className="btn tiny ghost" onClick={() => navigator.clipboard?.writeText(siteUrl)}>Copy</button>, and Save.</li>
          </ol>
        )}
        {gState === "none" && (
          <ol className="ob-ol">
            <li><a href="https://accounts.google.com/signup" target="_blank" rel="noreferrer">Make a free Google account</a>. Use an email you&apos;ll keep for the business.</li>
            <li>Go to <a href="https://business.google.com/create" target="_blank" rel="noreferrer">business.google.com/create</a> and add <b>{biz.name}</b>. If Google finds your shop already listed, choose it and claim it.</li>
            <li>Enter your address, phone and category, and paste your website: <code>{siteUrl}</code> <button className="btn tiny ghost" onClick={() => navigator.clipboard?.writeText(siteUrl)}>Copy</button></li>
            <li>Verify it&apos;s your business. Google may call, text, ask for a short video or mail a postcard. It can take a few days.</li>
          </ol>
        )}

        <div className="ob-more">
          <p className="small"><b>Want us to help?</b> We&apos;ll walk you through it by phone or email, free.</p>
          {helpSent ? <p className="ob-ok">Got it! We&apos;ll reach out within 1 business day.</p> :
            <button className="btn ghost" onClick={askGoogleHelp}>Help me with Google</button>}
        </div>
        <div className="ob-row">
          <button className="btn" disabled={!gState} onClick={() => save("google")}>{gState === "manage" ? "Done ✓" : "I'll finish this on Google ✓"}</button>
          <button className="btn ghost" onClick={() => save("google")}>Skip for now</button>
        </div>
      </StepBox>}

      {done.length === STEPS.length && (
        <div className="ob-finish">🎉 You&apos;re all set. {recOnly ? "Your receptionist is on its way. We'll email you its number." : <>Your site is live{receptionist ? " and your receptionist is on its way" : ""}. We&apos;ll email you when your domain is connected.</>}</div>
      )}
      {msg && <p className="note">{msg}</p>}

      {receptionist && (
        <StepBox open={open} done={done} onOpen={setOpen} id="receptionist" n={num("receptionist")} title="Set up your AI receptionist">
          <p>Pick its voice and tell it about your shop. About 5 minutes.</p>
          <ReceptionistSetup session={session} mode="full" onDone={() => save("receptionist")} />
          <p className="small">Later, update promotions, holiday hours and announcements any time at <a href={`/my-receptionist?session_id=${encodeURIComponent(session)}`}>My receptionist</a>. Bookmark it.</p>
        </StepBox>
      )}
      {!receptionist && (
        <StepBox open={open} done={done} onOpen={setOpen} id="booking" n={num("booking")} title="Turn on online booking">
          <p>Let customers book on your website. It shows only your real open times and puts each booking in your Google Calendar.</p>
          <ReceptionistSetup session={session} mode="booking" onDone={() => save("booking")} />
          <button className="btn ghost" onClick={() => save("booking")}>Skip for now</button>
        </StepBox>
      )}
      {receptionist && (
        <StepBox open={open} done={done} onOpen={setOpen} id="forwarding" n={num("forwarding")} title="Turn on call forwarding">
          <ForwardingGuide session={session} onDone={() => save("forwarding")} />
        </StepBox>
      )}

      <p className="small ob-save">Bookmark this page to come back to your setup. The link is also in your email, and you can always <a href="/login">sign in</a> to get back here.
        Stuck? Tap <b>Help</b> in the corner, or email success@populaceatelier.com. A person replies within 1 business day.</p>
    </div>
  );
}

// Kept outside the main component so text boxes inside don't lose focus while typing.
function StepBox({ id, n, title, open, done, onOpen, children }:
  { id: Step; n: number; title: string; open: Step; done: Step[]; onOpen: (s: Step) => void; children: React.ReactNode }) {
  const isDone = done.includes(id);
  return (
    <div className={`ob-step ${open === id ? "open" : ""} ${isDone ? "done" : ""}`}>
      <button className="ob-head" onClick={() => onOpen(id)}>
        <span className="ob-num">{isDone ? "✓" : n}</span><span>{title}</span>
      </button>
      {open === id && <div className="ob-body">{children}</div>}
    </div>
  );
}
