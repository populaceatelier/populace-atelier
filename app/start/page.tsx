import StartForm from "./StartForm";
import { placesReady } from "@/lib/places";
export const dynamic = "force-dynamic";
import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Get your free designs · Populace Atelier", description: "Tell us your business and we'll build six website designs for you, free." };

export default function Start({ searchParams }: { searchParams: { plan?: string } }) {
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
