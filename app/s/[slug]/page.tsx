import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SitePreview from "@/components/SitePreview";
import BookingWidget from "@/components/BookingWidget";
import { getBusiness } from "@/lib/data";
import { templateById } from "@/lib/templates";

// The customer's live website: /s/<slug>?d=<design>
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const biz = await getBusiness(params.slug);
  return { title: biz ? `${biz.name} · ${biz.city}` : "Website", robots: { index: params.slug !== "sample", follow: true } };
}

export default async function LiveSite({ params, searchParams }: { params: { slug: string }; searchParams: { d?: string } }) {
  const biz = await getBusiness(params.slug);
  if (!biz) notFound();
  const t = templateById(searchParams.d || "classic");
  return (
    <div className="live" style={{ background: t.bg }}>
      <div className="live-inner"><SitePreview biz={biz} t={t} bookHref="#book" /><BookingWidget slug={biz.slug} t={t} phone={biz.phone} /></div>
    </div>
  );
}
