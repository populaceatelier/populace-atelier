import StartForm from "./StartForm";
import { placesReady } from "@/lib/places";
export const dynamic = "force-dynamic";
import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Get your free designs · Populace Atelier", description: "Tell us your business and we'll build six website designs for you, free." };

const DEMO = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";
const demoTel = (() => { const d = DEMO.replace(/\D/g, ""); return `tel:+${d.length === 10 ? "1" : ""}${d}`; })();

export default async function Start(props: { searchParams: Promise<{ plan?: string }> }) {
  const searchParams = await props.searchParams;
  const recOnly = searchParams.plan === "receptionist";
  if (recOnly) return (
    <main>
      <section className="band hero-band"><div className="wrap" style={{ maxWidth: 760 }}>
        <p className="eyebrow">AI receptionist · $599 once, website included</p>
        <h1>Never miss a call again.</h1>
        <p className="lead">Tell us your business. We load your hours, services and phone from Google{placesReady() ? " in about 10 seconds" : ""}, then you pick a plan. Your receptionist answers within a day.</p>
        <p style={{ marginTop: 28 }}><a className="btn" href={demoTel}>📞 Call the demo: {DEMO}</a></p>
        <p className="small">Ask it anything a customer would. No signup needed.</p>
      </div></section>
      <section className="band"><div className="wrap st-wrap">
        <StartForm plan="receptionist" />
        <aside className="st-side">
          <p className="hm-k">WHAT HAPPENS NEXT</p>
          <ol>
            <li><b>We load your business</b><span>Hours, services and phone number, straight from Google.</span></li>
            <li><b>Pick your plan</b><span>$599 once, then from $99/mo based on how busy your phone is. Want a website too? It&apos;s free with your plan.</span></li>
            <li><b>Answering within a day</b><span>It books into your calendar and texts you after every call.</span></li>
          </ol>
          <p className="small">Hear it first: call the demo at <a href={demoTel}>{DEMO}</a>.</p>
        </aside>
      </div></section>
      <LegalFooter />
    </main>
  );
  return (
    <main>
      <section className="band hero-band"><div className="wrap" style={{ maxWidth: 760 }}>
        <p className="eyebrow">Step 1 of 3 · Free</p>
        <h1>Get your six designs, free.</h1>
        <p className="lead">Tell us your business. We build six websites from your Google photos and reviews{placesReady() ? " in about 10 seconds" : " and send you a private link, usually within one business day"}. You only pay if you love one.</p>
      </div></section>
      <section className="band"><div className="wrap st-wrap">
        <StartForm plan={searchParams.plan || ""} />
        <aside className="st-side">
          <p className="hm-k">WHAT HAPPENS NEXT</p>
          <ol>
            <li><b>We build six websites</b><span>From your Google photos, reviews, services and hours.</span></li>
            <li><b>You get a private link</b><span>Try each design on a computer and a phone. Test the booking.</span></li>
            <li><b>Pick one, go live</b><span>Only pay if you love one. Live the same day.</span></li>
          </ol>
          <p className="small">Want to see one first? <a href="/p/sample-auto">Open a full example</a>.</p>
        </aside>
      </div></section>
      <LegalFooter />
    </main>
  );
}
