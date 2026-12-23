"use client";
import LegalFooter from "./LegalFooter";
import HelpChat from "@/components/HelpChat";
import { useEffect, useMemo, useState } from "react";
import DesignViewer from "./DesignViewer";
import CallDemo from "./home/CallDemo";
import LiveDemo from "./LiveDemo";
import { isSample } from "@/lib/samples";
import { designsFor } from "@/lib/templates";
import { PALETTES, paletteById } from "@/lib/palettes";
import type { Business, PlanId } from "@/lib/types";
import { REC_PLANS, EXTRA_STAFF, EXTRA_MINUTE, TIERS, SETUP_CALL_PRICE, tierFor, type RecTier, type RecBilling } from "@/lib/plans";

const DEMO_NUMBER = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";

// The example call on a proposal, built from THIS business: their full name, a real service and its price.
function callLines(biz: Business) {
  const food = /restaurant|cafe|café|kitchen|grill|bistro|pizza|bar|diner|eatery|taco|bakery/i.test(biz.trade + " " + biz.name);
  const svc = biz.services.find((s) => s.price) || biz.services[0];
  const others = biz.services.filter((s) => s !== svc).slice(0, 2).map((s) => s.name.toLowerCase());
  const intro = `This is a demo from Populace Atelier. Pretend you're calling ${biz.name}.`;
  if (food) return { intro, lines: [`Thanks for calling ${biz.name}! How can I help?`, "Do you have a table for 4 tomorrow night?", `We do! 7:00 or 8:15.${svc ? ` Our ${svc.name.toLowerCase()} is a favorite, by the way.` : ""} Which works?`, "7:00. It's Marcus.", "You're all set, Marcus! Table for 4, tomorrow at 7. You'll get a text."], cal: "Table for 4 · Marcus · 7:00 PM", text: "New reservation: Marcus, party of 4, tomorrow 7:00." };
  const ask = svc ? `How much is a ${svc.name.toLowerCase()}?` : "Do you have anything open tomorrow?";
  const answer = svc?.price ? `A ${svc.name.toLowerCase()} is ${svc.price}.${others.length ? ` We also do ${others.join(" and ")}.` : ""} Want me to book you? I have 2:30 or 4:00 tomorrow.` : `We do! I have 2:30 or 4:00 tomorrow. Which works?`;
  return { intro, lines: [`Thanks for calling ${biz.name}! How can I help?`, ask, answer, "2:30 works. It's Marcus.", `You're booked, Marcus!${svc ? ` ${svc.name}` : ""} tomorrow at 2:30. You'll get a text confirmation.`], cal: `${svc ? svc.name + " · " : ""}Marcus · Tomorrow 2:30 PM`, text: `New booking: Marcus${svc ? `, ${svc.name.toLowerCase()}` : ""}, tomorrow at 2:30.` };
}

