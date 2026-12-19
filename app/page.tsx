import Link from "next/link";
import Puzzle from "./puzzle/Puzzle";
import HoverNav from "@/components/HoverNav";
import VideoButton from "@/components/home/VideoButton";
import { TEMPLATES } from "@/lib/templates";
import { SAMPLE_LIST } from "@/lib/samples";

const DEMO = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";
const tel = "tel:" + DEMO.replace(/[^\d+]/g, "");

// Example reviews (labeled on the page). Replace with real customer reviews, with their permission, once you have them.
const REVIEWS = [
  { text: "They built six versions of our website before we paid anything. We picked one and it was live the same night.", who: "Example review · Salon owner" },
  { text: "The AI receptionist answers every call, even at midnight, and books straight into our calendar. We stopped missing customers.", who: "Example review · Auto shop owner" },
  { text: "Setup took about 15 minutes. Our new site looks better than places that paid thousands.", who: "Example review · Restaurant owner" },
];

const PLANS = [
  { id: "website", name: "Website", pitch: "Your site, live on your own domain.", price: "$49", per: "/mo", day: "That's about $1.61 a day", today: "Today you pay $248 ($199 one-time setup + first month). Then $49/mo. Cancel any time.", perks: ["Six designs to choose from", "Online booking", "Free fixes to your info"] },
  { id: "both", name: "Website + receptionist", pitch: "Never miss a call or a booking again.", from: true, price: "$128", per: "/mo", day: "That's about $4.21 a day", today: "Today you pay $327 ($199 one-time setup + first month). Then $128/mo. Cancel any time.", perks: ["Everything in Website", "AI answers every call, 24/7", "Books into your Google Calendar"], dark: true, tag: "EVERYTHING" },
  { id: "receptionist", name: "AI receptionist only", pitch: "Already have a website? Just add the phone.", price: "$79", per: "/mo", day: "That's about $2.60 a day", today: "No setup fee. Today you pay $79. Then $79/mo. Cancel any time.", perks: ["Answers and books 24/7", "Transfers to your front desk", "Text alert after every call"] },
  { id: "own", name: "Own your website", pitch: "Buy your site outright. Keep it forever.", price: "$449", per: " once", day: "Then just $15/mo hosting", today: "Today you pay $464 ($449 site + first month of hosting). Then $15/mo. Cancel any time.", perks: ["Same six designs", "Online booking", "Download your files any time"], tag: "PAY ONCE" },
];

const brand = <>Populace <i>Atelier</i></>;

