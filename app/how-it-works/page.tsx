import Link from "next/link";
export const metadata = { title: "How setup works · Populace Atelier", description: "From your designs to a live website and AI receptionist, step by step." };

const STEPS = [
  ["Before you pay", "We build your designs", "We make six websites for your shop from your Google photos, reviews, services and hours. Not ready? Save them to your account and come back anytime."],
  ["Day 1 · 2 minutes", "Pick a design and checkout", "Choose a design and add the AI receptionist if you want it (or get only the receptionist). Your site is live right after you pay."],
  ["Day 1 · 10 minutes", "Check one screen", "We pre-fill your hours, services, prices and appointment lengths. Fix anything, or paste your menu or snap a photo of it. Tap Looks good."],
  ["Day 1 · 1 minute", "Connect your calendar", "Sign in with Google and tap Allow. Phone and website bookings go straight into your calendar."],
  ["Day 1 · 1 minute each", "Your team sets their hours", "Text each staff member a link. They choose their own days and hours."],
  ["Within 1 business day", "Your receptionist goes live", "We create your receptionist and email you its number. Call it and hear your greeting."],
  ["Day 2 · 2 minutes", "Turn on call forwarding", "Dial one code on your shop phone. Tap Check it for me and we confirm it works."],
  ["Every month", "See your results", "Calls answered, after-hours calls caught, bookings made and time saved, on your My receptionist page."],
];

export default function HowItWorks() {
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">How setup works</p>
        <h1>Live today. Fully set up in about 20 minutes.</h1>
        <p className="lead">Most of it is already done for you. Here&apos;s the whole timeline.</p>
      </div></section>
      <section className="band"><div className="wrap" style={{ maxWidth: 720 }}>
        <ol className="tl">{STEPS.map(([w, t, d]) => <li key={t}><span className="when">{w}</span><b>{t}</b><span>{d}</span></li>)}</ol>
        <div className="card"><b>Rather not do it yourself?</b> Add a 30–60 minute done-for-you setup call for $69 at checkout and we set everything up with you.</div>
        <p style={{ marginTop: 24 }}><Link className="btn" href="/features">See everything it does</Link> <Link className="btn ghost" href="/p/sample">See a sample</Link></p>
      </div></section>
      <footer className="band foot"><div className="wrap small">Populace Atelier · success@populaceatelier.com · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></div></footer>
    </main>
  );
}
