import HelpChat from "@/components/HelpChat";
import { parseDesign, withPalette } from "@/lib/palettes";
import Stripe from "stripe";
import QRCode from "qrcode";
import Onboarding from "@/components/Onboarding";
import { ensureYearlyRenewal } from "@/lib/renewal";
import { getBusiness } from "@/lib/data";
import { templateById, designById } from "@/lib/templates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your setup · Populace Atelier", robots: { index: false } };

export default async function Welcome(props: { searchParams: Promise<{ session_id?: string }> }) {
  const searchParams = await props.searchParams;
  const key = process.env.STRIPE_SECRET_KEY;
  let slug = "", design = "", plan = "", receptionist = false, tier = "", billing = "", setupCall = false;
  const session = searchParams.session_id || "";
  if (key && session) {
    const stripe = new Stripe(key);
    const s = await stripe.checkout.sessions.retrieve(session).catch(() => null);
    if (s && s.payment_status !== "unpaid") {
      await ensureYearlyRenewal(stripe, s).catch((e) => console.error("yearly renewal setup failed:", e));
      slug = s.metadata?.slug ?? ""; design = s.metadata?.design ?? ""; plan = s.metadata?.plan ?? "";
      setupCall = s.metadata?.setup_call === "yes"; receptionist = s.metadata?.receptionist === "yes"; tier = s.metadata?.tier ?? ""; billing = s.metadata?.billing ?? "";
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
  const pd = parseDesign(design);
  const t = withPalette((biz && designById(pd.id, biz)) || templateById(pd.id), pd.palette);
  const base = process.env.SITE_URL || "https://populaceatelier.com";
  const siteUrl = `${base}/s/${biz.slug}?d=${t.id}${pd.palette ? `&c=${pd.palette}` : ""}`;
  const qrSvg = await QRCode.toString(siteUrl, { type: "svg", margin: 1, width: 160, color: { dark: "#141210", light: "#FFFDF8" } });
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">You&apos;re in</p>
        <h1>Welcome, {biz.name}. Let&apos;s get you live.</h1>
        <p className="lead">{plan === "none" ? "AI receptionist" : `${plan === "bundle" ? "Free website" : plan === "monthly" ? "Monthly plan" : "One-time plan"} · ${t.name} design`}{plan !== "none" && receptionist ? ` · AI receptionist${tier ? " " + tier.charAt(0).toUpperCase() + tier.slice(1) : ""}${billing === "yearly" ? " (yearly)" : ""}` : ""}. {plan === "none" ? "Two steps, about 10 minutes." : receptionist ? "Seven quick steps, about 20 minutes." : "Six quick steps, about 15 minutes."}</p>
      </div></section>
      <section className="band"><div className="wrap">
        <Onboarding biz={biz} design={t.id} designName={t.name} session={session} siteUrl={siteUrl} qrSvg={qrSvg} receptionist={receptionist} recOnly={plan === "none"} setupCall={setupCall} />
      </div></section>
      <HelpChat />
    </main>
  );
}