export default function Home() {
  return (
    <main className="hm">
      <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('pa_intro'))document.documentElement.classList.add('no-intro');sessionStorage.setItem('pa_intro','1')}catch(e){}" }} />
      <div className="hm-intro" aria-hidden="true"><p>p<span className="hm-ball">o</span>pul<span className="hm-str">a</span>ce</p></div>

      <HoverNav brand={brand}
        theme={{ bg: "#100E0C", ink: "#F2E9DA", muted: "#A99C86", accent: "#D4AE62", line: "#2a2520" }}
        items={[{ href: "#top", label: "Home" }, { href: "#how", label: "How it works" }, { href: "#examples", label: "Examples" }, { href: "#demo", label: "AI receptionist" }, { href: "#pricing", label: "Pricing" }, { href: "#puzzle", label: "10% off puzzle", hot: true }, { href: "/account", label: "My account" }]}
        cards={[
          { href: "#examples", label: "Websites", sub: "Six designs from your own photos and reviews." },
          { href: "#demo", label: "AI receptionist", sub: "Answers every call and books into your calendar." },
          { href: "#examples", label: "Online booking", sub: "Customers pick a person and a time, 24/7." },
        ]}
        side={<div className="hn-promo"><p className="k">PUZZLE</p><p>Solve 3 riddles, get 10% off any order.</p><a href="#puzzle">Play →</a></div>}
      />

      <section id="top" className="hm-hero">
        <header className="hm-head">
          <a href="/" className="hm-logo">{brand}</a>
          <div className="hm-head-r"><a href="/account" className="hm-login">Log in</a><a className="hm-btn gold glow" href="#examples">See a sample</a></div>
        </header>
        <div className="hm-hero-in">
          <p className="hm-live r r1"><span className="hm-dot" />AI receptionist that answers 24/7</p>
          <h1 className="hm-h1"><span className="r r2">Your business, online</span><span className="r r3">before you <em>ever pay.</em></span></h1>
          <p className="hm-sub r r4">We design six websites for your business from your own Google photos and reviews, then add an AI receptionist that answers every call and books into your calendar.</p>
          <div className="hm-ctas r r4"><a className="hm-btn grad glow" href="#examples">See your designs</a><a className="hm-btn line" href="#pricing">Pricing</a></div>
          <div className="hm-stats">
            <div className="pop p1"><b>6</b><span>designs before you pay</span></div>
            <div className="pop p2"><b>24/7</b><span>calls answered</span></div>
            <div className="pop p3"><b>Same day</b><span>your site goes live</span></div>
          </div>
        </div>
      </section>

      <section id="how" className="hm-sec light">
        <div className="hm-wrap">
          <p className="hm-k">HOW IT WORKS</p>
          <h2 className="hm-h2">Three steps. <span>About 20 minutes.</span></h2>
          <div className="hm-grid3">
            <div className="hm-card tilt">
              <div className="hm-pic designs">{TEMPLATES.map((t) => <span key={t.id} style={{ background: t.bg, borderColor: t.accent }}><i style={{ background: t.accent }} /><u style={{ background: t.ink }} /></span>)}</div>
              <div className="hm-card-b"><p className="n">01</p><h3>Pick a design</h3><p>Six sites built from your photos, reviews, services and hours. Choose one.</p></div>
            </div>
            <div className="hm-card tilt">
              <div className="hm-pic setup"><div><p>✓ Services and prices</p><p>✓ Hours</p><p>✓ Calendar connected</p><b>Looks good</b></div></div>
              <div className="hm-card-b"><p className="n">02</p><h3>Tap &ldquo;Looks good&rdquo;</h3><p>We pre-fill everything. Connect your calendar in one click.</p></div>
            </div>
            <div className="hm-card tilt">
              <div className="hm-pic ring"><span className="hm-ringer">✆</span><p>Answered in 1 ring</p></div>
              <div className="hm-card-b"><p className="n">03</p><h3>Go live</h3><p>Your site is live today. Your receptionist answers within a day.</p></div>
            </div>
          </div>

          <div id="examples" className="hm-ex">
            <div>
              <p className="hm-k">SEE A FULL EXAMPLE</p>
              <h3 className="hm-h3">Pick a business like yours.</h3>
              <p className="hm-muted">Each example has six designs and a working online booking demo. Try booking a time; nothing gets booked.</p>
            </div>
            <div className="hm-chips">
              {SAMPLE_LIST.map((s) => <Link key={s.slug} href={`/p/${s.slug}`} className="hm-chip"><b>{s.trade}</b><span>{s.name}</span></Link>)}
            </div>
          </div>
        </div>
      </section>

      <section id="demo" className="hm-sec dark">
        <div className="hm-wrap hm-demo">
          <div className="hm-phone" aria-label="Example call, shown as an animation">
            <div className="hm-phone-top"><p className="s">Incoming call · 11:47 PM</p><p className="b">Crown &amp; Blade Barbers</p><div className="hm-wave" aria-hidden="true"><i /><i /><i /><i /><i /></div></div>
            <p className="ai c1"><b>AI:</b> Thanks for calling Crown &amp; Blade! How can I help?</p>
            <p className="me c2">Can I get a fade tomorrow afternoon?</p>
            <p className="ai c3"><b>AI:</b> Sure! Dre has 2:30 or 4:00. Which works?</p>
            <p className="me c4">2:30. It&apos;s Marcus.</p>
            <p className="ai c5"><b>AI:</b> You&apos;re booked, Marcus! Skin fade with Dre, tomorrow at 2:30.</p>
            <div className="hm-cal c6"><b>✓ Added to Google Calendar</b><br />Skin fade · Dre · Sat 2:30 PM</div>
            <div className="hm-text c7"><b>Text to owner</b><br />New booking: Marcus, skin fade, Sat 2:30 with Dre.</div>
          </div>
          <div>
            <p className="hm-k gold">THE AI RECEPTIONIST</p>
            <h2 className="hm-h2">Answers at 11:47 PM.<br /><span>Books while you sleep.</span></h2>
            <p className="hm-lead">It answers every call in your business&apos;s name, knows your services, prices and hours, books straight into your calendar and texts you after each call. Need a real person? It transfers to your front desk.</p>
            <p className="hm-note">Example call, shown as an animation.</p>
            <div className="hm-ctas left"><a className="hm-btn grad glow" href={tel}>Call the demo: {DEMO}</a><VideoButton /></div>
          </div>
        </div>
      </section>

      <section id="pricing" className="hm-sec white">
        <div className="hm-wrap">
          <h2 className="hm-h2 c">Simple pricing</h2>
          <p className="hm-psub">Websites from <b>$49/mo</b>. No contracts. Cancel any time. <a href="#puzzle">Solve the puzzle for 10% off.</a></p>
          <div className="hm-plans">
            {PLANS.map((p) => (
              <div key={p.id} className={`hm-plan tilt ${p.dark ? "dark" : ""}`}>
                <div className="hm-plan-h"><h3>{p.name}</h3>{p.tag && <span className={p.dark ? "t gold" : "t"}>{p.tag}</span>}</div>
                <p className="pitch">{p.pitch}</p>
                <p className="price">{p.from && <small>from </small>}<b>{p.price}</b><span>{p.per}</span></p>
                <p className="day">{p.day}</p>
                {p.dark && <div className="pays"><b>One extra booking a week pays for it.</b><br />A part-time receptionist costs about $1,400+/mo. This answers 24/7.</div>}
                <a className={p.dark ? "hm-btn grad glow sq" : "hm-btn outline sq"} href={`/start?plan=${p.id}`}>Choose plan</a>
                <p className="today">{p.today}</p>
                <ul>{p.perks.map((k) => <li key={k}>✓ {k}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="hm-fine">Receptionist plans are priced by how busy your phone is; $79/mo covers most single-location businesses. Extra team members and minutes are extra. See the <a href="/terms">terms</a>.</p>
        </div>
      </section>

      <section id="reviews" className="hm-sec light hm-revs">
        <div className="hm-wrap hm-revs-h"><h2 className="hm-h2">Business owners, in their words</h2><span className="hm-tagline">EXAMPLE REVIEWS</span></div>
        <p className="hm-wrap hm-revs-note">These are example reviews to show the layout, not reviews from real customers.</p>
        <div className="hm-mq">
          {[...REVIEWS, ...REVIEWS].map((r, i) => (
            <div key={i} className="hm-rev" aria-hidden={i >= REVIEWS.length}><span>★★★★★</span><p>&ldquo;{r.text}&rdquo;</p><small>{r.who}</small></div>
          ))}
        </div>
      </section>

      <section id="puzzle" className="hm-sec black">
        <div className="hm-wrap hm-end">
          <span className="hm-badge">10% OFF</span>
          <h2 className="hm-h2 c">Your business, online <em>tonight.</em></h2>
          <p className="hm-lead c">Solve our 3-riddle puzzle for 10% off any order, any plan, any price.</p>
          <div className="hm-pz"><Puzzle /></div>
        </div>
        <footer className="hm-wrap hm-foot">
          <span>Populace Atelier · <a href="mailto:success@populaceatelier.com">success@populaceatelier.com</a></span>
          <span><a href="/features">What it does</a> · <a href="/how-it-works">How setup works</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/disclaimer">Disclaimer</a></span>
        </footer>
      </section>
    </main>
  );
}
