import LegalFooter from "@/components/LegalFooter";
import Link from "next/link";

export default function Home() {
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">Populace Atelier</p>
        <h1>A website that looks like your business, built before you ever pay.</h1>
        <p className="lead">We design several sites for your shop from your own photos and reviews. You pick one and go live the same day. Add an AI receptionist that answers every call and books appointments.</p>
        <p><Link className="btn" href="/p/sample" style={{ background: "#A9843C" }}>See a sample proposal</Link> <Link className="btn ghost" href="/features">What it does</Link> <Link className="btn ghost" href="/how-it-works">How setup works</Link></p>
      </div></section>
      <section className="band"><div className="wrap two">
        <div><h2>Website</h2><p>$199 setup + $49/mo, or $449 once + $15/mo hosting. Your photos, services, hours and reviews, live on your own domain.</p></div>
        <div><h2>AI receptionist</h2><p>From $79/mo, by how busy your phone is. Already have a website? Get just the receptionist, no setup fee. Answers incoming calls 24/7, books into your team&apos;s calendars, texts you after every call, and passes callers to a person when they ask.</p></div>
      </div></section>
      <div className="band" style={{ textAlign: "center", paddingTop: 0 }}><a className="pz-teaser" href="/puzzle">🧩 Can you solve our puzzle? There&apos;s 10% off inside.</a></div>
      <LegalFooter />
    </main>
  );
}
