"use client";
import { useEffect, useState } from "react";
import type { Business } from "@/lib/types";

type Props = { biz: Business; design: string; designName: string; session: string; siteUrl: string; qrSvg: string; receptionist: boolean };

const STEPS = ["site", "info", "alerts", "domain", "google"] as const;
type Step = (typeof STEPS)[number];

export default function Onboarding({ biz, design, designName, session, siteUrl, qrSvg, receptionist }: Props) {
  const key = "pa-onb-" + session;
  const [done, setDone] = useState<Step[]>([]);
  const [open, setOpen] = useState<Step>("site");
  const [alertMethod, setAlertMethod] = useState("email");
  const [alertContact, setAlertContact] = useState("");
  const [domainChoice, setDomainChoice] = useState("free");
  const [domainName, setDomainName] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || "null");
      if (s) { setDone(s.done || []); setAlertMethod(s.alertMethod || "email"); setAlertContact(s.alertContact || ""); setDomainChoice(s.domainChoice || "free"); setDomainName(s.domainName || ""); }
    } catch {}
  }, [key]);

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

  const change = (what: string) =>
    `mailto:success@populaceatelier.com?subject=${encodeURIComponent(`Change request: ${biz.name}`)}&body=${encodeURIComponent(`Business: ${biz.name}\nSite: ${siteUrl}\n\nWhat should change (${what}):\n`)}`;

  const Step = ({ id, n, title, children }: { id: Step; n: number; title: string; children: React.ReactNode }) => {
    const isDone = done.includes(id);
    return (
      <div className={`ob-step ${open === id ? "open" : ""} ${isDone ? "done" : ""}`}>
        <button className="ob-head" onClick={() => setOpen(id)}>
          <span className="ob-num">{isDone ? "✓" : n}</span><span>{title}</span>
        </button>
        {open === id && <div className="ob-body">{children}</div>}
      </div>
    );
  };

  return (
    <div className="ob">
      <p className="ob-progress">{done.length} of {STEPS.length} done</p>
      <div className="ob-bar"><span style={{ width: `${(done.length / STEPS.length) * 100}%` }} /></div>

      <Step id="site" n={1} title="See your website">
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
      </Step>

      <Step id="info" n={2} title="Check your info">
        <p>This is what customers see. Is it all right?</p>
        <ul className="ob-list">
          {biz.services.map((s) => <li key={s.name}><span>{s.name}</span><b>{s.price}</b></li>)}
          <li><span>Hours</span><b>{biz.hours}</b></li>
          <li><span>Phone</span><b>{biz.phone}</b></li>
          <li><span>Address</span><b>{biz.address}</b></li>
        </ul>
        <div className="ob-row">
          <button className="btn" onClick={() => save("info")}>Looks right ✓</button>
          <a className="btn ghost" href={change("prices, hours or info")}>Something&apos;s wrong, request a change</a>
        </div>
        <p className="small">Fixing wrong info from your Google listing is free. Changes you want on top are priced in your <a href="/terms">terms</a>.</p>
      </Step>

      <Step id="alerts" n={3} title="Where should booking requests go?">
        <p>When a customer books or asks a question on your site, we send it to you.</p>
        <div className="ob-row">
          <label className={`ob-pick ${alertMethod === "email" ? "on" : ""}`}><input type="radio" checked={alertMethod === "email"} onChange={() => setAlertMethod("email")} /> Email</label>
          <label className={`ob-pick ${alertMethod === "text" ? "on" : ""}`}><input type="radio" checked={alertMethod === "text"} onChange={() => setAlertMethod("text")} /> Text message</label>
        </div>
        <input className="ob-input" value={alertContact} onChange={(e) => setAlertContact(e.target.value)}
          placeholder={alertMethod === "email" ? "you@yourshop.com" : "(555) 555-5555"} inputMode={alertMethod === "email" ? "email" : "tel"} />
        <button className="btn" disabled={alertContact.trim().length < 5} onClick={() => save("alerts")}>Save ✓</button>
      </Step>

      <Step id="domain" n={4} title="Your web address">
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
      </Step>

      <Step id="google" n={5} title="Add your site to Google">
        <p>This puts a <b>Website</b> button on your Google listing. It takes about 2 minutes.</p>
        <ol className="ob-ol">
          <li>Open <a href="https://business.google.com/" target="_blank" rel="noreferrer">business.google.com</a> and sign in with the Google account that manages your shop.</li>
          <li>Or search <b>{biz.name}</b> on Google while signed in. Your listing shows an edit panel.</li>
          <li>Tap <b>Edit profile</b>, then <b>Contact</b>.</li>
          <li>In <b>Website</b>, paste: <code>{siteUrl}</code> <button className="btn tiny ghost" onClick={() => navigator.clipboard?.writeText(siteUrl)}>Copy</button></li>
          <li>Tap <b>Save</b>. Google can take a few days to show it.</li>
        </ol>
        <p className="small">Don&apos;t manage your Google listing, or can&apos;t get in? <a href={change("help with Google listing")}>Email us</a> and we&apos;ll walk you through it.</p>
        <button className="btn" onClick={() => save("google")}>Done ✓</button>
      </Step>

      {done.length === STEPS.length && (
        <div className="ob-finish">🎉 You&apos;re all set. Your site is live. We&apos;ll email you when your domain is connected.</div>
      )}
      {msg && <p className="note">{msg}</p>}

      {receptionist && (
        <div className="ob-rec">
          <h3>Your AI receptionist is next</h3>
          <p>We&apos;ll email you a short form within 1 business day asking for: your services and prices, your hours, who works which days, which calendar you use (Google, Square, Booksy and others), and who gets alerts. Then we set up your number and do 3 test calls with you.</p>
        </div>
      )}

      <p className="small ob-save">Bookmark this page to come back to your setup. The link is also in your receipt email.
        Stuck? Email <a href="mailto:success@populaceatelier.com">success@populaceatelier.com</a> and a person replies within 1 business day.</p>
    </div>
  );
}