export default function Proposal({ biz, account = null }: { biz: Business; account?: string | null }) {
  const [pick, setPick] = useState<string | null>(null);
  const [colors, setColors] = useState<Record<string, string>>({}); // design id → color scheme id ("" = the design's own)
  const [plan, setPlan] = useState<PlanId>("monthly");
  const [rec, setRec] = useState(false);
  const [recView, setRecView] = useState(false);
  useEffect(() => {
    const want = new URLSearchParams(location.search).get("plan");
    if (want === "receptionist") { setPlan("none"); setRec(true); setRecView(true); }
    else if (want === "both") setRec(true);
    else if (want === "own") setPlan("onetime");
  }, []);
  const [staff, setStaff] = useState(3);
  const [calls, setCalls] = useState(10);
  const [tier, setTier] = useState<RecTier>("shop");
  const [billing, setBilling] = useState<RecBilling>("monthly");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [setupCall, setSetupCall] = useState(false);
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  async function saveForLater() {
    setSaved("saving");
    const r = await fetch("/api/account/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: biz.slug }) }).catch(() => null);
    if (r?.status === 401) { location.href = `/login?next=${encodeURIComponent(`/p/${biz.slug}?save=1`)}`; return; }
    setSaved(r?.ok ? "saved" : "");
  }
  useEffect(() => { if (new URLSearchParams(location.search).get("save") === "1") saveForLater(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [resume, setResume] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search); if (q.get("go") !== "1") return;
    const pl = q.get("pl"); if (pl === "monthly" || pl === "onetime" || pl === "none") setPlan(pl as PlanId);
    if (pl === "none") setRecView(true);
    setRec(q.get("r") === "1"); setSetupCall(q.get("sc") === "1");
    const t = q.get("t"); if (t && (TIERS as string[]).includes(t)) setTier(t as RecTier);
    const bl = q.get("b"); if (bl === "monthly" || bl === "yearly") setBilling(bl);
    const st = parseInt(q.get("s") || "", 10); if (st > 0 && st < 100) setStaff(st);
    const d = q.get("d"); if (d) { setPick(d); const pal = q.get("pal"); if (pal) setColors((c) => ({ ...c, [d]: pal })); }
    setCk(3); setResume(true);
    history.replaceState(null, "", `/p/${biz.slug}${pl === "none" ? "?plan=receptionist" : ""}`);
    setTimeout(() => document.getElementById("plans")?.scrollIntoView({ block: "start" }), 300);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Back from signing in: go straight on to secure payment.
  useEffect(() => { if (resume && account) { setResume(false); checkout(); } }, [resume]); // eslint-disable-line react-hooks/exhaustive-deps
  const recOnly = plan === "none";
  const CK_STEPS = ["Plan", "Receptionist", "Setup help", "Review"];
  const [ck, setCk] = useState(0);
  const goCk = (k: number) => { setCk(k); setMsg(""); document.getElementById("plans")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const [miss, setMiss] = useState(10), [pct, setPct] = useState(50), [price, setPrice] = useState(40);

  const extraN = Math.max(0, staff - 3);
  const rp = REC_PLANS[tier];
  const recOn = rec || recOnly;
  const recToday = !recOn ? 0 : billing === "yearly" ? rp.yearly + extraN * EXTRA_STAFF.yearly : rp.monthly + extraN * EXTRA_STAFF.monthly;
  const today = (plan === "monthly" ? 199 + 49 : plan === "onetime" ? 449 + 15 : 0) + recToday + (setupCall ? SETUP_CALL_PRICE : 0);
  const monthly = (plan === "monthly" ? 49 : plan === "onetime" ? 15 : 0) + (recOn && billing === "monthly" ? rp.monthly + extraN * EXTRA_STAFF.monthly : 0);
  const suggested = tierFor(calls);
  function setCallsAndTier(n: number) { setCalls(n); const t = tierFor(n); if (t !== "custom") setTier(t); }
  const worth = Math.round(miss * 4.3 * (pct / 100) * price);
  const designs = useMemo(() => designsFor(biz), [biz]);
  const chosen = useMemo(() => designs.find((t) => t.id === pick), [pick, designs]);

  // Sign-in first: remember every choice in the link, come back to the review step and continue to payment.
  const resumeUrl = () => {
    const q = new URLSearchParams({ go: "1", pl: plan, r: recOn ? "1" : "0", t: tier, b: billing, s: String(staff), sc: setupCall ? "1" : "0" });
    if (pick) q.set("d", pick); if (pick && colors[pick]) q.set("pal", colors[pick]);
    return `/p/${biz.slug}?${q}`;
  };
  const toLogin = () => { location.href = `/login?next=${encodeURIComponent(resumeUrl())}&why=checkout`; };
  async function checkout() {
    if (!account) { toLogin(); return; }
    if (!pick && !recOnly) { setMsg("Pick the design you want first."); document.getElementById("designs")?.scrollIntoView({ behavior: "smooth" }); return; }
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: biz.slug, design: pick && colors[pick] ? `${pick}~${colors[pick]}` : pick, plan, receptionist: recOn, staff, tier, billing, setupCall }),
      });
      const j = await r.json().catch(() => ({ error: `Server error (${r.status}). Please try again.` }));
      if (j.login) { toLogin(); return; }
      if (j.url) window.location.href = j.url; else setMsg(j.error || "Checkout isn't available yet.");
    } catch { setMsg("Something went wrong. Please try again."); }
    setBusy(false);
  }

  return (
    <main>
      <section className="band hero-band">
        <div className="wrap">
          <p className="eyebrow">Made for {biz.name}</p>
          {recView ? <>
            <h1>We set up an AI receptionist for {biz.name}. Hear it for yourself.</h1>
            <p className="lead">It answers every call as {biz.name}, 24/7. It books into your calendar, texts the caller a confirmation and texts you after each call. Works with the phone number and website you already have.</p>
            <ol className="rg">
              <li><a href="#hear"><i>1</i><b>Hear yours</b><span>Tap &ldquo;Talk&rdquo; and pretend you&apos;re a customer calling {biz.name}. Takes 30 seconds.</span></a></li>
              <li><a href="#hear"><i>2</i><b>See what it does</b><span>Answers, books, texts you, and passes calls to you when needed.</span></a></li>
              <li><a href="#plans"><i>3</i><b>Pick a plan</b><span>Starting from $149/mo. No setup fee, cancel any time.</span></a></li>
            </ol>
            <p><a className="btn" href="#hear">🎙 Hear {biz.name}&apos;s receptionist</a></p>
          </> : <>
          <h1>We built {biz.name} six websites. Pick the one that feels like you.</h1>
          <p className="lead">Each design uses your own photos, reviews, services and hours. Choose one, try the receptionist, and you can be live today.</p>
          </>}
          <p><button className="btn ghost" onClick={saveForLater} disabled={saved !== ""}>{saved === "saved" ? "✓ Saved to your account" : saved === "saving" ? "Saving…" : "Not ready? Save for later"}</button> <a className="small" href="/features">See everything it can do</a></p>
        </div>
      </section>

      {recView && <section className="band"><div className="wrap"><p className="muted">Want a website too? <button className="linkish" onClick={() => { setRecView(false); setPlan("monthly"); setTimeout(() => document.getElementById("designs")?.scrollIntoView({ behavior: "smooth" }), 50); }}>See the six websites we built for {biz.name} →</button></p></div></section>}
      {!recView && <section className="band" id="designs">
        <div className="wrap">
          <h2>Your designs</h2>
          <p className="muted" style={{ marginTop: -8 }}>These are real, working websites. The first three are our signature styles. The last three are made around {biz.name}{biz.brand?.colors?.length ? ", using your own colors" + (biz.brand.logo ? " and logo" : "") : ""}. Scroll inside each one, switch to phone view, or open it full size.</p>
          <div className="rail dv-rail">
            {designs.map((t, i) => (
              <div key={t.id} className={`slide ${pick === t.id ? "sel" : ""}`}>
                <DesignViewer src={`/s/${biz.slug}?d=${t.id}${colors[t.id] ? `&c=${colors[t.id]}` : ""}`} name={biz.name} />
                <div className="swatches" role="group" aria-label={`Colors for ${t.name}`}>
                  <span className="small">Colors</span>
                  <button className={`sw ${!colors[t.id] ? "on" : ""}`} title={`${t.name} (original)`} aria-label={`${t.name} original colors`} onClick={() => setColors({ ...colors, [t.id]: "" })} style={{ background: `linear-gradient(135deg, ${t.bg} 50%, ${t.accent} 50%)` }} />
                  {PALETTES.map((p) => <button key={p.id} className={`sw ${colors[t.id] === p.id ? "on" : ""}`} title={p.name} aria-label={p.name} onClick={() => setColors({ ...colors, [t.id]: p.id })} style={{ background: `linear-gradient(135deg, ${p.bg} 50%, ${p.accent} 50%)` }} />)}
                  <span className="small sw-name">{colors[t.id] ? PALETTES.find((p) => p.id === colors[t.id])?.name : "Original"}</span>
                </div>
                <div className="slide-row">
                  <span>{i === 0 && <span className="px-pick">★ Picked for you</span>}{i === 3 && <span className="px-pick mine">✦ Made around {biz.name}</span>} <b>{t.name}</b> <span className="small">{t.mood}</span> <a className="small" href={`/s/${biz.slug}?d=${t.id}${colors[t.id] ? `&c=${colors[t.id]}` : ""}`} target="_blank" rel="noreferrer">Full size ↗</a></span>
                  <button className={`btn ${pick === t.id ? "" : "ghost"}`} onClick={() => setPick(t.id)}>
                    {pick === t.id ? "Chosen" : "Choose this one"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>}

      <section className="band pp-dark" id="hear">
        <div className="wrap pp-rec">
          <CallDemo name={biz.name} {...callLines(biz)} />
          <div>
            <p className="hm-k gold">YOUR AI RECEPTIONIST</p>
            <h2>Answers 24/7. <span>Books while you sleep.</span></h2>
            <p className="pp-lead">It answers every call as {biz.name}, books into your calendar, texts callers a confirmation and alerts you after each call. Need a real person? It transfers to your front desk. It never makes sales calls.</p>
            {isSample(biz.slug) ? <>
              <p><a className="hm-btn grad glow" href={`tel:${DEMO_NUMBER.replace(/[^\d+]/g, "")}`}>📞 Call the demo: {DEMO_NUMBER}</a></p>
              <p className="small" style={{ color: "#A99C86" }}>Pretend you&apos;re a customer. On your own proposal, you can talk to your own business&apos;s receptionist right in the browser.</p>
            </> : <>
              <LiveDemo slug={biz.slug} name={biz.name} />
              <p className="small" style={{ color: "#A99C86" }}>Prefer your phone? Call our general demo line: <a href={`tel:${DEMO_NUMBER.replace(/[^\d+]/g, "")}`}>{DEMO_NUMBER}</a></p>
            </>}
          <div className="card">
            <h3>Is it worth it for you?</h3>
            <label>Calls you miss per week <input type="number" min={0} value={miss} onChange={(e) => setMiss(+e.target.value || 0)} /></label>
            <label>% who would have booked <input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(+e.target.value || 0)} /></label>
            <label>Average visit price ($) <input type="number" min={0} value={price} onChange={(e) => setPrice(+e.target.value || 0)} /></label>
            <div className={`wv ${worth > rp.monthly ? "up" : ""}`}>
              <p className="wv-k">Money you could be saving?</p>
              <p className="wv-n">+${worth.toLocaleString()}<em>/mo</em></p>
              <p className="wv-s">in bookings from calls you're missing now</p>
              {worth > rp.monthly ? (
                <p className="wv-c">The {rp.name} plan is ${rp.monthly}/mo, so that's about <b>${(worth - rp.monthly).toLocaleString()} more</b> in your pocket each month{worth >= rp.monthly * 2 ? <>, roughly <b>{Math.floor(worth / rp.monthly)}× what it costs</b></> : null}.</p>
              ) : (
                <p className="wv-c">The {rp.name} plan is ${rp.monthly}/mo. Change the numbers above to fit your business.</p>
              )}
              <p className="wv-f">Your estimate, based on the numbers above.</p>
            </div>
          </div>
          </div>
        </div>
      </section>

      <section className="band pp-plans" id="plans">
        <div className="wrap">
          <h2>{recOnly ? "Get your AI receptionist" : "Get your website"}</h2>
          <ol className="ck-steps" aria-label="Checkout steps">
            {CK_STEPS.map((n, k) => <li key={n}><button className={k === ck ? "on" : k < ck ? "done" : ""} onClick={() => goCk(k)}><i>{k < ck ? "✓" : k + 1}</i>{n}</button></li>)}
          </ol>

          {ck === 0 && <div className="ck-pane">
            <h3 className="ck-h">Choose your plan</h3>
            <div className="plans">
              <label className={`plan ${plan === "monthly" ? "on" : ""}`}>
                <input type="radio" name="plan" checked={plan === "monthly"} onChange={() => setPlan("monthly")} />
                <span className="plan-k">WEBSITE</span>
                <span className="muted">Monthly</span><b>$199 + $49/mo</b>
                <span className="pill">$15 hosting + $34 updates &amp; support</span>
                <span className="small">Cancel any time. Live until the end of your paid month.</span>
              </label>
              <label className={`plan ${plan === "onetime" ? "on" : ""}`}>
                <input type="radio" name="plan" checked={plan === "onetime"} onChange={() => setPlan("onetime")} />
                <span className="plan-k">WEBSITE</span>
                <span className="muted">One-time</span><b>$449 + $15/mo</b>
                <span className="pill">$15 hosting only</span>
                <span className="small">Own your site forever.</span>
              </label>
              <label className={`plan ${plan === "none" ? "on" : ""}`}>
                <input type="radio" name="plan" checked={plan === "none"} onChange={() => { setPlan("none"); setRec(true); }} />
                <span className="plan-k">AI RECEPTIONIST</span>
                <span className="muted">No website</span><b>Just the AI receptionist</b>
                <span className="pill">No setup fee</span>
                <span className="small">Already have a site? Get only the receptionist.</span>
              </label>
            </div>
            {!recOnly && <p className="ck-design">{chosen ? <>Design: <b>{chosen.name}</b>{pick && colors[pick] ? <> · colors: <b>{paletteById(colors[pick])?.name}</b></> : null} <button className="linkish" onClick={() => document.getElementById("designs")?.scrollIntoView({ behavior: "smooth" })}>change</button></> : <>No design picked yet. <button className="linkish" onClick={() => document.getElementById("designs")?.scrollIntoView({ behavior: "smooth" })}>Pick one of your six designs ↑</button></>}</p>}
          </div>}

          {ck === 1 && <div className="ck-pane">
            <h3 className="ck-h">{recOnly ? "Set up your receptionist" : "Add the AI receptionist?"}</h3>
            {!recOnly && <div className="ck-yesno">
              <button className={rec ? "on" : ""} onClick={() => setRec(true)}><b>Yes, add it</b><span>Answers every call 24/7, books into your calendar and texts you. Starting from $149/mo.</span></button>
              <button className={!rec ? "on" : ""} onClick={() => setRec(false)}><b>Not right now</b><span>Just the website. You can add it any time.</span></button>
            </div>}
            {recOn && <p className="small">📅 Books straight into <b>Google Calendar or Outlook</b>. Use Square, Booksy or Vagaro? You get an instant alert for each booking to add yourself.</p>}
          {recOn && (
            <div className="rec-box">
              <label className="rec-calls">About how many calls a day should it answer? Count the ones you miss and after-hours calls, or all of them.
                <span className="rec-calls-row">
                  <input type="range" min={1} max={60} value={calls} onChange={(e) => setCallsAndTier(+e.target.value)} />
                  <b>{calls >= 60 ? "60+" : calls}</b>
                </span>
              </label>
              {suggested === "custom" ? (
                <p className="rec-note">Over 45 calls a day? We&apos;ll build a custom plan. Pick High volume for now and we&apos;ll adjust it, or tap Help to talk to us.</p>
              ) : <p className="small">We suggest <b>{REC_PLANS[suggested].name}</b>. You can pick any plan.</p>}

              <div className="rec-why">
                <span>✓ <b>Never miss a booking</b>, even after hours</span>
                <span>✓ <b>Works 24/7</b> for less than a part-time employee</span>
                <span>✓ <b>Pays for itself</b> with about {Math.max(1, Math.ceil((billing === "yearly" ? rp.yearly / 12 : rp.monthly) / Math.max(price, 1)))} saved bookings a month</span>
              </div>
              <div className="rec-bill">
                <button className={billing === "monthly" ? "on" : ""} onClick={() => setBilling("monthly")}>Monthly</button>
                <button className={billing === "yearly" ? "on" : ""} onClick={() => setBilling("yearly")}>Yearly <em>2+ months free</em></button>
              </div>
              <div className="rec-tiers">
                {TIERS.map((t) => {
                  const p = REC_PLANS[t];
                  return (
                    <button key={t} className={`rec-tier ${tier === t ? "on" : ""}`} onClick={() => setTier(t)}>
                      {suggested === t && <span className="rec-badge">Suggested</span>}
                      <span className="muted">{p.name}</span>
                      <b>{billing === "yearly" ? `$${p.yearly.toLocaleString()}/yr` : `$${p.monthly}/mo`}</b>
                      <span className="small">{p.calls}</span>
                      <span className="small">{p.minutes.toLocaleString()} minutes a month</span>
                      {billing === "yearly" && <span className="rec-save">Save ${(p.monthly * 12 - p.yearly).toLocaleString()}</span>}
                    </button>
                  );
                })}
              </div>
              {billing === "monthly" ? (
                <button className="rec-banner" onClick={() => setBilling("yearly")}>💰 Switch to yearly and <b>save ${(rp.monthly * 12 - rp.yearly).toLocaleString()}</b> on {rp.name}</button>
              ) : (
                <p className="rec-banner on">🎉 You&apos;re <b>saving ${(rp.monthly * 12 - rp.yearly).toLocaleString()}</b> a year with yearly billing</p>
              )}
              <div className="staff">
                Staff on the calendar
                <button className="btn ghost" onClick={() => setStaff(Math.max(1, staff - 1))}>−</button>
                <b>{staff}</b>
                <button className="btn ghost" onClick={() => setStaff(Math.min(20, staff + 1))}>+</button>
                <span className="small">{extraN ? `+$${billing === "yearly" ? extraN * EXTRA_STAFF.yearly + "/yr" : extraN * EXTRA_STAFF.monthly + "/mo"} for extra staff` : "Up to 3 included"}</span>
              </div>
              <p className="rec-explain"><b>What&apos;s this?</b> One calendar per person customers book by name. 3 included.</p>
              <p className="small">1 location and 1 phone number included. Extra minutes ${EXTRA_MINUTE.toFixed(2)}/min. {billing === "yearly" ? "Yearly is paid upfront for 12 months." : "Cancel any time."}</p>
            </div>
          )}
          </div>}

          {ck === 2 && <div className="ck-pane">
            <h3 className="ck-h">Want us to set it up with you?</h3>
            <div className="ck-yesno">
              <button className={setupCall ? "on" : ""} onClick={() => setSetupCall(true)}><b>Yes, set it up with me · ${SETUP_CALL_PRICE} once</b><span>A 30–60 minute call where we set up everything with you{recOn ? ": receptionist, calendar, staff and call forwarding" : ""}.</span></button>
              <button className={!setupCall ? "on" : ""} onClick={() => setSetupCall(false)}><b>I&apos;ll do it myself</b><span>Short, simple steps. Help is one tap away if you get stuck.</span></button>
            </div>
          </div>}

          {ck === 3 && <div className="ck-pane">
            <h3 className="ck-h">Review your order</h3>
            <div className="ck-review">
              <p className="ck-for">For <b>{biz.name}</b></p>
              {!recOnly && <div className="ck-line"><span>Website · {plan === "monthly" ? "Monthly" : "Own it (one-time)"}{chosen ? <small>{chosen.name} design{pick && colors[pick] ? `, ${paletteById(colors[pick])?.name} colors` : ""}</small> : <small className="warn">No design picked yet</small>}</span><b>{plan === "monthly" ? "$199 setup + $49/mo" : "$449 + $15/mo"}</b></div>}
              {recOn && <div className="ck-line"><span>AI receptionist · {rp.name} plan<small>{billing === "yearly" ? "Yearly" : "Monthly"}, {staff} staff{extraN ? ` (${extraN} extra)` : ""}</small></span><b>{billing === "yearly" ? `$${(rp.yearly + extraN * EXTRA_STAFF.yearly).toLocaleString()}/yr` : `$${rp.monthly + extraN * EXTRA_STAFF.monthly}/mo`}</b></div>}
              {setupCall && <div className="ck-line"><span>Done-for-you setup call</span><b>${SETUP_CALL_PRICE} once</b></div>}
              <div className="ck-line tot"><span>Due today</span><b>${today.toLocaleString()}</b></div>
              <div className="ck-line"><span>Then each month</span><b>${monthly.toLocaleString()}</b></div>
            </div>
            <div className={`ck-acct ${account ? "ok" : ""}`}>
              {account ? <><b>✓ Signed in as {account}</b><span>Your designs, order and receipts are saved to this account.</span></>
                : <><b>Next: create your free account, then pay</b><span>Takes 20 seconds (email or Google). It saves {biz.name}&apos;s {recOnly ? "receptionist" : "designs"}, your order and receipts in one place, and it&apos;s where you finish setup after paying.</span><button className="linkish" onClick={toLogin}>Already have one? Sign in →</button></>}
            </div>
            {saved !== "saved" && <p className="small">Want to think it over? <button className="linkish" onClick={saveForLater}>Save these designs to your account</button> and come back anytime.</p>}
            <p className="small">Have a discount code? Enter it at checkout. 🧩 <a href="/puzzle" target="_blank" rel="noreferrer">Solve our 3-riddle puzzle</a> for 10% off. Refunds: if it doesn&apos;t work and we can&apos;t fix it within 7 days. See our <a href="/terms">terms</a> and <a href="/disclaimer">disclaimer</a>.</p>
          </div>}

          {msg && <p className="note">{msg}</p>}
          <div className="ck-bar">
            {ck > 0 ? <button className="ck-back" onClick={() => goCk(ck - 1)} aria-label="Back">‹</button> : <span />}
            <div className="ck-bar-l"><span>Due today</span><b>${today.toLocaleString()}</b><em>then ${monthly.toLocaleString()}/mo</em></div>
            {ck < 3 ? <button className="ck-go" onClick={() => goCk(ck + 1)}>Continue · {CK_STEPS[ck + 1]}</button>
              : isSample(biz.slug) && !process.env.NEXT_PUBLIC_ALLOW_SAMPLE_CHECKOUT
                ? <a className="ck-go" href={`/start?plan=${recOnly ? "receptionist" : plan === "onetime" ? "own" : recOn ? "both" : "website"}`}>Get free designs for your business →</a>
                : <button className="ck-go" disabled={busy} onClick={checkout}>{busy ? "Opening checkout…" : account ? "Pay securely →" : "Create account & pay →"}</button>}
          </div>
          {ck === 3 && isSample(biz.slug) && <p className="small">This is an example business, so checkout is off here.</p>}
        </div>
      </section>

      <LegalFooter />
      <HelpChat />
    </main>
  );
}
