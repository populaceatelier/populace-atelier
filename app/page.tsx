import LegalFooter from "@/components/LegalFooter";
import Link from "next/link";
import Puzzle from "./puzzle/Puzzle";

export default function Home() {
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">Populace Atelier</p>
        <h1>A website that looks like your business, built before you ever pay.</h1>
        <p className="lead">We design several sites for your shop from your own photos and reviews. You pick one and go live the same day. Add an AI receptionist that answers every call and books appointments.</p>
        <p><Link className="btn" href="/p/sample" style={{ background: "#A9843C" }}>See a sample proposal</Link> <Link className="btn ghost" href="/features">What it does</Link> <Link className="btn ghost" href="/how-it-works">How setup works</Link></p>
        <p><a className="pz-teaser" href="#puzzle">🧩 10% off any order: solve our puzzle</a></p>
      </div></section>
      <section className="band"><div className="wrap two">
        <div><h2>Website</h2><p>$199 setup + $49/mo, or $449 once + $15/mo hosting. Your photos, services, hours and reviews, live on your own domain.</p></div>
        <div><h2>AI receptionist</h2><p>From $79/mo, by how busy your phone is. Already have a website? Get just the receptionist, no setup fee. Answers incoming calls 24/7, books into your team&apos;s calendars, texts you after every call, and passes callers to a person when they ask.</p></div>
      </div></section>
      <section className="band pz-band" id="puzzle"><div className="wrap pz-wrap">
        <div className="pz-offer">
          <span className="pz-badge">10% OFF</span>
          <div>
            <p className="eyebrow">🧩 The Atelier puzzle</p>
            <h2>Solve 3 riddles, get 10% off any order</h2>
            <p className="lead">Any plan, any price: website, AI receptionist, or both. Solve all three and your code appears right here.</p>
          </div>
        </div>
        <Puzzle />
      </div></section>
      <LegalFooter />
    </main>
  );
}
