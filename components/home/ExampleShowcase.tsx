"use client";
import { useEffect, useRef, useState } from "react";

type Ex = { slug: string; name: string; trade: string; d: string; c: string; look: string };

// Accent colors the showcase paints onto the live site to show it's customizable.
const SWATCHES = ["#D4AE62", "#E0703F", "#B85A70", "#4F7FD0", "#4F8F6A", "#8E6BD0"];
const ink = (hex: string) => { const n = parseInt(hex.slice(1), 16); const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.6 ? "#141210" : "#FFFFFF"; };
const ICON: Record<string, string> = { barber: "✂️", nail: "💅", restaurant: "🍽️", auto: "🔧", pet: "🐾" };
const icon = (t: string) => { const k = Object.keys(ICON).find((x) => t.toLowerCase().includes(x)); return k ? ICON[k] : "✦"; };

// Home page showcase: real example websites playing live in a laptop + phone, scrolling on their own,
// with live color changes to show every site is customizable. Hover pauses; clicking a business switches.
export default function ExampleShowcase({ items }: { items: Ex[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [k, setK] = useState(0);
  const [sw, setSw] = useState(-1); // -1 = the design's own color
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lap = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLIFrameElement>(null);
  const small = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0.5);
  const DUR = 10000;
  const ex = items[i];
  const src = (p = "") => `/s/${ex.slug}${p}?d=${ex.d}${ex.c ? `&c=${ex.c}` : ""}`;

  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "400px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = lap.current; if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1280));
    ro.observe(el); return () => ro.disconnect();
  }, [near]);
  // Next business every 10 seconds, unless paused.
  useEffect(() => {
    if (!near || paused) return;
    const t = setTimeout(() => go((i + 1) % items.length), DUR);
    return () => clearTimeout(t);
  }, [i, near, paused, items.length, k]); // eslint-disable-line react-hooks/exhaustive-deps
  // Scroll both screens down the page like someone browsing.
  useEffect(() => {
    if (!ready) return;
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / (DUR - 1400));
      const e = p < 0.1 ? 0 : (p - 0.1) / 0.9; const y = e * e * (3 - 2 * e);
      for (const [f, max] of [[big.current, 2600], [small.current, 3400]] as const) {
        try { const w = f?.contentWindow; if (w) w.scrollTo(0, y * Math.min(max, w.document.documentElement.scrollHeight - w.innerHeight)); } catch { /* not loaded */ }
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, i]);
  // Paint the chosen accent color onto both live sites.
  useEffect(() => {
    if (!ready) return;
    for (const f of [big.current, small.current]) {
      try {
        const root = f?.contentDocument?.querySelector(".cs") as HTMLElement | null; if (!root) continue;
        root.style.transition = "none";
        const names = ["--ac", "--ac0", "--acP", "--acD"], inks = ["--aci", "--aci0", "--aciP", "--aciD"];
        if (sw < 0) { [...names, ...inks].forEach((n) => root.style.removeProperty(n)); continue; }
        names.forEach((n) => root.style.setProperty(n, SWATCHES[sw]));
        inks.forEach((n) => root.style.setProperty(n, ink(SWATCHES[sw])));
      } catch { /* not loaded */ }
    }
  }, [sw, ready, i]);
  // Cycle a few colors on its own (until someone picks one).
  useEffect(() => {
    if (!ready || touched || paused) return;
    const t = setTimeout(() => setSw((x) => (x >= 2 ? -1 : x + 1)), 2300);
    return () => clearTimeout(t);
  }, [ready, sw, touched, paused]);

  // Show every section right away inside the preview (no waiting for scroll-in effects).
  const reveal = (f: HTMLIFrameElement | null) => { try { f?.contentDocument?.querySelectorAll("[data-r]").forEach((e) => e.classList.add("in")); } catch { /* not loaded */ } };
  function go(n: number) { setReady(false); setSw(-1); setI(n); setK((x) => x + 1); }
  const pick = (n: number) => { if (n !== i) { setTouched(false); go(n); } };
  const spot = (e: React.MouseEvent) => { const r = box.current!.getBoundingClientRect(); box.current!.style.setProperty("--mx", `${e.clientX - r.left}px`); box.current!.style.setProperty("--my", `${e.clientY - r.top}px`); };

  return (
    <div ref={box} className="xs" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onMouseMove={spot}>
      <div className="xs-glow" aria-hidden="true" />
      <div className="xs-side">
        <p className="hm-k">SEE A FULL EXAMPLE</p>
        <h3 className="hm-h3">Real sites, built from <em>Google photos and reviews.</em></h3>
        <p className="hm-muted">Six designs per business, every one customizable, with online booking that works. Pick a business like yours.</p>
        <div className="xs-tabs" role="tablist">
          {items.map((s, n) => (
            <button key={s.slug} role="tab" aria-selected={n === i} className={`xs-tab ${n === i ? "on" : ""}`} onClick={() => pick(n)}>
              <span className="xs-ic" aria-hidden="true">{icon(s.trade)}</span>
              <span className="xs-tx"><b>{s.trade}</b><span>{s.name}</span></span>
              <span className="xs-go" aria-hidden="true">→</span>
              {n === i && <i key={k} className={`xs-bar ${paused ? "hold" : ""}`} style={{ animationDuration: `${DUR}ms` }} />}
            </button>
          ))}
        </div>
      </div>

      <div className="xs-stage">
        <div className="xs-ring" aria-hidden="true" />
        <div className={`xs-laptop ${ready ? "" : "swap"}`}>
          <div className="xs-chrome"><i /><i /><i /><span>🔒 {ex.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com</span><em>{ex.look}</em></div>
          <div ref={lap} className="xs-screen">
            {near && <iframe ref={big} key={`b${i}`} src={src()} title={`${ex.name} example website`} tabIndex={-1} aria-hidden="true" onLoad={() => { reveal(big.current); reveal(small.current); setReady(true); }}
              className={ready ? "in" : ""} style={{ width: 1280, height: 800, transform: `scale(${scale})` }} />}
            {!ready && <div className="xs-load"><span /></div>}
          </div>
        </div>
        <div className={`xs-phone ${ready ? "" : "swap"}`}>
          <div className="xs-notch" />
          {near && <iframe ref={small} key={`s${i}`} src={src()} title={`${ex.name} on a phone`} tabIndex={-1} aria-hidden="true" className={ready ? "in" : ""} onLoad={() => reveal(small.current)} />}
        </div>
        <span className="xs-pill p1">✦ Fully customizable</span>
        <span className="xs-pill p2">📅 Online booking built in</span>
        <span className="xs-pill p3">★ Their real Google reviews</span>

        <div className="xs-custom">
          <span className="xs-custom-l">Customizable · tap a color</span>
          <div className="xs-sw">
            <button className={sw < 0 ? "on" : ""} onClick={() => { setTouched(true); setSw(-1); }} aria-label="Original colors"><i className="orig" /></button>
            {SWATCHES.map((c, n) => <button key={c} className={sw === n ? "on" : ""} onClick={() => { setTouched(true); setSw(n); }} aria-label={`Accent color ${n + 1}`}><i style={{ background: c }} /></button>)}
          </div>
        </div>
        <div className="xs-ctas">
          <a className="xs-btn hero" href={`/p/${ex.slug}`}><span className="xs-btn-t"><small>{ex.name}</small>See all 6 designs</span><b>→</b></a>
          <a className="xs-btn ghost" href={src("/book")}>Try the booking<em className="xs-free">FREE</em></a>
          <a className="xs-all" href="/styles">Browse all 30 designs →</a>
        </div>
      </div>
    </div>
  );
}
