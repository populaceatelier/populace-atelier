import Puzzle from "./puzzle/Puzzle";
import HoverNav from "@/components/HoverNav";
import VideoButton from "@/components/home/VideoButton";
import CallDemo from "@/components/home/CallDemo";
import ExampleShowcase from "@/components/home/ExampleShowcase";
import CinemaHero from "@/components/home/CinemaHero";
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
  { id: "both", name: "AI receptionist + free website", pitch: "Never miss a call or a booking again.", price: "$599", per: " once", day: "Then from $99/mo", today: "Today you pay from $698 ($599 + first month). Then from $99/mo. Cancel any time.", perks: ["AI answers every call, 24/7", "Books into your Google Calendar", "Your own app to see calls and bookings", "Website free while your plan is on"], dark: true, tag: "BEST VALUE" },
  { id: "receptionist", name: "AI receptionist, your website", pitch: "Already have a website you like? Keep it.", price: "$599", per: " once", day: "Then from $99/mo", today: "Today you pay from $698 ($599 + first month). Then from $99/mo. Cancel any time.", perks: ["Answers and books 24/7", "Transfers to your front desk", "Text alert after every call"] },
  { id: "website", name: "Website only", pitch: "Your site, live on your own domain.", price: "$49", per: "/mo", day: "That's about $1.61 a day", today: "Today you pay $248 ($199 one-time setup + first month). Then $49/mo. Cancel any time.", perks: ["Six designs to choose from", "Online booking", "Free fixes to your info"] },
  { id: "own", name: "Own your website", pitch: "Buy your site outright. Keep it forever.", price: "$449", per: " once", day: "Then just $15/mo hosting", today: "Today you pay $464 ($449 site + first month of hosting). Then $15/mo. Cancel any time.", perks: ["Same six designs", "Online booking", "Download your files any time"], tag: "PAY ONCE" },
];

const brand = <>Populace <i>Atelier</i></>;

const FAQ = [
  { q: "Do I need a website already?", a: "No. We build your site from your Google photos, reviews, services and hours. If you already have a website, you can get just the AI receptionist." },
  { q: "How do the six free designs work?", a: "Tell us your business name and city. In about 10 seconds you get six different designs of your real website. You only pay if you love one." },
  { q: "I already use Booksy, Square or Vagaro. Will this work?", a: "Yes. The receptionist books into Google Calendar or Outlook. If you use another booking app, you get an instant alert for each booking so you can add it there." },
  { q: "Does the AI receptionist sound like a robot?", a: "No. It sounds like a friendly front-desk person, answers as your business, and knows your services, prices and hours. Call the demo line to hear it." },
  { q: "What happens if a caller wants a real person?", a: "It transfers the call to your front desk or cell phone right away." },
  { q: "Do I keep my phone number?", a: "Yes. You forward your existing number to the receptionist when you're busy or closed. Customers call the same number they always have." },
  { q: "Can I cancel?", a: "Yes, any time. Monthly plans stay live until the end of the month you paid for. There are no contracts." },
  { q: "Can I change my colors or design later?", a: "Yes. Every design comes in 12 color schemes, and we update your info for you on the monthly plan." },
];

