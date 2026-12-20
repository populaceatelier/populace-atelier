import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Proposal from "@/components/Proposal";
import { getBusiness } from "@/lib/data";
import { getUser } from "@/lib/auth";

// Personal proposal pages are private: hidden from search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: { slug: string } }) {
  const biz = await getBusiness(params.slug);
  if (!biz) notFound();
  return <Proposal biz={biz} account={getUser()} />;
}
