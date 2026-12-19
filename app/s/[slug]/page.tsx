import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SitePreview from "@/components/SitePreview";
import BookingWidget from "@/components/BookingWidget";
import HoverNav from "@/components/HoverNav";
import { getBusiness, supabase } from "@/lib/data";
import { isSample } from "@/lib/samples";
import { templateById } from "@/lib/templates";

// The customer's live website: /s/<slug>?d=<design>
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const biz = await getBusiness(params.slug);
  // Only businesses that bought get indexed by Google; examples and unbought proposals stay hidden.
  let bought = false;
  const db = biz && !isSample(params.slug) ? supabase() : null;
  if (db) { const { data } = await db.from("orders").select("session_id").eq("slug", params.slug).limit(1); bought = !!data?.length; }
  return { title: biz ? `${biz.name} · ${biz.city}` : "Website", robots: { index: bought, follow: bought } };
}

export default async function LiveSite({ params, searchParams }: { params: { slug: string }; searchParams: { d?: string } }) {
  const biz = await getBusiness(params.slug);
  if (!biz) notFound();
  const t = templateById(searchParams.d || "classic");
  const items = [
    { href: "#top", label: "Home" },
    { href: "#services", label: "Services" },
    { href: "#book", label: "Book online", hot: true },
    ...(biz.photos.length > 1 ? [{ href: "#photos", label: "Photos" }] : []),
    ...(biz.reviews?.length ? [{ href: "#reviews", label: "Reviews" }] : []),
    { href: "#visit", label: "Hours & location" },
  ];
  return (
    <div className="live" style={{ background: t.bg }}>
      <HoverNav brand={<span style={{ fontFamily: t.font }}>{biz.name}</span>} items={items}
        theme={{ bg: t.bg, ink: t.ink, muted: t.ink + "AA", accent: t.accent === t.bg ? t.ink : t.accent, line: t.ink + "22" }} />
      <div className="live-inner">
        <SitePreview biz={biz} t={t} bookHref="#book" live><BookingWidget slug={biz.slug} t={t} phone={biz.phone} /></SitePreview>
      </div>
    </div>
  );
}
