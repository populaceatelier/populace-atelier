import StartForm from "./StartForm";
import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Get your free designs · Populace Atelier", description: "Tell us your business and we'll build six website designs for you, free." };

export default function Start({ searchParams }: { searchParams: { plan?: string } }) {
  return (
    <main>
      <section className="band hero-band"><div className="wrap" style={{ maxWidth: 760 }}>
        <p className="eyebrow">Step 1 of 3 · Free</p>
        <h1>Get your six designs, free.</h1>
        <p className="lead">Tell us your business. We build six websites from your Google photos and reviews and send you a private link, usually within one business day. You only pay if you love one.</p>
      </div></section>
      <section className="band"><div className="wrap" style={{ maxWidth: 760 }}><StartForm plan={searchParams.plan || ""} /></div></section>
      <LegalFooter />
    </main>
  );
}
