import { notFound } from "next/navigation";
import type { Metadata } from "next";
import CustomerSite, { type SitePage } from "@/components/CustomerSite";
import HoverNav from "@/components/HoverNav";
import { getBusiness, supabase } from "@/lib/data";
import { isSample } from "@/lib/samples";
import { designById, designOrder, templateById } from "@/lib/templates";
import { withPalette, paletteById } from "@/lib/palettes";

// A customer's live website: /s/<slug> (home), /s/<slug>/services, /gallery, /reviews.
// ?d=<design>&c=<color scheme> pick the look; every link inside keeps them.
export async function siteMetadata(slug: string, page: SitePage): Promise<Metadata> {
  const biz = await getBusiness(slug);
  // Only businesses that bought get indexed by Google; examples and unbought proposals stay hidden.
  let bought = false;
  const db = biz && !isSample(slug) ? supabase() : null;
  if (db) { const { data } = await db.from("orders").select("session_id").eq("slug", slug).limit(1); bought = !!data?.length; }
  const label = page === "home" ? "" : ` · ${page[0].toUpperCase()}${page.slice(1)}`;
  return { title: biz ? `${biz.name}${label} · ${biz.city}` : "Website", robots: { index: bought, follow: bought } };
}

export default async function LiveSite({ slug, page, d, c }: { slug: string; page: SitePage; d?: string; c?: string }) {
  const biz = await getBusiness(slug);
  if (!biz) notFound();
  const found = designById(d, biz);
  const id = found ? d! : designOrder(biz.trade, biz.name)[0];
  const t = withPalette(found || templateById(id), c);
  const qs = `?d=${id}${paletteById(c) ? `&c=${c}` : ""}`;
  const base = `/s/${slug}`;
  const items = [
    { href: base + qs, label: "Home" },
    { href: `${base}/services${qs}`, label: "Services" },
    { href: `${base}/book${qs}`, label: "Book online", hot: true },
    ...(biz.photos.length > 1 ? [{ href: `${base}/gallery${qs}`, label: "Gallery" }] : []),
    ...(biz.reviews?.length ? [{ href: `${base}/reviews${qs}`, label: "Reviews" }] : []),
    { href: `${base}${qs}#visit`, label: "Hours & location" },
  ];
  return (
    <div className="live" style={{ background: t.bg }}>
      <HoverNav brand={<span style={{ fontFamily: t.font }}>{t.logo && <img src={t.logo} alt="" referrerPolicy="no-referrer" style={{ height: 26, width: "auto", verticalAlign: "middle", marginRight: 8, borderRadius: 6 }} />}{biz.name}</span>} items={items}
        theme={{ bg: t.bg, ink: t.ink, muted: t.ink + "AA", accent: t.accent === t.bg ? t.ink : t.accent, line: t.ink + "22" }} />
      <CustomerSite biz={biz} t={t} page={page} base={base} qs={qs} />
    </div>
  );
}
