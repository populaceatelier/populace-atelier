"use client";
import { usePathname } from "next/navigation";
import HoverNav from "./HoverNav";

// Header + left hover menu on every Populace page. The home page has its own, and customers' sites (/s/…) get none.
export default function SiteChrome() {
  const path = usePathname() || "/";
  if (path === "/" || path.startsWith("/s/") || path.startsWith("/app") || path.startsWith("/paid")) return null; // the owner app and customers' payment page stand alone
  const brand = <>Populace <i>Atelier</i></>;
  return (
    <>
      <header className="top"><div className="wrap top-row">
        <a href="/" className="mark" title="Back to home page">{brand}</a>
        <nav className="nav">
          <a href="/" className={`nav-home ${path === "/" ? "on" : ""}`}>← Home</a>
          <a href="/styles" className="hide-sm">Designs</a>
          <a href="/features" className="hide-sm">What it does</a>
          <a href="/how-it-works" className="hide-sm">How it works</a>
          <a href="/#pricing" className="hide-sm">Pricing</a>
          <a href="/account" className="btn">My account</a>
        </nav>
      </div></header>
      <HoverNav brand={brand}
        theme={{ bg: "#100E0C", ink: "#F2E9DA", muted: "#A99C86", accent: "#D4AE62", line: "#2a2520" }}
        items={[{ href: "/", label: "Home" }, { href: "/features", label: "What it does" }, { href: "/how-it-works", label: "How setup works" }, { href: "/styles", label: "Browse all designs" }, { href: "/#examples", label: "Examples" }, { href: "/#pricing", label: "Pricing" }, { href: "/#puzzle", label: "10% off puzzle", hot: true }, { href: "/account", label: "My account" }]}
        cards={[
          { href: "/#examples", label: "Websites", sub: "Six designs from your own photos and reviews." },
          { href: "/#demo", label: "AI receptionist", sub: "Answers every call and books into your calendar." },
          { href: "/start", label: "Get free designs", sub: "Tell us your business. We build six sites for you." },
        ]}
        side={<div className="hn-promo"><p className="k">PUZZLE</p><p>Solve 3 riddles, get 10% off any order.</p><a href="/#puzzle">Play →</a></div>}
      />
    </>
  );
}
