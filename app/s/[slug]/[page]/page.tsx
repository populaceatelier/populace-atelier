import { notFound } from "next/navigation";
import LiveSite, { siteMetadata } from "@/components/LiveSite";
import type { SitePage } from "@/components/CustomerSite";
export const dynamic = "force-dynamic";
const PAGES = ["services", "gallery", "reviews", "book"];
export const generateMetadata = ({ params }: { params: { slug: string; page: string } }) => siteMetadata(params.slug, (PAGES.includes(params.page) ? params.page : "home") as SitePage);
export default function Sub({ params, searchParams }: { params: { slug: string; page: string }; searchParams: { d?: string; c?: string } }) {
  if (!PAGES.includes(params.page)) notFound();
  return <LiveSite slug={params.slug} page={params.page as SitePage} d={searchParams.d} c={searchParams.c} />;
}
