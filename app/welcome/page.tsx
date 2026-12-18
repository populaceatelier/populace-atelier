import Stripe from "stripe";
import Link from "next/link";
import SitePreview from "@/components/SitePreview";
import { getBusiness } from "@/lib/data";
import { templateById } from "@/lib/templates";

export const dynamic = "force-dynamic";

const WEBSITE_STEPS = [
  "Open your finished site on your phone and look it over. It's already built with your photos.",
  "Check that your services, prices and hours are right. Anything wrong? Request a change.",
  "Choose where booking requests go: your email or your phone.",
  "Connect your domain (yourbusiness.com). We'll walk you through it.",
  "Go live, then link the site to your Google Business Profile.",
];

export default async function Welcome({ searchParams }: { searchParams: { session_id?: string } }) {
  const key = process.env.STRIPE_SECRET_KEY;
  let slug = "", design = "", plan = "", receptionist = false;
  if (key && searchParams.session_id) {
    const s = await new Stripe(key).checkout.sessions.retrieve(searchParams.session_id).catch(() => null);
    if (s && s.payment_status !== "unpaid") {
      slug = s.metadata?.slug ?? ""; design = s.metadata?.design ?? ""; plan = s.metadata?.plan ?? "";
      receptionist = s.metadata?.receptionist === "yes";
    }
  }
  const biz = slug ? await getBusiness(slug) : null;
  if (!biz) {
    return (
      <main className="band"><div className="wrap">
        <h1>Thanks for your order</h1>
        <p>We couldn&apos;t load your setup page here. Check your email for your setup link, or write to success@populaceatelier.com.</p>
      </div></main>
    );
  }
  const t = templateById(design);
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">You&apos;re in</p>
        <h1>Unlocked: the {t.name} design for {biz.name}</h1>
        <p className="lead">{plan === "monthly" ? "Monthly plan" : "One-time plan"}{receptionist ? " plus AI receptionist" : ""}. A receipt and this setup link are in your email.</p>
      </div></section>
      <section className="band"><div className="wrap two">
        <div className="phone"><SitePreview biz={biz} t={t} /></div>
        <div>
          <h2>Your setup</h2>
          <ol className="steps">{WEBSITE_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          {receptionist && <p>Receptionist setup comes next: info sheet, hours, calendar, alerts, call forwarding and test calls.</p>}
          <p className="small">Stuck? Email success@populaceatelier.com and a person will reply within 1 business day. <Link href="/terms">Terms</Link></p>
        </div>
      </div></section>
    </main>
  );
}
