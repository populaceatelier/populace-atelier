"use client";
import HelpChat from "@/components/HelpChat";
import { useMemo, useState } from "react";
import SitePreview from "./SitePreview";
import { TEMPLATES } from "@/lib/templates";
import type { Business, PlanId } from "@/lib/types";

const DEMO_NUMBER = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(555) 555-0100";

export default function Proposal({ biz }: { biz: Business }) {
  const [pick, setPick] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanId>("monthly");
  const [rec, setRec] = useState(false);
  const [staff, setStaff] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [miss, setMiss] = useState(10), [pct, setPct] = useState(50), [price, setPrice] = useState(40);

  const extra = Math.max(0, staff - 3) * 10;
  const today = plan === "monthly" ? 199 + 49 : 449 + 15;
  const monthly = (plan === "monthly" ? 49 : 15) + (rec ? 79 + extra : 0);
  const worth = Math.round(miss * 4.3 * (pct / 100) * price);
  const chosen = useMemo(() => TEMPLATES.find((t) => t.id === pick), [pick]);

  async function checkout() {
    if (!pick) { setMsg("Pick the design you want first."); document.getElementById("designs")?.scrollIntoView({ behavior: "smooth" }); return; }
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: biz.slug, design: pick, plan, receptionist: rec, staff }),
      });
      const j = await r.json().catch(() => ({ error: `Server error (${r.status}). Please try again.` }));
      if (j.url) window.location.href = j.url; else setMsg(j.error || "Checkout isn't available yet.");
    } catch { setMsg("Something went wrong. Please try again."); }
    setBusy(false);
  }

  return (
    <main>
      <section className="band hero-band">
        <div className="wrap">
          <p className="eyebrow">Made for {biz.name}</p>
          <h1>We built {biz.name} six websites. Pick the one that feels like you.</h1>
          <p className="lead">Each design uses your own photos, reviews, services and hours. Choose one, try the receptionist, and you can be live today.</p>
        </div>
      </section>

      <section className="band" id="designs">
        <div className="wrap">
          <h2>Your designs</h2>
          <div className="rail">
            {TEMPLATES.map((t) => (
              <div key={t.id} className={`slide ${pick === t.id ? "sel" : ""}`}>
                <div className="phone"><SitePreview biz={biz} t={t} /></div>
                <div className="slide-row">
                  <b>{t.name}</b>
                  <button className={`btn ${pick === t.id ? "" : "ghost"}`} onClick={() => setPick(t.id)}>
                    {pick === t.id ? "Chosen" : "Choose this one"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap two">
          <div>
            <h2>Your AI receptionist</h2>
            <p>It answers every incoming call 24/7, books into your calendar, texts callers a confirmation, and alerts you after each call. It never makes sales calls.</p>
            <p><b>Call it now:</b> <a href={`tel:${DEMO_NUMBER.replace(/[^\d+]/g, "")}`}>{DEMO_NUMBER}</a></p>
          </div>
          <div className="card">
            <h3>Is it worth it for you?</h3>
            <label>Calls you miss per week <input type="number" min={0} value={miss} onChange={(e) => setMiss(+e.target.value || 0)} /></label>
            <label>% who would have booked <input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(+e.target.value || 0)} /></label>
            <label>Average visit price ($) <input type="number" min={0} value={price} onChange={(e) => setPrice(+e.target.value || 0)} /></label>
            <p className="big">${worth.toLocaleString()} <span>a month in saved bookings (your estimate)</span></p>
          </div>
        </div>
      </section>

      <section className="band" id="plans">
        <div className="wrap">
          <h2>Choose your plan</h2>
          <div className="plans">
            <label className={`plan ${plan === "monthly" ? "on" : ""}`}>
              <input type="radio" name="plan" checked={plan === "monthly"} onChange={() => setPlan("monthly")} />
              <span className="muted">Monthly</span><b>$199 + $49/mo</b>
              <span className="pill">$15 hosting + $34 updates &amp; support</span>
              <span className="small">Cancel any time. Live until the end of your paid month.</span>
            </label>
            <label className={`plan ${plan === "onetime" ? "on" : ""}`}>
              <input type="radio" name="plan" checked={plan === "onetime"} onChange={() => setPlan("onetime")} />
              <span className="muted">One-time</span><b>$449 + $15/mo</b>
              <span className="pill">$15 hosting only</span>
              <span className="small">Own your site forever.</span>
            </label>
          </div>
          <label className="addon">
            <input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} />
            <span><b>Add the AI receptionist, $79/mo.</b> 1 location, 1 number, up to 3 staff calendars.</span>
          </label>
          {rec && (
            <div className="staff">
              Staff on the calendar
              <button className="btn ghost" onClick={() => setStaff(Math.max(1, staff - 1))}>−</button>
              <b>{staff}</b>
              <button className="btn ghost" onClick={() => setStaff(Math.min(20, staff + 1))}>+</button>
              <span className="small">{extra ? `+$${extra}/mo for extra staff` : "Up to 3 included"}</span>
            </div>
          )}
          <div className="chosen">{chosen ? <>You&apos;re buying: <b>the {chosen.name} design</b> for {biz.name}</> : "No design chosen yet. Pick one above."}</div>
          <div className="sum">
            <div><span className="muted">Due today</span><b>${today}</b></div>
            <div><span className="muted">Then monthly</span><b>${monthly}</b></div>
            <button className="btn" disabled={busy} onClick={checkout}>{busy ? "Opening checkout…" : "Continue to checkout"}</button>
          </div>
          {msg && <p className="note">{msg}</p>}
          <p className="small">Have a discount code? Enter it at checkout. Refunds: if it doesn&apos;t work and we can&apos;t fix it within 7 days. See our <a href="/terms">terms</a>.</p>
        </div>
      </section>

      <footer className="band foot">
        <div className="wrap small">Populace Atelier · success@populaceatelier.com · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></div>
      </footer>
      <HelpChat />
    </main>
  );
}
