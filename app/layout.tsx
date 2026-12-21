import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import SiteFeel from "@/components/SiteFeel";
import { Analytics } from "@vercel/analytics/react";
import type { Metadata } from "next";

const SITE = process.env.SITE_URL || "https://populaceatelier.com";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Populace Atelier · Websites and AI receptionists for local businesses", template: "%s · Populace Atelier" },
  description: "Six website designs built from your own Google photos and reviews, with online booking, plus an AI receptionist that answers every call 24/7.",
  openGraph: { type: "website", siteName: "Populace Atelier", url: SITE, title: "Populace Atelier", description: "Websites built from your Google photos and reviews, plus an AI receptionist that answers every call 24/7." },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Receptionist", statusBarStyle: "black" }, // owner app, installed from /get-app
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <SiteChrome />
        <div id="main">{children}</div>
        <SiteFeel />
        <Analytics />
      </body>
    </html>
  );
}
