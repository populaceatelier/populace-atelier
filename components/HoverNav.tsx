"use client";
import { useEffect, useState } from "react";

// The left-edge menu: a thin bar that opens when the cursor touches it (or on tap, on phones).
export type NavItem = { href: string; label: string; sub?: string; hot?: boolean };
export default function HoverNav({ brand, items, cards, side, theme }: {
  brand: React.ReactNode; items: NavItem[]; cards?: NavItem[]; side?: React.ReactNode;
  theme: { bg: string; ink: string; muted: string; accent: string; line: string };
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const wide = !!(cards?.length || side);
  const vars = { "--hn-bg": theme.bg, "--hn-ink": theme.ink, "--hn-muted": theme.muted, "--hn-accent": theme.accent, "--hn-line": theme.line } as React.CSSProperties;
  return (
    <>
      <nav id="site-menu" className={`hn ${open ? "open" : ""} ${wide ? "wide" : ""}`} style={vars} aria-label="Site menu" onMouseLeave={() => setOpen(false)}>
        <div className="hn-in">
          <div className="hn-col">
            <div className="hn-brand">{brand}</div>
            {items.map((i) => <a key={i.href + i.label} className={`hn-i ${i.hot ? "hot" : ""}`} href={i.href} onClick={() => setOpen(false)}>{i.label}</a>)}
          </div>
          {wide && (
            <div className="hn-col hn-cards">
              {cards?.map((c) => <a key={c.href + c.label} className="hn-i" href={c.href} onClick={() => setOpen(false)}><b>{c.label}</b>{c.sub && <span>{c.sub}</span>}</a>)}
              {side}
            </div>
          )}
        </div>
      </nav>
      <button className="hn-tab" style={vars} onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu">{open ? "✕" : "☰"}</button>
    </>
  );
}
