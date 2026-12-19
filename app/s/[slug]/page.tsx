import LiveSite, { siteMetadata } from "@/components/LiveSite";
export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { slug: string } }) => siteMetadata(params.slug, "home");
export default function Home({ params, searchParams }: { params: { slug: string }; searchParams: { d?: string; c?: string } }) {
  return <LiveSite slug={params.slug} page="home" d={searchParams.d} c={searchParams.c} />;
}
