import LiveSite, { siteMetadata } from "@/components/LiveSite";
export const dynamic = "force-dynamic";
export const generateMetadata = async (props: { params: Promise<{ slug: string }> }) => {
  const params = await props.params;
  return siteMetadata(params.slug, "home");
};
export default async function Home(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ d?: string; c?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  return <LiveSite slug={params.slug} page="home" d={searchParams.d} c={searchParams.c} />;
}
