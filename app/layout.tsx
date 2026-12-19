import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Populace Atelier",
  description: "Websites and AI receptionists for local businesses, designed from your own photos and reviews.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <SiteChrome />
        {children}
      </body>
    </html>
  );
}