export default function Home() {
  return (
    <main className="hm">
      <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('pa_intro'))document.documentElement.classList.add('no-intro');sessionStorage.setItem('pa_intro','1')}catch(e){}" }} />
      <div className="hm-intro" aria-hidden="true"><p>p<span className="hm-ball">o</span>pul<span className="hm-str">a</span>ce</p></div>

      <HoverNav brand={brand}
        theme={{ bg: "#100E0C", ink: "#F2E9DA", muted: "#A99C86", accent: "#D4AE62", line: "#2a2520" }}
        items={[{ href: "#top", label: "Home" }, { href: "#how", label: "How it works" }, { href: "#examples", label: "Examples" }, { href: "#demo", label: "AI receptionist" }, { href: "#pricing", label: "Pricing" }, { href: "#faq", label: "FAQ" }, { href: "#puzzle", label: "10% off puzzle", hot: true }, { href: "/account", label: "My account" }]}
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

          <div id="examples">
            <ExampleShowcase items={[
              { ...SAMPLE_LIST.find((x) => x.slug === "sample")!, d: "classic", c: "", look: "Luxe" },
              { ...SAMPLE_LIST.find((x) => x.slug === "sample-nails")!, d: "calm", c: "blush", look: "Calm · Blush" },
              { ...SAMPLE_LIST.find((x) => x.slug === "sample-restaurant")!, d: "vintage", c: "", look: "Warm" },
              { ...SAMPLE_LIST.find((x) => x.slug === "sample-auto")!, d: "bold", c: "", look: "Bold" },
              { ...SAMPLE_LIST.find((x) => x.slug === "sample-pets")!, d: "clean", c: "", look: "Minimal" },
            ]} />
          </div>
        </div>
      </section>

      <CinemaHero />

      <section id="demo" className="hm-sec dark">
        <div className="hm-wrap hm-demo">
          <CallDemo name="Lumen Nail Studio" lines={["Hi there! Thanks so much for calling Lumen Nail Studio. How can I help?", "Hi, I'm trying to get a gel manicure tomorrow afternoon.", "Sure! Ana has 2:30 or 4:00 open. Which works best?", "2:30 works. It's Jessica Moore.", "You're all set, Jessica! Gel manicure with Ana, tomorrow at 2:30."]} cal="Gel manicure · Jessica M. · Ana · 2:30 PM" text="New booking: Jessica Moore, gel manicure, tomorrow 2:30 with Ana." />
          <div>
            <p className="hm-k gold">THE AI RECEPTIONIST</p>
            <h2 className="hm-h2">Answers 24/7.<br /><span>Books while you sleep.</span></h2>
            <p className="hm-lead">It answers every call in your business&apos;s name, knows your services, prices and hours, books straight into your calendar and texts you after each call. Need a real person? It transfers to your front desk.</p>
            <p className="hm-note">Example call, shown as an animation.</p>
            <div className="hm-ctas left"><a className="hm-btn grad glow" href={tel}>Call the demo: {DEMO}</a><VideoButton /></div>
          </div>
        </div>
      </section>

      <section id="pricing" className="hm-sec white">
        <div className="hm-wrap">
          <h2 className="hm-h2 c">Simple pricing</h2>
          <p className="hm-psub">Get an AI receptionist and your <b>website is free</b>. No contracts. Cancel any time. <a href="#puzzle">Solve the puzzle for 10% off.</a></p>
          <div className="hm-plans">
            {PLANS.map((p) => (
              <div key={p.id} className={`hm-plan tilt ${p.dark ? "dark" : ""}`}>
                <div className="hm-plan-h"><h3>{p.name}</h3>{p.tag && <span className={p.dark ? "t gold" : "t"}>{p.tag}</span>}</div>
                <p className="pitch">{p.pitch}</p>
                <p className="price"><b>{p.price}</b><span>{p.per}</span></p>
                <p className="day">{p.day}</p>
                {p.dark && <div className="pays"><b>A few extra bookings a month can cover your plan.</b><br />A part-time receptionist costs about $1,400+/mo. This answers 24/7.</div>}
                <a className={p.dark ? "hm-btn grad glow sq" : "hm-btn outline sq"} href={`/start?plan=${p.id}`}>Choose plan</a>
                <p className="today">{p.today}</p>
                <ul>{p.perks.map((k) => <li key={k}>✓ {k}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="hm-fine">Receptionist plans are $99, $149 or $199 a month for 250, 450 or 750 minutes. A typical call is about 2 minutes. Extra team members and minutes are extra. See the <a href="/terms">terms</a>.</p>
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

      <section id="faq" className="hm-sec white">
        <div className="hm-wrap hm-faq">
          <div><p className="hm-k">QUESTIONS</p><h2 className="hm-h2">Before you ask.</h2><p className="hm-lead">Still wondering? Call our demo line and ask the receptionist, or email success@populaceatelier.com.</p></div>
          <div className="faq-list">
            {FAQ.map((f, i) => <details key={i} className="faq"><summary>{f.q}<i aria-hidden="true">+</i></summary><p>{f.a}</p></details>)}
          </div>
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
