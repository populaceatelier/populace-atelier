import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Populace Atelier",
  description: "Websites and AI receptionists for local businesses, designed from your own photos and reviews.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <header className="top"><div className="wrap top-row">
          <a href="/" className="mark">Populace <i>Atelier</i></a>
          <nav className="nav">
            <a href="/features" className="hide-sm">What it does</a>
            <a href="/how-it-works" className="hide-sm">How it works</a>
            <a href="/account" className="btn">My account</a>
          </nav>
        </div></header>
        {children}
      </body>
    </html>
  );
}
