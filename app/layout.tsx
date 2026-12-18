import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Populace Atelier",
  description: "Websites and AI receptionists for local businesses, designed from your own photos and reviews.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><div className="wrap top-row">
          <a href="/" className="mark">Populace <i>Atelier</i></a>
          <a href="mailto:success@populaceatelier.com" className="small">success@populaceatelier.com</a>
        </div></header>
        {children}
      </body>
    </html>
  );
}
