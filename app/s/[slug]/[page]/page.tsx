import { notFound } from "next/navigation";
import LiveSite, { siteMetadata } from "@/components/LiveSite";
import type { SitePage } from "@/components/CustomerSite";
export const dynamic = "force-dynamic";
const PAGES = ["services", "gallery", "reviews", "book"];
export const generateMetadata = async (props: { params: Promise<{ slug: string; page: string }> }) => {
  const params = await props.params;
  return siteMetadata(params.slug, (PAGES.includes(params.page) ? params.page : "home") as SitePage);
};
export default async function Sub(
  props: { params: Promise<{ slug: string; page: string }>; searchParams: Promise<{ d?: string; c?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  if (!PAGES.includes(params.page)) notFound();
  return <LiveSite slug={params.slug} page={params.page as SitePage} d={searchParams.d} c={searchParams.c} />;
}
